package com.kitepay.backend.service;

import com.kitepay.backend.exception.ApiException;
import com.kitepay.backend.model.BankAccount;
import com.kitepay.backend.model.User;
import com.kitepay.backend.model.Wallet;
import com.kitepay.backend.model.WalletTopup;
import com.kitepay.backend.repository.BankAccountRepository;
import com.kitepay.backend.repository.WalletRepository;
import com.kitepay.backend.repository.WalletTopupRepository;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class BankService {

    private static final int MAX_BANKS = 5;
    /** RBI limit for a full-KYC prepaid wallet */
    private static final BigDecimal WALLET_LIMIT = new BigDecimal("200000");

    private final BankAccountRepository bankRepository;
    private final WalletTopupRepository topupRepository;
    private final WalletRepository walletRepository;

    public record LinkRequest(
            @NotBlank @Size(max = 60) String bankName,
            @NotBlank @Size(max = 80) String holderName,
            @NotBlank @Pattern(regexp = "\\d{9,18}", message = "Account number must be 9 to 18 digits") String accountNumber,
            @NotBlank @Pattern(regexp = "^[A-Za-z]{4}0[A-Za-z0-9]{6}$", message = "IFSC looks like HDFC0001234") String ifsc) {
    }

    public record TopupRequest(
            @NotNull Long bankId,
            @NotNull @DecimalMin("1") @DecimalMax("50000") BigDecimal amount) {
    }

    public record BankResponse(Long id, String bankName, String holderName, String last4, String ifsc,
                               boolean primary, Instant linkedAt) {
        static BankResponse from(BankAccount b) {
            return new BankResponse(b.getId(), b.getBankName(), b.getHolderName(), b.getAccountLast4(),
                    b.getIfsc(), b.isPrimaryAccount(), b.getCreatedAt());
        }
    }

    public record TopupResponse(String referenceId, BigDecimal amount, BigDecimal newBalance,
                                String bankName, String last4) {
    }

    @Transactional(readOnly = true)
    public List<BankResponse> list(User user) {
        return bankRepository.findByUserIdAndRemovedFalseOrderByCreatedAtAsc(user.getId())
                .stream().map(BankResponse::from).toList();
    }

    @Transactional
    public BankResponse link(User user, LinkRequest req) {
        String digits = req.accountNumber().trim();
        String last4 = digits.substring(digits.length() - 4);
        String ifsc = req.ifsc().trim().toUpperCase();

        List<BankAccount> existing = bankRepository.findByUserIdAndRemovedFalseOrderByCreatedAtAsc(user.getId());
        if (existing.size() >= MAX_BANKS) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "You can link up to " + MAX_BANKS + " bank accounts");
        }
        if (bankRepository.existsByUserIdAndIfscAndAccountLast4AndRemovedFalse(user.getId(), ifsc, last4)) {
            throw new ApiException(HttpStatus.CONFLICT, "This bank account is already linked");
        }

        BankAccount bank = bankRepository.save(BankAccount.builder()
                .user(user)
                .bankName(req.bankName().trim())
                .holderName(req.holderName().trim())
                .accountLast4(last4) // the full number is never saved
                .ifsc(ifsc)
                .primaryAccount(existing.isEmpty())
                .build());
        return BankResponse.from(bank);
    }

    @Transactional
    public void remove(User user, Long bankId) {
        BankAccount bank = bankRepository.findByIdAndUserIdAndRemovedFalse(bankId, user.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Bank account not found"));
        boolean wasPrimary = bank.isPrimaryAccount();
        bank.setRemoved(true);
        bank.setPrimaryAccount(false);
        bankRepository.save(bank);

        if (wasPrimary) {
            bankRepository.findByUserIdAndRemovedFalseOrderByCreatedAtAsc(user.getId()).stream().findFirst()
                    .ifPresent(next -> next.setPrimaryAccount(true));
        }
    }

    /** Add (test) money from a linked bank to the wallet */
    @Transactional
    public TopupResponse topup(User user, TopupRequest req) {
        BankAccount bank = bankRepository.findByIdAndUserIdAndRemovedFalse(req.bankId(), user.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Bank account not found"));

        BigDecimal amount = req.amount().setScale(2, RoundingMode.HALF_UP);
        Wallet wallet = walletRepository.findByUserIdForUpdate(user.getId()).orElseThrow();
        BigDecimal newBalance = wallet.getBalance().add(amount);
        if (newBalance.compareTo(WALLET_LIMIT) > 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Wallet balance can't go above ₹2,00,000 (RBI wallet limit)");
        }
        wallet.setBalance(newBalance);

        String ref = "KPT" + UUID.randomUUID().toString().replace("-", "").substring(0, 12).toUpperCase();
        topupRepository.save(WalletTopup.builder().user(user).bank(bank).amount(amount).referenceId(ref).build());

        return new TopupResponse(ref, amount, newBalance, bank.getBankName(), bank.getAccountLast4());
    }
}
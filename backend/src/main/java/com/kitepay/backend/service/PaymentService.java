package com.kitepay.backend.service;

import com.kitepay.backend.dto.SendMoneyRequest;
import com.kitepay.backend.dto.TransactionResponse;
import com.kitepay.backend.exception.ApiException;
import com.kitepay.backend.model.Transaction;
import com.kitepay.backend.model.User;
import com.kitepay.backend.model.Wallet;
import com.kitepay.backend.repository.TransactionRepository;
import com.kitepay.backend.repository.UserRepository;
import com.kitepay.backend.repository.WalletRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class PaymentService {

    private final UserRepository userRepository;
    private final WalletRepository walletRepository;
    private final TransactionRepository transactionRepository;

    @Transactional
    public TransactionResponse sendMoney(User sender, SendMoneyRequest req, String idempotencyKey) {

        // 1. Same request sent twice (double tap / network retry)? Return the first result, don't pay again.
        if (idempotencyKey != null && !idempotencyKey.isBlank()) {
            var existing = transactionRepository.findByIdempotencyKey(idempotencyKey);
            if (existing.isPresent()) {
                return TransactionResponse.from(existing.get(), sender.getId());
            }
        }

        // 2. Find the receiver
        User receiver = userRepository.findByKitepayId(req.toKitepayId().trim().toLowerCase())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND,
                        "No KitePay user with ID " + req.toKitepayId()));

        if (receiver.getId().equals(sender.getId())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "You cannot send money to yourself");
        }

        // 3. Lock both wallets, always lower user id first, so two opposite payments can never deadlock
        Long firstId = Math.min(sender.getId(), receiver.getId());
        Long secondId = Math.max(sender.getId(), receiver.getId());
        Wallet first = walletRepository.findByUserIdForUpdate(firstId).orElseThrow();
        Wallet second = walletRepository.findByUserIdForUpdate(secondId).orElseThrow();
        Wallet from = first.getUser().getId().equals(sender.getId()) ? first : second;
        Wallet to = (from == first) ? second : first;

        // 4. Check balance (BigDecimal: compareTo, never ==)
        BigDecimal amount = req.amount().setScale(2, RoundingMode.HALF_UP);
        if (from.getBalance().compareTo(amount) < 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Insufficient balance");
        }

        // 5. Move the money
        from.setBalance(from.getBalance().subtract(amount));
        to.setBalance(to.getBalance().add(amount));

        // 6. Record the transaction
        Transaction tx = transactionRepository.save(Transaction.builder()
                .referenceId(newReferenceId())
                .sender(from.getUser())
                .receiver(to.getUser())
                .amount(amount)
                .currency("INR")
                .type(Transaction.Type.P2P)
                .status(Transaction.Status.SUCCESS)
                .note(req.note())
                .idempotencyKey(idempotencyKey == null || idempotencyKey.isBlank() ? null : idempotencyKey)
                .build());

        return TransactionResponse.from(tx, sender.getId());
    }

    @Transactional(readOnly = true)
    public List<TransactionResponse> history(User user) {
        return transactionRepository
                .findBySenderIdOrReceiverIdOrderByCreatedAtDesc(user.getId(), user.getId())
                .stream()
                .map(t -> TransactionResponse.from(t, user.getId()))
                .toList();
    }

    private String newReferenceId() {
        return "KP" + UUID.randomUUID().toString().replace("-", "").substring(0, 12).toUpperCase();
    }
}
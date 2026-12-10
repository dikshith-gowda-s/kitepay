package com.kitepay.backend.service;

import com.kitepay.backend.dto.InternationalSendRequest;
import com.kitepay.backend.dto.InternationalTransferResponse;
import com.kitepay.backend.dto.QuoteResponse;
import com.kitepay.backend.exception.ApiException;
import com.kitepay.backend.model.InternationalTransfer;
import com.kitepay.backend.model.InternationalTransfer.Speed;
import com.kitepay.backend.model.Transaction;
import com.kitepay.backend.model.User;
import com.kitepay.backend.model.Wallet;
import com.kitepay.backend.repository.InternationalTransferRepository;
import com.kitepay.backend.repository.TransactionRepository;
import com.kitepay.backend.repository.WalletRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class InternationalService {

    private static final BigDecimal KITEPAY_MARGIN = new BigDecimal("0.995");   // 0.5% below mid-market
    private static final BigDecimal EXPRESS_FEE = new BigDecimal("199.00");
    private static final List<String> STAGES = List.of(
            "Payment received",
            "Fraud check passed",
            "Converted to foreign currency",
            "Sending to recipient's bank",
            "Delivered");

    private final FxRateService fxRateService;
    private final WalletRepository walletRepository;
    private final TransactionRepository transactionRepository;
    private final InternationalTransferRepository transferRepository;

    public QuoteResponse quote(String toCurrency, BigDecimal amount, Speed speed) {
        BigDecimal sendAmount = amount.setScale(2, RoundingMode.HALF_UP);
        BigDecimal mid = fxRateService.getInrRate(toCurrency);
        BigDecimal rate = mid.multiply(KITEPAY_MARGIN).setScale(6, RoundingMode.DOWN);
        BigDecimal fee = speed == Speed.EXPRESS ? EXPRESS_FEE : new BigDecimal("0.00");
        BigDecimal receive = sendAmount.multiply(rate).setScale(2, RoundingMode.DOWN);

        return new QuoteResponse(toCurrency.toUpperCase(), sendAmount, fee, sendAmount.add(fee),
                mid, rate, receive, speed.name(),
                speed == Speed.EXPRESS ? "Within minutes" : "1-2 business days");
    }

    @Transactional
    public InternationalTransferResponse send(User user, InternationalSendRequest req, String idempotencyKey) {
        String key = (idempotencyKey == null || idempotencyKey.isBlank()) ? null : idempotencyKey;

        // Double tap? Return the first transfer.
        if (key != null) {
            var existing = transactionRepository.findByIdempotencyKey(key)
                    .flatMap(t -> transferRepository.findByTransaction_ReferenceId(t.getReferenceId()));
            if (existing.isPresent()) return toResponse(existing.get());
        }

        QuoteResponse q = quote(req.toCurrency(), req.amount(), req.speed());

        Wallet wallet = walletRepository.findByUserIdForUpdate(user.getId()).orElseThrow();
        if (wallet.getBalance().compareTo(q.totalDebit()) < 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Insufficient balance");
        }
        wallet.setBalance(wallet.getBalance().subtract(q.totalDebit()));

        Transaction tx = transactionRepository.save(Transaction.builder()
                .referenceId("KPI" + UUID.randomUUID().toString().replace("-", "").substring(0, 12).toUpperCase())
                .sender(wallet.getUser())
                .receiver(null)
                .amount(q.totalDebit())
                .currency("INR")
                .type(Transaction.Type.INTERNATIONAL)
                .status(Transaction.Status.SUCCESS)
                .note("To " + req.recipientName() + " · " + q.toCurrency() + " " + q.receiveAmount())
                .idempotencyKey(key)
                .build());

        InternationalTransfer transfer = transferRepository.save(InternationalTransfer.builder()
                .transaction(tx)
                .recipientName(req.recipientName().trim())
                .recipientCountry(req.recipientCountry().toUpperCase())
                .recipientBank(req.recipientBank().trim())
                .accountLast4(req.accountNumber().substring(req.accountNumber().length() - 4))
                .toCurrency(q.toCurrency())
                .sendAmount(q.sendAmount())
                .fee(q.fee())
                .rate(q.kitepayRate())
                .receiveAmount(q.receiveAmount())
                .speed(req.speed())
                .purpose(req.purpose().trim())
                .build());

        return toResponse(transfer);
    }

    @Transactional(readOnly = true)
    public InternationalTransferResponse track(User user, String referenceId) {
        InternationalTransfer t = transferRepository.findByTransaction_ReferenceId(referenceId)
                .filter(x -> x.getTransaction().getSender().getId().equals(user.getId()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Transfer not found"));
        return toResponse(t);
    }

    @Transactional(readOnly = true)
    public List<InternationalTransferResponse> myTransfers(User user) {
        return transferRepository.findByTransaction_Sender_IdOrderByCreatedAtDesc(user.getId())
                .stream().map(this::toResponse).toList();
    }

    // Simulated delivery: progress is worked out from the time since sending (demo: Express 2 min, Economy 10 min)
    private InternationalTransferResponse toResponse(InternationalTransfer t) {
        long totalSeconds = t.getSpeed() == Speed.EXPRESS ? 120 : 600;
        long elapsed = Duration.between(t.getCreatedAt(), LocalDateTime.now()).getSeconds();
        int done = (int) Math.min(STAGES.size(), 1 + (elapsed * (STAGES.size() - 1)) / totalSeconds);

        List<InternationalTransferResponse.Step> timeline = new ArrayList<>();
        for (int i = 0; i < STAGES.size(); i++) {
            timeline.add(new InternationalTransferResponse.Step(STAGES.get(i), i < done));
        }

        return new InternationalTransferResponse(
                t.getTransaction().getReferenceId(),
                t.getRecipientName(), t.getRecipientCountry(), t.getRecipientBank(), t.getAccountLast4(),
                t.getSendAmount(), t.getFee(), t.getSendAmount().add(t.getFee()),
                t.getToCurrency(), t.getRate(), t.getReceiveAmount(),
                t.getSpeed().name(), t.getPurpose(),
                STAGES.get(done - 1), timeline, t.getCreatedAt());
    }
}
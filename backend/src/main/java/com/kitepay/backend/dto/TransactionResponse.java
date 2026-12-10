package com.kitepay.backend.dto;

import com.kitepay.backend.model.Transaction;
import com.kitepay.backend.model.User;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record TransactionResponse(
        String referenceId,
        String direction,              // SENT or RECEIVED
        String counterpartyName,
        String counterpartyKitepayId,
        BigDecimal amount,
        String currency,
        String type,
        String status,
        String note,
        LocalDateTime createdAt
) {
    public static TransactionResponse from(Transaction t, Long viewerId) {
        boolean sent = t.getSender().getId().equals(viewerId);
        User other = sent ? t.getReceiver() : t.getSender();
        return new TransactionResponse(
                t.getReferenceId(),
                sent ? "SENT" : "RECEIVED",
                other != null ? other.getFullName() : null,
                other != null ? other.getKitepayId() : null,
                t.getAmount(),
                t.getCurrency(),
                t.getType().name(),
                t.getStatus().name(),
                t.getNote(),
                t.getCreatedAt());
    }
}
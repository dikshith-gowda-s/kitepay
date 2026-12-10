package com.kitepay.backend.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record InternationalTransferResponse(
        String referenceId,
        String recipientName,
        String recipientCountry,
        String recipientBank,
        String accountLast4,
        BigDecimal sendAmount,
        BigDecimal fee,
        BigDecimal totalDebit,
        String toCurrency,
        BigDecimal rate,
        BigDecimal receiveAmount,
        String speed,
        String purpose,
        String currentStatus,
        List<Step> timeline,
        LocalDateTime createdAt
) {
    public record Step(String name, boolean done) {}
}
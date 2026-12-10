package com.kitepay.backend.dto;

import java.math.BigDecimal;

public record QuoteResponse(
        String toCurrency,
        BigDecimal sendAmount,       // INR you send
        BigDecimal fee,              // INR
        BigDecimal totalDebit,       // INR leaving your wallet
        BigDecimal midMarketRate,    // real rate
        BigDecimal kitepayRate,      // rate you get
        BigDecimal receiveAmount,    // what the recipient gets
        String speed,
        String estimatedDelivery
) {}
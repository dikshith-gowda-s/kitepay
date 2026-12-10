package com.kitepay.backend.dto;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;

public record SendMoneyRequest(
        @NotBlank(message = "Receiver KitePay ID is required")
        String toKitepayId,

        @NotNull(message = "Amount is required")
        @DecimalMin(value = "1.00", message = "Minimum amount is ₹1")
        @DecimalMax(value = "100000.00", message = "Maximum per transfer is ₹1,00,000")
        @Digits(integer = 6, fraction = 2, message = "Amount can have at most 2 decimal places")
        BigDecimal amount,

        @Size(max = 100, message = "Note can be at most 100 characters")
        String note
) {}
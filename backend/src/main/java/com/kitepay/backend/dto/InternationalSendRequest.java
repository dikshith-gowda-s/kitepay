package com.kitepay.backend.dto;

import com.kitepay.backend.model.InternationalTransfer;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;

public record InternationalSendRequest(
        @NotBlank @Pattern(regexp = "^[A-Za-z]{3}$", message = "Use a 3-letter currency code like USD")
        String toCurrency,

        @NotNull
        @DecimalMin(value = "500.00", message = "Minimum international transfer is ₹500")
        @DecimalMax(value = "500000.00", message = "Maximum per transfer is ₹5,00,000")
        @Digits(integer = 6, fraction = 2)
        BigDecimal amount,

        @NotNull(message = "Choose EXPRESS or ECONOMY")
        InternationalTransfer.Speed speed,

        @NotBlank @Size(max = 80)
        String recipientName,

        @Pattern(regexp = "^[A-Za-z]{2}$", message = "Use a 2-letter country code like US")
        String recipientCountry,

        @NotBlank @Size(max = 80)
        String recipientBank,

        @Pattern(regexp = "^[0-9]{6,20}$", message = "Account number must be 6 to 20 digits")
        String accountNumber,

        @NotBlank(message = "Purpose of transfer is required")
        @Size(max = 40)
        String purpose
) {}
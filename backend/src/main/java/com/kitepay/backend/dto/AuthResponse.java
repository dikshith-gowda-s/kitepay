package com.kitepay.backend.dto;

import java.math.BigDecimal;

public record AuthResponse(
        String token,
        String fullName,
        String kitepayId,
        BigDecimal balance
) {}

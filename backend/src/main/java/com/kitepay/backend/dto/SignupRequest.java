package com.kitepay.backend.dto;

import jakarta.validation.constraints.*;

public record SignupRequest(
        @NotBlank(message = "Name is required")
        String fullName,

        @NotBlank @Email(message = "Enter a valid email")
        String email,

        @Pattern(regexp = "^[6-9]\\d{9}$", message = "Enter a valid 10-digit Indian mobile number")
        String phone,

        @Size(min = 8, message = "Password must be at least 8 characters")
        String password
) {}
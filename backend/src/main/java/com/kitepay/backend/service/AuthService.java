package com.kitepay.backend.service;

import com.kitepay.backend.dto.AuthResponse;
import com.kitepay.backend.dto.LoginRequest;
import com.kitepay.backend.dto.SignupRequest;
import com.kitepay.backend.exception.ApiException;
import com.kitepay.backend.model.User;
import com.kitepay.backend.model.Wallet;
import com.kitepay.backend.repository.UserRepository;
import com.kitepay.backend.repository.WalletRepository;
import com.kitepay.backend.security.JwtService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;

@Service
@RequiredArgsConstructor
public class AuthService {

    private static final BigDecimal STARTING_BALANCE = new BigDecimal("10000.00");

    private final UserRepository userRepository;
    private final WalletRepository walletRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    @Transactional
    public AuthResponse signup(SignupRequest req) {
        String email = req.email().trim().toLowerCase();

        if (userRepository.existsByEmail(email)) {
            throw new ApiException(HttpStatus.CONFLICT, "Email is already registered");
        }
        if (userRepository.existsByPhone(req.phone())) {
            throw new ApiException(HttpStatus.CONFLICT, "Phone number is already registered");
        }

        User user = userRepository.save(User.builder()
                .fullName(req.fullName().trim())
                .email(email)
                .phone(req.phone())
                .password(passwordEncoder.encode(req.password()))
                .kitepayId(generateKitepayId(req.fullName()))
                .build());

        Wallet wallet = walletRepository.save(Wallet.builder()
                .user(user)
                .balance(STARTING_BALANCE)
                .currency("INR")
                .build());

        return new AuthResponse(jwtService.generateToken(email),
                user.getFullName(), user.getKitepayId(), wallet.getBalance());
    }

    public AuthResponse login(LoginRequest req) {
        String email = req.email().trim().toLowerCase();

        User user = userRepository.findByEmail(email)
                .filter(u -> passwordEncoder.matches(req.password(), u.getPassword()))
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Invalid email or password"));

        Wallet wallet = walletRepository.findByUser(user).orElseThrow();

        return new AuthResponse(jwtService.generateToken(email),
                user.getFullName(), user.getKitepayId(), wallet.getBalance());
    }

    // "Dikshith Gowda" -> dikshith@kite (dikshith1@kite if already taken)
    private String generateKitepayId(String fullName) {
        String base = fullName.trim().split("\\s+")[0].toLowerCase().replaceAll("[^a-z0-9]", "");
        if (base.isEmpty()) base = "user";
        String id = base + "@kite";
        int n = 1;
        while (userRepository.existsByKitepayId(id)) {
            id = base + n++ + "@kite";
        }
        return id;
    }
}
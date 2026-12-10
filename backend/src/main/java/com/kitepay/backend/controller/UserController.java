package com.kitepay.backend.controller;

import com.kitepay.backend.model.User;
import com.kitepay.backend.model.Wallet;
import com.kitepay.backend.repository.WalletRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class UserController {

    private final WalletRepository walletRepository;

    @GetMapping("/me")
    public Map<String, Object> me(@AuthenticationPrincipal User user) {
        Wallet wallet = walletRepository.findByUser(user).orElseThrow();
        return Map.of(
                "fullName", user.getFullName(),
                "email", user.getEmail(),
                "kitepayId", user.getKitepayId(),
                "balance", wallet.getBalance());
    }
}
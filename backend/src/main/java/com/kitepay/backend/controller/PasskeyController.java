package com.kitepay.backend.controller;

import com.kitepay.backend.model.User;
import com.kitepay.backend.service.PasskeyService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/passkeys")
@RequiredArgsConstructor
public class PasskeyController {

    private final PasskeyService passkeyService;

    @GetMapping
    public List<PasskeyService.PasskeyResponse> list(@AuthenticationPrincipal User user) {
        return passkeyService.list(user);
    }

    @PostMapping("/register/options")
    public PasskeyService.RegisterOptions registerOptions(@AuthenticationPrincipal User user) {
        return passkeyService.registerOptions(user);
    }

    /** Protected by the PIN interceptor: adding a fingerprint needs your PIN */
    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public PasskeyService.PasskeyResponse register(@AuthenticationPrincipal User user,
                                                   @Valid @RequestBody PasskeyService.RegisterRequest req) {
        return passkeyService.register(user, req);
    }

    @PostMapping("/challenge")
    public PasskeyService.AssertionOptions challenge(@AuthenticationPrincipal User user) {
        return passkeyService.paymentChallenge(user);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal User user, @PathVariable Long id) {
        passkeyService.delete(user, id);
    }
}
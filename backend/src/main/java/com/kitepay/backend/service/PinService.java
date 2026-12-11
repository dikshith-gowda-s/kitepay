package com.kitepay.backend.service;

import com.kitepay.backend.exception.ApiException;
import com.kitepay.backend.model.PaymentPin;
import com.kitepay.backend.model.User;
import com.kitepay.backend.repository.PaymentPinRepository;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import java.util.Set;

/** 🔢 4-digit payment PIN: BCrypt-hashed, server-checked, locks after 3 wrong tries */
@Service
@RequiredArgsConstructor
public class PinService {

    private static final int MAX_ATTEMPTS = 3;
    private static final Duration LOCK_TIME = Duration.ofMinutes(5);
    private static final Set<String> TOO_EASY = Set.of(
            "0000", "1111", "2222", "3333", "4444", "5555", "6666", "7777", "8888", "9999",
            "1234", "4321", "2580", "0852", "1212", "6969", "1122", "0123");

    private final PaymentPinRepository pinRepository;
    private final PasswordEncoder passwordEncoder;

    public record StatusResponse(boolean set, Instant lockedUntil) {
    }

    public record SetPinRequest(
            @NotBlank @Pattern(regexp = "\\d{4}", message = "PIN must be exactly 4 digits") String pin,
            String currentPin) {
    }

    @Transactional(readOnly = true)
    public StatusResponse status(User user) {
        return pinRepository.findByUserId(user.getId())
                .map(p -> new StatusResponse(true, isLocked(p) ? p.getLockedUntil() : null))
                .orElse(new StatusResponse(false, null));
    }

    /** Create a PIN, or change it (changing needs the current PIN) */
    @Transactional(noRollbackFor = ApiException.class)
    public StatusResponse setPin(User user, SetPinRequest req) {
        if (TOO_EASY.contains(req.pin())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "That PIN is too easy to guess. Try another one.");
        }
        Optional<PaymentPin> existing = pinRepository.findByUserId(user.getId());
        if (existing.isPresent()) {
            PaymentPin pin = existing.get();
            check(pin, req.currentPin());
            pin.setPinHash(passwordEncoder.encode(req.pin()));
            pinRepository.save(pin);
        } else {
            pinRepository.save(PaymentPin.builder()
                    .user(user)
                    .pinHash(passwordEncoder.encode(req.pin()))
                    .build());
        }
        return new StatusResponse(true, null);
    }

    /** Called before every payment. noRollbackFor: failed attempts must be saved even though we throw */
    @Transactional(noRollbackFor = ApiException.class)
    public void verify(User user, String pin) {
        PaymentPin p = pinRepository.findByUserId(user.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.PRECONDITION_REQUIRED, "Set up your KitePay PIN first"));
        check(p, pin);
    }

    private void check(PaymentPin p, String pin) {
        if (isLocked(p)) {
            long minutes = Math.max(1, Duration.between(Instant.now(), p.getLockedUntil()).toMinutes() + 1);
            throw new ApiException(HttpStatus.LOCKED, "Too many wrong PINs. Try again in " + minutes + " min.");
        }
        if (pin != null && pin.matches("\\d{4}") && passwordEncoder.matches(pin, p.getPinHash())) {
            p.setFailedAttempts(0);
            p.setLockedUntil(null);
            pinRepository.save(p);
            return;
        }
        int attempts = p.getFailedAttempts() + 1;
        if (attempts >= MAX_ATTEMPTS) {
            p.setFailedAttempts(0);
            p.setLockedUntil(Instant.now().plus(LOCK_TIME));
            pinRepository.save(p);
            throw new ApiException(HttpStatus.LOCKED, "Too many wrong PINs. Payments are locked for 5 minutes.");
        }
        p.setFailedAttempts(attempts);
        pinRepository.save(p);
        int left = MAX_ATTEMPTS - attempts;
        throw new ApiException(HttpStatus.FORBIDDEN, "Wrong PIN. " + left + (left == 1 ? " attempt" : " attempts") + " left.");
    }

    private static boolean isLocked(PaymentPin p) {
        return p.getLockedUntil() != null && p.getLockedUntil().isAfter(Instant.now());
    }
}
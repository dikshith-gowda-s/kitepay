package com.kitepay.backend.service;

import com.kitepay.backend.exception.ApiException;
import com.kitepay.backend.model.PaymentPin;
import com.kitepay.backend.model.User;
import com.kitepay.backend.repository.PaymentPinRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.Instant;
import java.util.Optional;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class PinServiceTest {

    private final PaymentPinRepository repo = mock(PaymentPinRepository.class);
    private final PasswordEncoder encoder = new BCryptPasswordEncoder(4); // low cost = fast tests
    private final PinService pinService = new PinService(repo, encoder);
    private final User user = mock(User.class);
    private PaymentPin pin;

    @BeforeEach
    void setUp() {
        when(user.getId()).thenReturn(1L);
        pin = PaymentPin.builder().user(user).pinHash(encoder.encode("4826")).build();
        when(repo.findByUserId(1L)).thenReturn(Optional.of(pin));
        when(repo.save(any())).thenAnswer(inv -> inv.getArgument(0));
    }

    @Test
    @DisplayName("Correct PIN is accepted and resets failed attempts")
    void correctPin() {
        pin.setFailedAttempts(2);
        assertThatCode(() -> pinService.verify(user, "4826")).doesNotThrowAnyException();
        assertThat(pin.getFailedAttempts()).isZero();
    }

    @Test
    @DisplayName("Wrong PIN is rejected and counted")
    void wrongPin() {
        assertThatThrownBy(() -> pinService.verify(user, "9173"))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("2 attempts left");
        assertThat(pin.getFailedAttempts()).isEqualTo(1);
    }

    @Test
    @DisplayName("3 wrong PINs lock payments")
    void locksAfterThreeWrong() {
        catchThrowable(() -> pinService.verify(user, "1111"));
        catchThrowable(() -> pinService.verify(user, "2222"));
        assertThatThrownBy(() -> pinService.verify(user, "3333"))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("locked");
        assertThat(pin.getLockedUntil()).isAfter(Instant.now());
    }

    @Test
    @DisplayName("While locked, even the correct PIN is refused")
    void lockedRefusesCorrectPin() {
        pin.setLockedUntil(Instant.now().plusSeconds(300));
        assertThatThrownBy(() -> pinService.verify(user, "4826"))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("Too many wrong PINs");
    }

    @Test
    @DisplayName("Easy-to-guess PINs like 1234 are rejected")
    void rejectsEasyPin() {
        assertThatThrownBy(() -> pinService.setPin(user, new PinService.SetPinRequest("1234", "4826")))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("too easy");
    }

    @Test
    @DisplayName("Paying without a PIN set up asks you to create one")
    void noPinYet() {
        when(repo.findByUserId(1L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> pinService.verify(user, "4826"))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("Set up your KitePay PIN");
    }

    @Test
    @DisplayName("The PIN is stored as a hash, never as plain digits")
    void pinIsHashed() {
        assertThat(pin.getPinHash()).isNotEqualTo("4826").startsWith("$2");
        assertThat(encoder.matches("4826", pin.getPinHash())).isTrue();
    }
}
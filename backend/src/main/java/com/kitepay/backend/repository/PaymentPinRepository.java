package com.kitepay.backend.repository;

import com.kitepay.backend.model.PaymentPin;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface PaymentPinRepository extends JpaRepository<PaymentPin, Long> {

    Optional<PaymentPin> findByUserId(Long userId);
}
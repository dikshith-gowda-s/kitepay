package com.kitepay.backend.repository;

import com.kitepay.backend.model.AutoPay;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface AutoPayRepository extends JpaRepository<AutoPay, Long> {

    List<AutoPay> findByUserIdOrderByCreatedAtDesc(Long userId);

    Optional<AutoPay> findByIdAndUserId(Long id, Long userId);

    /** All active AutoPays whose next payment is due */
    List<AutoPay> findByActiveTrueAndNextRunAtLessThanEqual(Instant now);
}
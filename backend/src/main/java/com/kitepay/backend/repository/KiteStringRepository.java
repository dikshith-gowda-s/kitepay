package com.kitepay.backend.repository;

import com.kitepay.backend.model.KiteString;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface KiteStringRepository extends JpaRepository<KiteString, Long> {

    List<KiteString> findByUserIdOrderByCreatedAtDesc(Long userId);

    Optional<KiteString> findByIdAndUserId(Long id, Long userId);

    List<KiteString> findByActiveTrueAndTriggerTypeAndNextRunAtLessThanEqual(KiteString.Trigger trigger, Instant now);

    List<KiteString> findByActiveTrueAndTriggerType(KiteString.Trigger trigger);
}
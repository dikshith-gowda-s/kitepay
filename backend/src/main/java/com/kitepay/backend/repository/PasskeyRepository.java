package com.kitepay.backend.repository;

import com.kitepay.backend.model.PasskeyCredential;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface PasskeyRepository extends JpaRepository<PasskeyCredential, Long> {

    List<PasskeyCredential> findByUserIdOrderByCreatedAtAsc(Long userId);

    Optional<PasskeyCredential> findByCredentialIdAndUserId(String credentialId, Long userId);

    Optional<PasskeyCredential> findByIdAndUserId(Long id, Long userId);

    boolean existsByCredentialId(String credentialId);
}
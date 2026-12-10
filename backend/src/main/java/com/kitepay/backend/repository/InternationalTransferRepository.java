package com.kitepay.backend.repository;

import com.kitepay.backend.model.InternationalTransfer;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface InternationalTransferRepository extends JpaRepository<InternationalTransfer, Long> {
    Optional<InternationalTransfer> findByTransaction_ReferenceId(String referenceId);
    List<InternationalTransfer> findByTransaction_Sender_IdOrderByCreatedAtDesc(Long senderId);
}
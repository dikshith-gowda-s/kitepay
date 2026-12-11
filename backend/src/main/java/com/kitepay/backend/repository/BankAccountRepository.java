package com.kitepay.backend.repository;

import com.kitepay.backend.model.BankAccount;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface BankAccountRepository extends JpaRepository<BankAccount, Long> {

    List<BankAccount> findByUserIdAndRemovedFalseOrderByCreatedAtAsc(Long userId);

    Optional<BankAccount> findByIdAndUserIdAndRemovedFalse(Long id, Long userId);

    boolean existsByUserIdAndIfscAndAccountLast4AndRemovedFalse(Long userId, String ifsc, String accountLast4);
}
package com.kitepay.backend.repository;

import com.kitepay.backend.model.User;
import com.kitepay.backend.model.Wallet;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface WalletRepository extends JpaRepository<Wallet, Long> {
    Optional<Wallet> findByUser(User user);
}
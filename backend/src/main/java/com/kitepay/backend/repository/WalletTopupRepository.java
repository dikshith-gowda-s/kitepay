package com.kitepay.backend.repository;

import com.kitepay.backend.model.WalletTopup;
import org.springframework.data.jpa.repository.JpaRepository;

public interface WalletTopupRepository extends JpaRepository<WalletTopup, Long> {
}
package com.kitepay.backend.repository;

import com.kitepay.backend.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByEmail(String email);
    Optional<User> findByKitepayId(String kitepayId);
    boolean existsByEmail(String email);
    boolean existsByPhone(String phone);
    boolean existsByKitepayId(String kitepayId);
}
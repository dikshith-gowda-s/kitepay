package com.kitepay.backend.model;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;

@Entity
@Table(name = "payment_pins")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PaymentPin {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", unique = true)
    private User user;

    /** BCrypt hash: the real PIN is never stored */
    @Column(nullable = false, length = 100)
    private String pinHash;

    private int failedAttempts;

    private Instant lockedUntil;

    @UpdateTimestamp
    private Instant updatedAt;
}
package com.kitepay.backend.model;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;

@Entity
@Table(name = "bank_accounts")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class BankAccount {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private User user;

    @Column(nullable = false, length = 60)
    private String bankName;

    @Column(nullable = false, length = 80)
    private String holderName;

    /** Only the last 4 digits are ever stored, never the full account number */
    @Column(nullable = false, length = 4)
    private String accountLast4;

    @Column(nullable = false, length = 11)
    private String ifsc;

    private boolean primaryAccount;

    /** Soft delete: keeps old top-up records valid */
    private boolean removed;

    @CreationTimestamp
    private Instant createdAt;
}
package com.kitepay.backend.model;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "international_transfers")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class InternationalTransfer {

    public enum Speed { EXPRESS, ECONOMY }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(optional = false)
    @JoinColumn(name = "transaction_id", unique = true)
    private Transaction transaction;          // the wallet debit

    @Column(nullable = false, length = 80)
    private String recipientName;

    @Column(nullable = false, length = 2)
    private String recipientCountry;          // US, GB, ...

    @Column(nullable = false, length = 80)
    private String recipientBank;

    @Column(nullable = false, length = 4)
    private String accountLast4;              // we never store the full account number

    @Column(nullable = false, length = 3)
    private String toCurrency;

    @Column(nullable = false, precision = 15, scale = 2)
    private BigDecimal sendAmount;            // INR

    @Column(nullable = false, precision = 15, scale = 2)
    private BigDecimal fee;                   // INR

    @Column(nullable = false, precision = 18, scale = 6)
    private BigDecimal rate;                  // 1 INR = rate x toCurrency

    @Column(nullable = false, precision = 15, scale = 2)
    private BigDecimal receiveAmount;         // in toCurrency

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private Speed speed;

    @Column(nullable = false, length = 40)
    private String purpose;                   // required by RBI rules for outward remittance

    private LocalDateTime createdAt;

    @PrePersist
    void onCreate() {
        createdAt = LocalDateTime.now();
    }
}
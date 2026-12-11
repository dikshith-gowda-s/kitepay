package com.kitepay.backend.model;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "autopays")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AutoPay {

    public enum Frequency { DAILY, WEEKLY, MONTHLY }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    private User user;

    @Column(nullable = false, length = 60)
    private String receiverKitepayId;

    @Column(nullable = false, length = 80)
    private String receiverName;

    @Column(nullable = false, precision = 15, scale = 2)
    private BigDecimal amount;

    @Column(length = 100)
    private String note;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private Frequency frequency;

    @Column(nullable = false)
    private Instant nextRunAt;

    private boolean active;

    private Instant lastRunAt;

    @Column(length = 10)
    private String lastStatus;

    @Column(length = 300)
    private String lastMessage;

    private int runs;

    @CreationTimestamp
    private Instant createdAt;
}
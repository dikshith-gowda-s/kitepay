package com.kitepay.backend.model;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "kite_strings")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class KiteString {

    public enum Trigger { SCHEDULE, ON_RECEIVE }
    public enum Frequency { DAILY, WEEKLY, MONTHLY }
    public enum ActionType { PAY_FIXED, PAY_PERCENT }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    private User user;

    /** What the user typed or said */
    @Column(nullable = false, length = 300)
    private String ruleText;

    @Column(nullable = false, length = 200)
    private String summary;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 12)
    private Trigger triggerType;

    @Enumerated(EnumType.STRING)
    @Column(length = 10)
    private Frequency frequency;

    @Column(length = 10)
    private String dayOfWeek;

    private Integer dayOfMonth;

    @Column(length = 60)
    private String fromKitepayId;

    @Column(length = 80)
    private String fromName;

    /** Condition: only run if the wallet balance is at least this much */
    @Column(precision = 15, scale = 2)
    private BigDecimal minBalance;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 12)
    private ActionType actionType;

    /** Rupees for PAY_FIXED, percent for PAY_PERCENT */
    @Column(nullable = false, precision = 15, scale = 2)
    private BigDecimal amount;

    @Column(nullable = false, length = 60)
    private String toKitepayId;

    @Column(nullable = false, length = 80)
    private String toName;

    private boolean active;

    private Instant nextRunAt;

    /** ON_RECEIVE: the last incoming transaction already looked at */
    private Long lastSeenTxnId;

    private int runs;

    private Instant lastRunAt;

    @Column(length = 10)
    private String lastStatus;

    @Column(length = 300)
    private String lastMessage;

    @CreationTimestamp
    private Instant createdAt;
}
package com.kitepay.backend.model;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;

@Entity
@Table(name = "passkeys")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PasskeyCredential {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private User user;

    /** base64url credential ID from the authenticator */
    @Column(nullable = false, unique = true, length = 512)
    private String credentialId;

    /** base64url SPKI public key (the private key never leaves the device) */
    @Column(nullable = false, length = 1024)
    private String publicKey;

    private int algorithm;

    private long signCount;

    @Column(length = 80)
    private String label;

    @CreationTimestamp
    private Instant createdAt;
}
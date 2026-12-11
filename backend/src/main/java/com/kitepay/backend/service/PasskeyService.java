package com.kitepay.backend.service;

import com.kitepay.backend.exception.ApiException;
import com.kitepay.backend.model.PasskeyCredential;
import com.kitepay.backend.model.User;
import com.kitepay.backend.repository.PasskeyRepository;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.*;
import java.security.spec.X509EncodedKeySpec;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * 👆 WebAuthn passkeys (Touch ID / fingerprint), verified from scratch:
 * challenge + origin + RP ID hash + user-verification flag + ES256 signature + sign counter.
 */
@Service
public class PasskeyService {

    private static final Base64.Encoder ENC = Base64.getUrlEncoder().withoutPadding();
    private static final Base64.Decoder DEC = Base64.getUrlDecoder();
    private static final Duration CHALLENGE_TTL = Duration.ofMinutes(2);
    private static final int ES256 = -7;

    private final PasskeyRepository passkeyRepository;
    private final String rpId;
    private final Set<String> allowedOrigins;
    private final SecureRandom random = new SecureRandom();
    /** Pending one-time challenges, e.g. "pay:5" → challenge for user 5 */
    private final Map<String, Pending> pending = new ConcurrentHashMap<>();

    private record Pending(String challenge, Instant expiresAt) {
    }

    public PasskeyService(PasskeyRepository passkeyRepository,
                          @Value("${kitepay.webauthn.rp-id:localhost}") String rpId,
                          @Value("${kitepay.webauthn.origins:http://localhost:5173}") String origins) {
        this.passkeyRepository = passkeyRepository;
        this.rpId = rpId;
        this.allowedOrigins = Set.of(origins.split(","));
    }

    public record RegisterOptions(String challenge, String rpId, String userId, String userName,
                                  String displayName, List<String> excludeIds) {
    }

    public record RegisterRequest(@NotBlank String credentialId, @NotBlank String clientDataJSON,
                                  @NotBlank String publicKey, int algorithm, @Size(max = 80) String label) {
    }

    public record PasskeyResponse(Long id, String label, Instant createdAt) {
    }

    public record AssertionOptions(String challenge, String rpId, List<String> allowIds) {
    }

    // ---------- Setup ----------

    public RegisterOptions registerOptions(User user) {
        String challenge = newChallenge("reg:" + user.getId());
        List<String> existing = credentialIds(user);
        String userHandle = ENC.encodeToString(("kitepay-" + user.getId()).getBytes(StandardCharsets.UTF_8));
        return new RegisterOptions(challenge, rpId, userHandle, user.getKitepayId(), user.getFullName(), existing);
    }

    @Transactional
    public PasskeyResponse register(User user, RegisterRequest req) {
        checkClientData(DEC.decode(req.clientDataJSON()), "webauthn.create", "reg:" + user.getId());
        if (req.algorithm() != ES256) throw fail("only ES256 passkeys are supported");
        publicKey(req.publicKey()); // throws if the key is not a valid EC public key
        if (passkeyRepository.existsByCredentialId(req.credentialId())) {
            throw new ApiException(HttpStatus.CONFLICT, "This fingerprint is already added");
        }
        PasskeyCredential saved = passkeyRepository.save(PasskeyCredential.builder()
                .user(user)
                .credentialId(req.credentialId())
                .publicKey(req.publicKey())
                .algorithm(req.algorithm())
                .label(req.label() == null || req.label().isBlank() ? "Fingerprint" : req.label().trim())
                .build());
        return new PasskeyResponse(saved.getId(), saved.getLabel(), saved.getCreatedAt());
    }

    @Transactional(readOnly = true)
    public List<PasskeyResponse> list(User user) {
        return passkeyRepository.findByUserIdOrderByCreatedAtAsc(user.getId()).stream()
                .map(p -> new PasskeyResponse(p.getId(), p.getLabel(), p.getCreatedAt())).toList();
    }

    @Transactional
    public void delete(User user, Long id) {
        passkeyRepository.delete(passkeyRepository.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Fingerprint not found")));
    }

    // ---------- Paying ----------

    public AssertionOptions paymentChallenge(User user) {
        List<String> ids = credentialIds(user);
        if (ids.isEmpty()) throw new ApiException(HttpStatus.NOT_FOUND, "No fingerprint set up");
        return new AssertionOptions(newChallenge("pay:" + user.getId()), rpId, ids);
    }

    /** Header format: credentialId.clientDataJSON.authenticatorData.signature (all base64url) */
    @Transactional(noRollbackFor = ApiException.class)
    public void verifyPayment(User user, String header) {
        String[] parts = header.split("\\.");
        if (parts.length != 4) throw fail("malformed approval");

        PasskeyCredential cred = passkeyRepository.findByCredentialIdAndUserId(parts[0], user.getId())
                .orElseThrow(() -> fail("unknown fingerprint"));
        byte[] clientData = DEC.decode(parts[1]);
        byte[] authData = DEC.decode(parts[2]);
        byte[] signature = DEC.decode(parts[3]);

        // 1. Right type, right one-time challenge, right website
        checkClientData(clientData, "webauthn.get", "pay:" + user.getId());

        // 2. Authenticator data: RP ID hash + flags + counter
        if (authData.length < 37) throw fail("bad authenticator data");
        if (!MessageDigest.isEqual(Arrays.copyOfRange(authData, 0, 32), sha256(rpId.getBytes(StandardCharsets.UTF_8)))) {
            throw fail("signed for a different website");
        }
        int flags = authData[32] & 0xff;
        if ((flags & 0x01) == 0) throw fail("user was not present");
        if ((flags & 0x04) == 0) throw fail("fingerprint was not verified");
        long count = ((authData[33] & 0xffL) << 24) | ((authData[34] & 0xffL) << 16)
                | ((authData[35] & 0xffL) << 8) | (authData[36] & 0xffL);

        // 3. ES256 signature over authenticatorData || SHA-256(clientDataJSON)
        try {
            Signature verifier = Signature.getInstance("SHA256withECDSA");
            verifier.initVerify(publicKey(cred.getPublicKey()));
            verifier.update(authData);
            verifier.update(sha256(clientData));
            if (!verifier.verify(signature)) throw fail("signature doesn't match");
        } catch (GeneralSecurityException e) {
            throw fail("signature doesn't match");
        }

        // 4. Clone detection (some platform authenticators always report 0)
        if (count != 0 || cred.getSignCount() != 0) {
            if (count <= cred.getSignCount()) throw fail("possible cloned authenticator");
            cred.setSignCount(count);
            passkeyRepository.save(cred);
        }
    }

    // ---------- Helpers ----------

    private void checkClientData(byte[] json, String expectedType, String key) {
        String s = new String(json, StandardCharsets.UTF_8);
        Pending p = pending.remove(key); // single use: a challenge can never be used twice
        if (p == null || p.expiresAt().isBefore(Instant.now())) throw fail("request expired, try again");
        if (!expectedType.equals(field(s, "type"))) throw fail("wrong request type");
        String challenge = field(s, "challenge");
        if (challenge == null || !MessageDigest.isEqual(p.challenge().getBytes(StandardCharsets.UTF_8),
                challenge.getBytes(StandardCharsets.UTF_8))) {
            throw fail("challenge doesn't match");
        }
        if (!allowedOrigins.contains(field(s, "origin"))) throw fail("unknown website");
    }

    private String newChallenge(String key) {
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        String challenge = ENC.encodeToString(bytes);
        pending.put(key, new Pending(challenge, Instant.now().plus(CHALLENGE_TTL)));
        return challenge;
    }

    private List<String> credentialIds(User user) {
        return passkeyRepository.findByUserIdOrderByCreatedAtAsc(user.getId()).stream()
                .map(PasskeyCredential::getCredentialId).toList();
    }

    private static PublicKey publicKey(String base64) {
        try {
            return KeyFactory.getInstance("EC").generatePublic(new X509EncodedKeySpec(DEC.decode(base64)));
        } catch (GeneralSecurityException | IllegalArgumentException e) {
            throw fail("invalid public key");
        }
    }

    private static byte[] sha256(byte[] data) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(data);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    private static String field(String json, String name) {
        Matcher m = Pattern.compile("\"" + name + "\"\\s*:\\s*\"([^\"]*)\"").matcher(json);
        return m.find() ? m.group(1) : null;
    }

    private static ApiException fail(String reason) {
        return new ApiException(HttpStatus.FORBIDDEN, "Fingerprint check failed: " + reason);
    }
}
package com.kitepay.backend.service;

import com.kitepay.backend.exception.ApiException;
import com.kitepay.backend.model.Transaction;
import com.kitepay.backend.model.User;
import jakarta.persistence.EntityManager;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.URLDecoder;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.util.Base64;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

/**
 * 🔏 Proof-of-Pay: receipts carry an HMAC-SHA256 signature that only the server can create,
 * so a shopkeeper can tell a real payment from an edited or fake screenshot.
 */
@Service
public class ReceiptService {

    private static final Base64.Encoder B64 = Base64.getUrlEncoder().withoutPadding();

    private final EntityManager em;
    private final byte[] receiptKey;

    public ReceiptService(EntityManager em, @Value("${kitepay.jwt.secret}") String masterSecret) {
        this.em = em;
        // Key derivation: a separate key used ONLY for receipts (domain separation)
        this.receiptKey = hmac(masterSecret.getBytes(StandardCharsets.UTF_8), "kitepay-receipt-v1");
    }

    public record ReceiptResponse(String referenceId, BigDecimal amount, String fromName, String fromKitepayId,
                                  String toName, String toKitepayId, Object paidAt, String qr) {
    }

    public record VerifyRequest(@NotBlank @Size(max = 500) String payload) {
    }

    public record VerifyResponse(String status, String message, String referenceId, BigDecimal amount,
                                 String fromName, String toName, String toKitepayId, Object paidAt) {
        static VerifyResponse fake(String message) {
            return new VerifyResponse("FAKE", message, null, null, null, null, null, null);
        }
    }

    /** The signed receipt for a payment (only the payer or the receiver can see it) */
    @Transactional(readOnly = true)
    public ReceiptResponse receipt(User viewer, String ref) {
        Transaction t = find(ref).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Receipt not found"));
        boolean isParty = t.getSender().getId().equals(viewer.getId())
                || (t.getReceiver() != null && t.getReceiver().getId().equals(viewer.getId()));
        if (!isParty) throw new ApiException(HttpStatus.NOT_FOUND, "Receipt not found");
        if (t.getType() != Transaction.Type.P2P || t.getReceiver() == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Proof-of-Pay is available for KitePay-to-KitePay payments");
        }

        String amount = money(t.getAmount());
        String to = t.getReceiver().getKitepayId();
        String qr = "kitepay://verify?r=" + enc(ref) + "&a=" + amount + "&t=" + enc(to) + "&s=" + sign(ref, amount, to);

        return new ReceiptResponse(ref, t.getAmount(), t.getSender().getFullName(), t.getSender().getKitepayId(),
                t.getReceiver().getFullName(), to, t.getCreatedAt(), qr);
    }

    /** Check a scanned receipt QR: signature first, then the real ledger */
    @Transactional(readOnly = true)
    public VerifyResponse verify(User verifier, String payload) {
        if (!payload.startsWith("kitepay://verify")) return VerifyResponse.fake("This isn't a KitePay receipt.");
        Map<String, String> q = query(payload);
        String ref = q.get("r"), amount = q.get("a"), to = q.get("t"), sig = q.get("s");
        if (ref == null || amount == null || to == null || sig == null) {
            return VerifyResponse.fake("This receipt is incomplete or damaged.");
        }

        // 1. Signature: any edit to the reference, amount or receiver breaks it
        byte[] expected = sign(ref, amount, to).getBytes(StandardCharsets.UTF_8);
        if (!MessageDigest.isEqual(expected, sig.getBytes(StandardCharsets.UTF_8))) { // constant-time compare
            return VerifyResponse.fake("This receipt was edited or forged. Its signature doesn't match.");
        }

        // 2. Ledger: the payment must really exist and match
        Optional<Transaction> found = find(ref);
        if (found.isEmpty()) return VerifyResponse.fake("No payment with this reference exists.");
        Transaction t = found.get();
        boolean matches = t.getStatus() == Transaction.Status.SUCCESS
                && t.getReceiver() != null
                && t.getReceiver().getKitepayId().equals(to)
                && t.getAmount().compareTo(new BigDecimal(amount)) == 0;
        if (!matches) return VerifyResponse.fake("This receipt doesn't match our records.");

        String fromName = t.getSender().getFullName();
        String toName = t.getReceiver().getFullName();
        if (t.getReceiver().getId().equals(verifier.getId())) {
            return new VerifyResponse("GENUINE", "Genuine payment. You received ₹" + amount + " from " + fromName + ".",
                    ref, t.getAmount(), fromName, toName, to, t.getCreatedAt());
        }
        return new VerifyResponse("GENUINE_NOT_YOURS",
                "This is a real payment, but it was paid to " + toName + " (" + to + "), not to you.",
                ref, t.getAmount(), fromName, toName, to, t.getCreatedAt());
    }

    private Optional<Transaction> find(String ref) {
        return em.createQuery("select t from Transaction t where t.referenceId = :r", Transaction.class)
                .setParameter("r", ref)
                .getResultStream().findFirst();
    }

    private String sign(String ref, String amount, String to) {
        return B64.encodeToString(hmac(receiptKey, "v1|" + ref + "|" + amount + "|" + to));
    }

    private static byte[] hmac(byte[] key, String data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(key, "HmacSHA256"));
            return mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("HMAC not available", e);
        }
    }

    private static String money(BigDecimal v) {
        return v.setScale(2, RoundingMode.HALF_UP).toPlainString();
    }

    private static String enc(String s) {
        return URLEncoder.encode(s, StandardCharsets.UTF_8);
    }

    private static Map<String, String> query(String payload) {
        Map<String, String> map = new HashMap<>();
        int start = payload.indexOf('?');
        if (start < 0) return map;
        for (String part : payload.substring(start + 1).split("&")) {
            int eq = part.indexOf('=');
            if (eq > 0) {
                map.put(URLDecoder.decode(part.substring(0, eq), StandardCharsets.UTF_8),
                        URLDecoder.decode(part.substring(eq + 1), StandardCharsets.UTF_8));
            }
        }
        return map;
    }
}
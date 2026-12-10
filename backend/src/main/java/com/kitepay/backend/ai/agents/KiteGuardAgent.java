package com.kitepay.backend.ai.agents;

import com.kitepay.backend.ai.GeminiClient;
import com.kitepay.backend.model.User;
import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentLinkedDeque;

/**
 * KiteGuard: fraud-risk agent. Scores every payment BEFORE money moves.
 * Rules give a transparent score; Gemini explains a block in plain language.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class KiteGuardAgent {

    public enum Level { LOW, MEDIUM, HIGH }

    public record Assessment(int score, Level level, List<String> reasons) {}

    private final EntityManager em;
    private final GeminiClient gemini;

    /** userId → times of their recent payments (in memory; Redis in production). */
    private final Map<Long, Deque<Instant>> recentPayments = new ConcurrentHashMap<>();

    public Assessment assess(User sender, User receiver, BigDecimal amount) {
        int score = 0;
        List<String> reasons = new ArrayList<>();

        // 1. Uses more than half of the balance?
        BigDecimal balance = em.createQuery(
                        "select w.balance from Wallet w where w.user.id = :id", BigDecimal.class)
                .setParameter("id", sender.getId())
                .getResultStream().findFirst().orElse(BigDecimal.ZERO);
        if (balance.signum() > 0 && amount.compareTo(balance.multiply(new BigDecimal("0.5"))) > 0) {
            score += 25;
            reasons.add("uses more than half of your balance");
        }

        // 2. Large amount?
        if (amount.compareTo(new BigDecimal("25000")) >= 0) {
            score += 20;
            reasons.add("is a large amount");
        }

        // 3. First time paying this person?
        Long paidBefore = em.createQuery(
                        "select count(t) from Transaction t where t.sender.id = :s and t.receiver.id = :r", Long.class)
                .setParameter("s", sender.getId())
                .setParameter("r", receiver.getId())
                .getSingleResult();
        if (paidBefore == 0) {
            score += 20;
            reasons.add("is your first payment to this person");
        }

        // 4. Many payments in a short time (velocity check)?
        int recent = countRecent(sender.getId());
        if (recent >= 3) {
            score += 30;
            reasons.add("comes right after " + recent + " payments in the last 10 minutes");
        }

        // 5. Late at night (India time)?
        if (LocalTime.now(ZoneId.of("Asia/Kolkata")).getHour() < 5) {
            score += 10;
            reasons.add("is being made late at night");
        }

        Level level = score >= 70 ? Level.HIGH : score >= 40 ? Level.MEDIUM : Level.LOW;
        log.info("KiteGuard: user={} amount={} score={} level={} reasons={}",
                sender.getKitepayId(), amount, score, level, reasons);
        return new Assessment(score, level, reasons);
    }

    /** Call after a payment succeeds, for the velocity check. */
    public void recordPayment(Long userId) {
        recentPayments.computeIfAbsent(userId, k -> new ConcurrentLinkedDeque<>()).addLast(Instant.now());
    }

    private int countRecent(Long userId) {
        Deque<Instant> times = recentPayments.get(userId);
        if (times == null) return 0;
        Instant cutoff = Instant.now().minus(Duration.ofMinutes(10));
        times.removeIf(t -> t.isBefore(cutoff));
        return times.size();
    }

    /** Gemini turns the rule reasons into one friendly sentence. Falls back to the rule text if AI fails. */
    public String explain(Assessment a, BigDecimal amount, String receiverId) {
        String rules = "This payment " + String.join(", ", a.reasons()) + ".";
        try {
            String ai = gemini.ask(
                    "You are KiteGuard, KitePay's fraud protection. In ONE friendly sentence (max 30 words), "
                            + "tell the user why their payment was paused for safety, using only the reasons given. "
                            + "Suggest trying a smaller amount or contacting support. No markdown.",
                    "Amount ₹" + amount + " to " + receiverId + ". Risk score " + a.score() + "/100. Reasons: " + rules);
            return (ai == null || ai.isBlank()) ? rules : ai;
        } catch (Exception e) {
            return rules;
        }
    }
}
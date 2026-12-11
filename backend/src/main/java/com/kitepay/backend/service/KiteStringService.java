package com.kitepay.backend.service;

import com.kitepay.backend.ai.Agent;
import com.kitepay.backend.ai.GeminiClient;
import com.kitepay.backend.dto.SendMoneyRequest;
import com.kitepay.backend.exception.ApiException;
import com.kitepay.backend.model.KiteString;
import com.kitepay.backend.model.KiteString.ActionType;
import com.kitepay.backend.model.KiteString.Frequency;
import com.kitepay.backend.model.KiteString.Trigger;
import com.kitepay.backend.model.Transaction;
import com.kitepay.backend.model.User;
import com.kitepay.backend.repository.KiteStringRepository;
import com.kitepay.backend.repository.UserRepository;
import jakarta.persistence.EntityManager;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.time.temporal.TemporalAdjusters;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;

/** 🧵 Kite Strings: "program your money in plain English" (Gemini parses, this engine runs) */
@Slf4j
@Service
@RequiredArgsConstructor
public class KiteStringService {

    private static final ZoneId INDIA = ZoneId.of("Asia/Kolkata");
    private static final LocalTime RUN_AT = LocalTime.of(10, 0);
    private static final String NOTE_PREFIX = "Kite String";

    private final KiteStringRepository repo;
    private final UserRepository userRepository;
    private final PaymentService paymentService;
    private final GeminiClient gemini;
    private final EntityManager em;

    public record ParseRequest(@NotBlank @Size(max = 300) String text) {
    }

    /** The rule card shown to the user before activating (also the create request) */
    public record Draft(@NotBlank @Size(max = 300) String text, String summary, @NotNull Trigger trigger,
                        Frequency frequency, String dayOfWeek, Integer dayOfMonth,
                        String fromKitepayId, String fromName, BigDecimal minBalance,
                        @NotNull ActionType action, @NotNull BigDecimal amount,
                        @NotBlank String toKitepayId, String toName) {
    }

    public record StringResponse(Long id, String text, String summary, Trigger trigger, Frequency frequency,
                                 String dayOfWeek, Integer dayOfMonth, String fromKitepayId, String fromName,
                                 BigDecimal minBalance, ActionType action, BigDecimal amount, String toKitepayId,
                                 String toName, boolean active, Instant nextRunAt, int runs, Instant lastRunAt,
                                 String lastStatus, String lastMessage) {
        static StringResponse from(KiteString s) {
            return new StringResponse(s.getId(), s.getRuleText(), s.getSummary(), s.getTriggerType(), s.getFrequency(),
                    s.getDayOfWeek(), s.getDayOfMonth(), s.getFromKitepayId(), s.getFromName(), s.getMinBalance(),
                    s.getActionType(), s.getAmount(), s.getToKitepayId(), s.getToName(), s.isActive(), s.getNextRunAt(),
                    s.getRuns(), s.getLastRunAt(), s.getLastStatus(), s.getLastMessage());
        }
    }

    // ================= 1. Plain English → rule (Gemini function calling) =================

    public Draft parse(User user, String text) {
        String today = ZonedDateTime.now(INDIA).format(DateTimeFormatter.ofPattern("EEEE d MMMM yyyy", Locale.ENGLISH));
        String contacts = contacts(user);
        String system = """
                You turn a sentence into a KitePay "Kite String": ONE automatic payment rule. Today is %s (India).
                People this user has paid before (name = KitePay ID): %s
                Call create_kite_string when the sentence describes one automatic payment:
                - trigger SCHEDULE with frequency DAILY, WEEKLY (+ day_of_week) or MONTHLY (+ day_of_month 1-28), or
                  trigger ON_RECEIVE (runs when the user receives money; from_kitepay_id if only from one person)
                - optional condition: only if the wallet balance is at least min_balance rupees
                - action PAY_FIXED (amount in rupees) or PAY_PERCENT (amount = percent of the money received, ON_RECEIVE only)
                - to_kitepay_id: the receiver's exact KitePay ID from the list above, or an ID the user wrote like name@kite
                If the sentence asks for anything else (investing, savings goals, bills, several actions, a person you
                cannot identify), do NOT call the function: reply in one short sentence saying what Kite Strings can do.
                """.formatted(today, contacts.isEmpty() ? "none yet" : contacts);

        Map<String, Object> decl = Agent.declaration(
                "create_kite_string",
                "Create one automatic KitePay payment rule",
                Map.of(
                        "trigger", Agent.prop("STRING", "SCHEDULE or ON_RECEIVE"),
                        "frequency", Agent.prop("STRING", "DAILY, WEEKLY or MONTHLY (SCHEDULE only)"),
                        "day_of_week", Agent.prop("STRING", "MONDAY to SUNDAY, for WEEKLY"),
                        "day_of_month", Agent.prop("NUMBER", "1 to 28, for MONTHLY"),
                        "from_kitepay_id", Agent.prop("STRING", "ON_RECEIVE only: react only to payments from this KitePay ID"),
                        "min_balance", Agent.prop("NUMBER", "Only run if the wallet balance is at least this many rupees"),
                        "action", Agent.prop("STRING", "PAY_FIXED or PAY_PERCENT"),
                        "amount", Agent.prop("NUMBER", "Rupees for PAY_FIXED, percent (1-100) for PAY_PERCENT"),
                        "to_kitepay_id", Agent.prop("STRING", "The receiver's KitePay ID"),
                        "summary", Agent.prop("STRING", "Short summary of the rule, max 12 words")),
                List.of("trigger", "action", "amount", "to_kitepay_id", "summary"));

        GeminiClient.GeminiReply reply = gemini.generate(system, List.of(GeminiClient.userMessage(text)), List.of(decl));
        if (!reply.isFunctionCall()) {
            String why = reply.text() == null || reply.text().isBlank()
                    ? "I couldn't turn that into a rule. Try: \"Every Friday send ₹500 to Amma\"."
                    : reply.text();
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, why);
        }

        Map<String, Object> a = reply.functionArgs();
        Draft draft = new Draft(text.trim(), str(a, "summary"), enumOf(Trigger.class, str(a, "trigger")),
                enumOf(Frequency.class, str(a, "frequency")), upper(str(a, "day_of_week")), intOf(a, "day_of_month"),
                lower(str(a, "from_kitepay_id")), null, dec(a, "min_balance"), enumOf(ActionType.class, str(a, "action")),
                dec(a, "amount"), lower(str(a, "to_kitepay_id")), null);
        return validate(user, draft);
    }

    /** Never trust the AI (or the browser): check and normalise every field on the server */
    private Draft validate(User user, Draft d) {
        if (d.trigger() == null) throw unclear("when this should run");
        if (d.action() == null || d.amount() == null) throw unclear("how much to pay");
        if (d.toKitepayId() == null) throw unclear("who to pay");

        User to = userRepository.findByKitepayId(d.toKitepayId().trim().toLowerCase())
                .orElseThrow(() -> new ApiException(HttpStatus.UNPROCESSABLE_ENTITY,
                        "I couldn't find " + d.toKitepayId() + " on KitePay. Use their KitePay ID, like amma@kite."));
        if (to.getId().equals(user.getId())) throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "A Kite String can't pay yourself.");

        Frequency frequency = null;
        String dayOfWeek = null;
        Integer dayOfMonth = null;
        String fromId = null, fromName = null;

        if (d.trigger() == Trigger.SCHEDULE) {
            if (d.frequency() == null) throw unclear("how often this should run");
            frequency = d.frequency();
            if (frequency == Frequency.WEEKLY) {
                dayOfWeek = d.dayOfWeek() != null && isDay(d.dayOfWeek()) ? d.dayOfWeek()
                        : ZonedDateTime.now(INDIA).getDayOfWeek().name();
            }
            if (frequency == Frequency.MONTHLY) {
                int dom = d.dayOfMonth() == null ? ZonedDateTime.now(INDIA).getDayOfMonth() : d.dayOfMonth();
                dayOfMonth = Math.max(1, Math.min(28, dom));
            }
            if (d.action() == ActionType.PAY_PERCENT) {
                throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "Percent payments only work with \"when I receive money\" rules.");
            }
        } else if (d.fromKitepayId() != null) {
            User from = userRepository.findByKitepayId(d.fromKitepayId().trim().toLowerCase())
                    .orElseThrow(() -> new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "I couldn't find " + d.fromKitepayId() + " on KitePay."));
            fromId = from.getKitepayId();
            fromName = from.getFullName();
        }

        BigDecimal amount = d.amount().setScale(2, RoundingMode.HALF_UP);
        if (d.action() == ActionType.PAY_PERCENT && (amount.compareTo(BigDecimal.ONE) < 0 || amount.compareTo(new BigDecimal("100")) > 0)) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "The percent must be between 1 and 100.");
        }
        if (d.action() == ActionType.PAY_FIXED && (amount.compareTo(BigDecimal.ONE) < 0 || amount.compareTo(new BigDecimal("100000")) > 0)) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "The amount must be between ₹1 and ₹1,00,000.");
        }
        BigDecimal minBalance = d.minBalance() == null || d.minBalance().signum() <= 0 ? null : d.minBalance().setScale(2, RoundingMode.HALF_UP);
        String summary = d.summary() == null || d.summary().isBlank() ? "Pay " + to.getFullName() + " automatically" : d.summary().trim();
        if (summary.length() > 200) summary = summary.substring(0, 200);

        return new Draft(d.text().trim(), summary, d.trigger(), frequency, dayOfWeek, dayOfMonth, fromId, fromName,
                minBalance, d.action(), amount, to.getKitepayId(), to.getFullName());
    }

    // ================= 2. Manage rules =================

    public StringResponse create(User user, Draft draft) {
        Draft d = validate(user, draft);
        KiteString s = KiteString.builder()
                .user(user).ruleText(d.text()).summary(d.summary()).triggerType(d.trigger())
                .frequency(d.frequency()).dayOfWeek(d.dayOfWeek()).dayOfMonth(d.dayOfMonth())
                .fromKitepayId(d.fromKitepayId()).fromName(d.fromName()).minBalance(d.minBalance())
                .actionType(d.action()).amount(d.amount()).toKitepayId(d.toKitepayId()).toName(d.toName())
                .active(true)
                .build();
        if (d.trigger() == Trigger.SCHEDULE) {
            s.setNextRunAt(nextRun(d.frequency(), d.dayOfWeek(), d.dayOfMonth(), Instant.now()));
        } else {
            s.setLastSeenTxnId(maxReceivedId(user.getId())); // only react to money that arrives from now on
        }
        return StringResponse.from(repo.save(s));
    }

    public List<StringResponse> list(User user) {
        return repo.findByUserIdOrderByCreatedAtDesc(user.getId()).stream().map(StringResponse::from).toList();
    }

    public StringResponse setActive(User user, Long id, boolean active) {
        KiteString s = owned(user, id);
        s.setActive(active);
        if (active && s.getTriggerType() == Trigger.SCHEDULE) {
            s.setNextRunAt(nextRun(s.getFrequency(), s.getDayOfWeek(), s.getDayOfMonth(), Instant.now()));
        }
        if (active && s.getTriggerType() == Trigger.ON_RECEIVE) {
            s.setLastSeenTxnId(maxReceivedId(user.getId())); // ignore money received while paused
        }
        return StringResponse.from(repo.save(s));
    }

    public void delete(User user, Long id) {
        repo.delete(owned(user, id));
    }

    /** Demo: run a scheduled string now (this cycle's payment, early) */
    public StringResponse runNow(User user, Long id) {
        KiteString s = owned(user, id);
        if (!s.isActive()) throw new ApiException(HttpStatus.BAD_REQUEST, "Resume this Kite String first");
        if (s.getTriggerType() != Trigger.SCHEDULE) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "This Kite String runs by itself when money arrives");
        }
        return runScheduled(s);
    }

    // ================= 3. The engine ⚙️ =================

    @Scheduled(fixedDelay = 30_000, initialDelay = 25_000)
    public void tick() {
        Instant now = Instant.now();
        for (KiteString s : repo.findByActiveTrueAndTriggerTypeAndNextRunAtLessThanEqual(Trigger.SCHEDULE, now)) {
            StringResponse r = runScheduled(s);
            log.info("Kite String #{} (schedule): {} · {}", s.getId(), r.lastStatus(), r.lastMessage());
        }
        for (KiteString s : repo.findByActiveTrueAndTriggerType(Trigger.ON_RECEIVE)) {
            checkReceived(s);
        }
    }

    private StringResponse runScheduled(KiteString s) {
        // One key per cycle: running early and then on schedule can never pay twice
        String key = "string-" + s.getId() + "-" + s.getNextRunAt().toEpochMilli();
        pay(s, s.getAmount(), key, null);
        s.setNextRunAt(nextRun(s.getFrequency(), s.getDayOfWeek(), s.getDayOfMonth(), Instant.now()));
        return StringResponse.from(repo.save(s));
    }

    private void checkReceived(KiteString s) {
        List<Object[]> rows = em.createQuery("""
                        select t.id, t.amount, t.sender.kitepayId, t.sender.fullName, t.note
                        from Transaction t
                        where t.receiver.id = :uid and t.id > :last and t.status = :ok
                        order by t.id""", Object[].class)
                .setParameter("uid", s.getUser().getId())
                .setParameter("last", s.getLastSeenTxnId() == null ? 0L : s.getLastSeenTxnId())
                .setParameter("ok", Transaction.Status.SUCCESS)
                .getResultList();
        if (rows.isEmpty()) return;

        for (Object[] r : rows) {
            Long txnId = (Long) r[0];
            s.setLastSeenTxnId(txnId);
            String note = (String) r[4];
            if (note != null && note.startsWith(NOTE_PREFIX)) continue; // 🔁 no chain reactions between strings
            if (s.getFromKitepayId() != null && !s.getFromKitepayId().equals(r[2])) continue;

            BigDecimal received = (BigDecimal) r[1];
            BigDecimal amount = s.getActionType() == ActionType.PAY_PERCENT
                    ? received.multiply(s.getAmount()).divide(new BigDecimal("100"), 2, RoundingMode.HALF_UP)
                    : s.getAmount();
            if (amount.compareTo(BigDecimal.ONE) < 0) continue;

            pay(s, amount, "string-" + s.getId() + "-rx-" + txnId, "after ₹" + received.toPlainString() + " from " + r[3]);
            log.info("Kite String #{} (on receive): {} · {}", s.getId(), s.getLastStatus(), s.getLastMessage());
        }
        repo.save(s);
    }

    private void pay(KiteString s, BigDecimal amount, String key, String context) {
        s.setLastRunAt(Instant.now());
        if (s.getMinBalance() != null) {
            BigDecimal balance = balance(s.getUser().getId());
            if (balance.compareTo(s.getMinBalance()) < 0) {
                s.setLastStatus("SKIPPED");
                s.setLastMessage("Skipped: balance ₹" + balance.toPlainString() + " is below ₹" + s.getMinBalance().toPlainString());
                return;
            }
        }
        try {
            User owner = userRepository.findById(s.getUser().getId()).orElseThrow();
            paymentService.sendMoney(owner, new SendMoneyRequest(s.getToKitepayId(), amount, NOTE_PREFIX + " #" + s.getId()), key);
            s.setRuns(s.getRuns() + 1);
            s.setLastStatus("SUCCESS");
            s.setLastMessage("Paid ₹" + amount.toPlainString() + " to " + s.getToName() + (context == null ? "" : " " + context));
        } catch (ApiException e) {
            s.setLastStatus("FAILED");
            s.setLastMessage(e.getMessage()); // e.g. Insufficient balance, or KiteGuard paused it
        } catch (Exception e) {
            log.warn("Kite String #{} failed: {}", s.getId(), e.getMessage());
            s.setLastStatus("FAILED");
            s.setLastMessage("Payment could not be completed");
        }
    }

    // ================= Helpers =================

    private static Instant nextRun(Frequency f, String dayOfWeek, Integer dayOfMonth, Instant after) {
        ZonedDateTime base = after.atZone(INDIA);
        ZonedDateTime next = base.with(RUN_AT);
        switch (f) {
            case DAILY -> {
                if (!next.isAfter(base)) next = next.plusDays(1);
            }
            case WEEKLY -> {
                next = next.with(TemporalAdjusters.nextOrSame(DayOfWeek.valueOf(dayOfWeek)));
                if (!next.isAfter(base)) next = next.plusWeeks(1);
            }
            case MONTHLY -> {
                next = next.withDayOfMonth(dayOfMonth);
                if (!next.isAfter(base)) next = next.plusMonths(1).withDayOfMonth(dayOfMonth);
            }
        }
        return next.toInstant();
    }

    private String contacts(User user) {
        List<Object[]> rows = em.createQuery("""
                        select distinct t.receiver.fullName, t.receiver.kitepayId from Transaction t
                        where t.sender.id = :id and t.receiver is not null""", Object[].class)
                .setParameter("id", user.getId())
                .setMaxResults(20)
                .getResultList();
        return rows.stream().map(r -> r[0] + " = " + r[1]).collect(Collectors.joining(", "));
    }

    private Long maxReceivedId(Long userId) {
        Long max = em.createQuery("select max(t.id) from Transaction t where t.receiver.id = :id", Long.class)
                .setParameter("id", userId).getSingleResult();
        return max == null ? 0L : max;
    }

    private BigDecimal balance(Long userId) {
        return em.createQuery("select w.balance from Wallet w where w.user.id = :id", BigDecimal.class)
                .setParameter("id", userId).getResultStream().findFirst().orElse(BigDecimal.ZERO);
    }

    private KiteString owned(User user, Long id) {
        return repo.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Kite String not found"));
    }

    private static ApiException unclear(String what) {
        return new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "I couldn't work out " + what + ". Try rephrasing.");
    }

    private static boolean isDay(String s) {
        try {
            DayOfWeek.valueOf(s);
            return true;
        } catch (IllegalArgumentException e) {
            return false;
        }
    }

    private static String str(Map<String, Object> a, String key) {
        Object v = a.get(key);
        if (v == null) return null;
        String s = String.valueOf(v).trim();
        return s.isEmpty() || s.equalsIgnoreCase("NONE") || s.equalsIgnoreCase("null") ? null : s;
    }

    private static String upper(String s) {
        return s == null ? null : s.toUpperCase(Locale.ROOT);
    }

    private static String lower(String s) {
        return s == null ? null : s.toLowerCase(Locale.ROOT);
    }

    private static BigDecimal dec(Map<String, Object> a, String key) {
        String s = str(a, key);
        if (s == null) return null;
        try {
            return new BigDecimal(s.replace(",", "").replace("₹", ""));
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private static Integer intOf(Map<String, Object> a, String key) {
        BigDecimal d = dec(a, key);
        return d == null ? null : d.intValue();
    }

    private static <E extends Enum<E>> E enumOf(Class<E> type, String s) {
        if (s == null) return null;
        try {
            return Enum.valueOf(type, s.toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            return null;
        }
    }
}
package com.kitepay.backend.service;

import com.kitepay.backend.dto.SendMoneyRequest;
import com.kitepay.backend.exception.ApiException;
import com.kitepay.backend.model.AutoPay;
import com.kitepay.backend.model.User;
import com.kitepay.backend.repository.AutoPayRepository;
import com.kitepay.backend.repository.UserRepository;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class AutoPayService {

    private static final ZoneId INDIA = ZoneId.of("Asia/Kolkata");

    private final AutoPayRepository autoPayRepository;
    private final UserRepository userRepository;
    private final PaymentService paymentService;

    public record CreateRequest(
            @NotBlank String toKitepayId,
            @NotNull @DecimalMin("1") @DecimalMax("100000") BigDecimal amount,
            @Size(max = 100) String note,
            @NotNull AutoPay.Frequency frequency,
            boolean startNow) {
    }

    public record AutoPayResponse(Long id, String toKitepayId, String toName, BigDecimal amount, String note,
                                  AutoPay.Frequency frequency, Instant nextRunAt, boolean active,
                                  Instant lastRunAt, String lastStatus, String lastMessage, int runs) {
        static AutoPayResponse from(AutoPay a) {
            return new AutoPayResponse(a.getId(), a.getReceiverKitepayId(), a.getReceiverName(), a.getAmount(),
                    a.getNote(), a.getFrequency(), a.getNextRunAt(), a.isActive(), a.getLastRunAt(),
                    a.getLastStatus(), a.getLastMessage(), a.getRuns());
        }
    }

    public List<AutoPayResponse> list(User user) {
        return autoPayRepository.findByUserIdOrderByCreatedAtDesc(user.getId())
                .stream().map(AutoPayResponse::from).toList();
    }

    public AutoPayResponse create(User user, CreateRequest req) {
        User receiver = userRepository.findByKitepayId(req.toKitepayId().trim().toLowerCase())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "No KitePay user with ID " + req.toKitepayId()));
        if (receiver.getId().equals(user.getId())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "You can't set up AutoPay to yourself");
        }

        Instant now = Instant.now();
        AutoPay autoPay = autoPayRepository.save(AutoPay.builder()
                .user(user)
                .receiverKitepayId(receiver.getKitepayId())
                .receiverName(receiver.getFullName())
                .amount(req.amount().setScale(2, RoundingMode.HALF_UP))
                .note(req.note() == null || req.note().isBlank() ? null : req.note().trim())
                .frequency(req.frequency())
                .nextRunAt(req.startNow() ? now : advance(now, req.frequency()))
                .active(true)
                .build());
        return AutoPayResponse.from(autoPay);
    }

    public AutoPayResponse setActive(User user, Long id, boolean active) {
        AutoPay a = owned(user, id);
        a.setActive(active);
        if (active && a.getNextRunAt().isBefore(Instant.now())) {
            a.setNextRunAt(advance(Instant.now(), a.getFrequency())); // don't pay all the missed cycles at once
        }
        return AutoPayResponse.from(autoPayRepository.save(a));
    }

    public void delete(User user, Long id) {
        autoPayRepository.delete(owned(user, id));
    }

    /** "Pay now": run this cycle's payment immediately (great for demos) */
    public AutoPayResponse runNow(User user, Long id) {
        AutoPay a = owned(user, id);
        if (!a.isActive()) throw new ApiException(HttpStatus.BAD_REQUEST, "Resume this AutoPay first");
        return execute(a);
    }

    /** ⏰ Every minute: pay every AutoPay that is due */
    @Scheduled(fixedDelay = 60_000, initialDelay = 20_000)
    public void runDue() {
        List<AutoPay> due = autoPayRepository.findByActiveTrueAndNextRunAtLessThanEqual(Instant.now());
        for (AutoPay a : due) {
            AutoPayResponse r = execute(a);
            log.info("AutoPay #{} ran: {} · {}", a.getId(), r.lastStatus(), r.lastMessage());
        }
    }

    private AutoPayResponse execute(AutoPay a) {
        Instant now = Instant.now();
        // One idempotency key per billing cycle: even if this runs twice, it can only pay once
        String key = "autopay-" + a.getId() + "-" + a.getNextRunAt().toEpochMilli();
        String note = "AutoPay" + (a.getNote() == null ? "" : " · " + a.getNote());

        try {
            User sender = userRepository.findById(a.getUser().getId()).orElseThrow();
            paymentService.sendMoney(sender, new SendMoneyRequest(a.getReceiverKitepayId(), a.getAmount(), note), key);
            a.setLastStatus("SUCCESS");
            a.setLastMessage("Paid ₹" + a.getAmount().toPlainString() + " to " + a.getReceiverName());
            a.setRuns(a.getRuns() + 1);
        } catch (ApiException e) {
            a.setLastStatus("FAILED");
            a.setLastMessage(e.getMessage()); // e.g. Insufficient balance, or KiteGuard paused it
        } catch (Exception e) {
            log.warn("AutoPay #{} failed: {}", a.getId(), e.getMessage());
            a.setLastStatus("FAILED");
            a.setLastMessage("Payment could not be completed");
        }

        a.setLastRunAt(now);
        Instant next = a.getNextRunAt();
        do {
            next = advance(next, a.getFrequency());
        } while (!next.isAfter(now));
        a.setNextRunAt(next);

        return AutoPayResponse.from(autoPayRepository.save(a));
    }

    private AutoPay owned(User user, Long id) {
        return autoPayRepository.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "AutoPay not found"));
    }

    private static Instant advance(Instant from, AutoPay.Frequency f) {
        ZonedDateTime z = from.atZone(INDIA);
        ZonedDateTime next = switch (f) {
            case DAILY -> z.plusDays(1);
            case WEEKLY -> z.plusWeeks(1);
            case MONTHLY -> z.plusMonths(1);
        };
        return next.toInstant();
    }
}
package com.kitepay.backend.ai.agents;

import com.kitepay.backend.ai.Agent;
import com.kitepay.backend.ai.AgentResult;
import com.kitepay.backend.model.User;
import com.kitepay.backend.repository.TransactionRepository;
import com.kitepay.backend.repository.UserRepository;
import com.kitepay.backend.repository.WalletRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;

@Component
@RequiredArgsConstructor
public class PayAssistantAgent implements Agent {

    private final UserRepository userRepository;
    private final TransactionRepository transactionRepository;
    private final WalletRepository walletRepository;

    @Override
    public String name() {
        return "Pay Assistant";
    }

    @Override
    public Map<String, Object> functionDeclaration() {
        return Agent.declaration(
                "prepare_payment",
                "Use when the user wants to send, pay or transfer money to another KitePay user inside India. "
                        + "It only prepares the payment for the user to confirm; it never sends money by itself.",
                Map.of(
                        "recipient", Agent.prop("STRING", "KitePay ID like amma@kite, or the person's name exactly as the user said it"),
                        "amount", Agent.prop("NUMBER", "Amount in Indian rupees"),
                        "note", Agent.prop("STRING", "Short reason such as dinner or rent; empty if none")),
                List.of("recipient", "amount"));
    }

    @Override
    public AgentResult handle(User user, String userMessage, Map<String, Object> args) {
        String recipient = String.valueOf(args.get("recipient")).trim().toLowerCase();
        String note = args.get("note") == null ? "" : String.valueOf(args.get("note")).trim();

        BigDecimal amount;
        try {
            amount = new BigDecimal(String.valueOf(args.get("amount"))).setScale(2, RoundingMode.HALF_UP);
        } catch (NumberFormatException e) {
            return new AgentResult(name(), "How much would you like to send?", null);
        }
        if (amount.signum() <= 0) {
            return new AgentResult(name(), "The amount must be more than ₹0.", null);
        }

        Optional<User> match = recipient.contains("@")
                ? userRepository.findByKitepayId(recipient)
                : findByNameInHistory(user, recipient);

        if (match.isEmpty()) {
            return new AgentResult(name(), "I couldn't find \"" + args.get("recipient")
                    + "\". Please tell me their KitePay ID, like amma@kite.", null);
        }
        User to = match.get();
        if (to.getId().equals(user.getId())) {
            return new AgentResult(name(), "You can't send money to yourself.", null);
        }

        BigDecimal balance = walletRepository.findByUser(user).orElseThrow().getBalance();
        if (balance.compareTo(amount) < 0) {
            return new AgentResult(name(), "Your balance is ₹" + balance + ", which isn't enough for ₹" + amount + ".", null);
        }

        Map<String, Object> action = new LinkedHashMap<>();
        action.put("type", "PAYMENT_CONFIRM");
        action.put("toKitepayId", to.getKitepayId());
        action.put("toName", to.getFullName());
        action.put("amount", amount);
        action.put("note", note);

        return new AgentResult(name(), "Ready to pay " + to.getFullName() + ". Please check and confirm.", action);
    }

    // "amma" -> finds "Amma Gowda" among people you've paid or been paid by
    private Optional<User> findByNameInHistory(User user, String name) {
        return transactionRepository.findBySenderIdOrReceiverIdOrderByCreatedAtDesc(user.getId(), user.getId())
                .stream()
                .map(t -> t.getSender().getId().equals(user.getId()) ? t.getReceiver() : t.getSender())
                .filter(Objects::nonNull)
                .filter(u -> u.getFullName().toLowerCase().contains(name))
                .findFirst();
    }
}
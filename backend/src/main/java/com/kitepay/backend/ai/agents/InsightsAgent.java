package com.kitepay.backend.ai.agents;

import com.kitepay.backend.ai.Agent;
import com.kitepay.backend.ai.AgentResult;
import com.kitepay.backend.ai.GeminiClient;
import com.kitepay.backend.model.Transaction;
import com.kitepay.backend.model.User;
import com.kitepay.backend.repository.TransactionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Component
@RequiredArgsConstructor
public class InsightsAgent implements Agent {

    private final TransactionRepository transactionRepository;
    private final GeminiClient gemini;

    @Override
    public String name() {
        return "Insights Agent";
    }

    @Override
    public Map<String, Object> functionDeclaration() {
        return Agent.declaration(
                "get_spending_insights",
                "Use when the user asks about their own spending, income, money sent or received, totals, "
                        + "budgets, or spending categories like food, travel or bills.",
                Map.of("question", Agent.prop("STRING", "The user's question about their money")),
                List.of("question"));
    }

    @Override
    public AgentResult handle(User user, String userMessage, Map<String, Object> args) {
        List<Transaction> txns = transactionRepository
                .findBySenderIdOrReceiverIdOrderByCreatedAtDesc(user.getId(), user.getId());

        if (txns.isEmpty()) {
            return new AgentResult(name(), "You don't have any transactions yet, so there's nothing to analyse.", null);
        }

        // Data minimisation: only date, type, direction, amount, name and note go to the AI. No emails, phones or accounts.
        String data = txns.stream().limit(100).map(t -> {
            boolean sent = t.getSender().getId().equals(user.getId());
            User other = sent ? t.getReceiver() : t.getSender();
            return String.format("%s | %s | %s | ₹%s | %s | note: %s",
                    t.getCreatedAt().toLocalDate(), t.getType(), sent ? "SENT" : "RECEIVED", t.getAmount(),
                    other != null ? other.getFullName() : "abroad",
                    t.getNote() == null ? "" : t.getNote());
        }).collect(Collectors.joining("\n"));

        String system = """
                You are KitePay's Insights Agent. You analyse the user's own wallet transactions.
                Today is %s. Amounts are in Indian rupees (₹).
                Infer a category for each transaction from its note and counterparty:
                Food, Groceries, Bills, Travel, Family, Shopping, International or Other.
                Answer the user's question in 2 to 4 short sentences with concrete numbers.
                Use only the data given. Do not use markdown.
                """.formatted(LocalDate.now());

        String question = String.valueOf(args.getOrDefault("question", userMessage));
        String reply = gemini.ask(system, "My transactions:\n" + data + "\n\nQuestion: " + question);
        return new AgentResult(name(), reply, null);
    }
}
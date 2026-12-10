package com.kitepay.backend.ai.agents;

import com.kitepay.backend.ai.Agent;
import com.kitepay.backend.ai.AgentResult;
import com.kitepay.backend.ai.GeminiClient;
import com.kitepay.backend.model.Feedback;
import com.kitepay.backend.model.User;
import com.kitepay.backend.repository.FeedbackRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Slf4j
@Component
@RequiredArgsConstructor
public class SentimentAgent implements Agent {

    private static final Set<String> CATEGORIES = Set.of(
            "PAYMENT_FAILED", "INTERNATIONAL_DELAY", "REFUND", "FRAUD", "APP_BUG", "PRAISE", "OTHER");

    private static final String PROMPT = """
            You analyse customer feedback for KitePay, a payments app.
            Reply with EXACTLY one line in this format, nothing else:
            SENTIMENT|URGENCY|CATEGORY|SUMMARY|REPLY
            SENTIMENT: POSITIVE, NEUTRAL or NEGATIVE
            URGENCY: LOW, MEDIUM or HIGH (HIGH = money stuck, missing, fraud, or very angry customer)
            CATEGORY: PAYMENT_FAILED, INTERNATIONAL_DELAY, REFUND, FRAUD, APP_BUG, PRAISE or OTHER
            SUMMARY: max 15 words describing the issue
            REPLY: a warm, empathetic 1-2 sentence reply to the customer. Do not promise refunds or timelines.
            Never use the | character inside SUMMARY or REPLY.
            """;

    private final GeminiClient gemini;
    private final FeedbackRepository feedbackRepository;

    @Override
    public String name() {
        return "Sentiment Agent";
    }

    @Override
    public Map<String, Object> functionDeclaration() {
        return Agent.declaration(
                "report_issue",
                "Use when the user complains, is unhappy or angry, reports a problem, or gives feedback or praise "
                        + "about KitePay (for example: money not received, app not working, bad experience, thank you).",
                Map.of("message", Agent.prop("STRING", "The user's complaint or feedback, in their own words")),
                List.of("message"));
    }

    @Override
    public AgentResult handle(User user, String userMessage, Map<String, Object> args) {
        String message = String.valueOf(args.getOrDefault("message", userMessage));
        Analysis a = analyse(user, message);

        String reply = a.reply();
        if (a.feedback().isPriority()) {
            reply += " I've marked this as priority so our team looks at it first. Ticket #" + a.feedback().getId() + ".";
        } else {
            reply += " Ticket #" + a.feedback().getId() + " has been saved.";
        }

        Map<String, Object> action = new LinkedHashMap<>();
        action.put("type", "FEEDBACK");
        action.put("ticketId", a.feedback().getId());
        action.put("sentiment", a.feedback().getSentiment().name());
        action.put("urgency", a.feedback().getUrgency().name());
        action.put("category", a.feedback().getCategory());
        action.put("priority", a.feedback().isPriority());
        return new AgentResult(name(), reply, action);
    }

    public record Analysis(Feedback feedback, String reply) {}

    /** Classify with Gemini, save as a ticket. Also used by the /api/feedback endpoint. */
    public Analysis analyse(User user, String message) {
        Feedback.Sentiment sentiment = Feedback.Sentiment.NEUTRAL;
        Feedback.Urgency urgency = Feedback.Urgency.MEDIUM;
        String category = "OTHER";
        String summary = message.length() > 100 ? message.substring(0, 100) : message;
        String reply = "Thanks for telling us. Our support team will look into this.";

        try {
            String line = gemini.ask(PROMPT, message).strip();
            String[] p = line.split("\\|");
            if (p.length >= 5) {
                sentiment = Feedback.Sentiment.valueOf(p[0].strip().toUpperCase());
                urgency = Feedback.Urgency.valueOf(p[1].strip().toUpperCase());
                String c = p[2].strip().toUpperCase();
                category = CATEGORIES.contains(c) ? c : "OTHER";
                summary = p[3].strip();
                reply = String.join(" ", Arrays.copyOfRange(p, 4, p.length)).strip();
            }
        } catch (Exception e) {
            log.warn("SentimentAgent: AI analysis failed ({}), saving with defaults", e.getMessage());
        }

        boolean priority = (sentiment == Feedback.Sentiment.NEGATIVE && urgency == Feedback.Urgency.HIGH)
                || "FRAUD".equals(category);

        Feedback saved = feedbackRepository.save(Feedback.builder()
                .user(user)
                .message(message)
                .sentiment(sentiment)
                .urgency(urgency)
                .category(category)
                .summary(summary)
                .priority(priority)
                .build());

        log.info("SentimentAgent: ticket={} sentiment={} urgency={} category={} priority={}",
                saved.getId(), sentiment, urgency, category, priority);
        return new Analysis(saved, reply);
    }
}
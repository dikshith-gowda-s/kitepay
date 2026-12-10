package com.kitepay.backend.ai;

import com.kitepay.backend.model.User;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class OrchestratorService {

    private static final String SYSTEM_PROMPT = """
                            For ANY question about how KitePay works (fees, limits, delivery time, failed payments,
                refunds, double payments, fraud checks, KiteGuard, account safety, OTP, supported countries, support)
                you MUST call answer_support_question. Never answer KitePay policy questions from your own knowledge../mvnw spring-boot:run
                            If the user complains, is unhappy, reports a problem with their own payment, or gives feedback or praise, call report_issue.
            """;

    private final GeminiClient gemini;
    private final List<Agent> agents;   // Spring injects every class that implements Agent

    public AgentResult chat(User user, String message) {
        List<Map<String, Object>> tools = agents.stream().map(Agent::functionDeclaration).toList();

        GeminiClient.GeminiReply reply = gemini.generate(
                SYSTEM_PROMPT, List.of(GeminiClient.userMessage(message)), tools);

        if (!reply.isFunctionCall()) {
            return new AgentResult("KiteAI", reply.text(), null);
        }

        return agents.stream()
                .filter(a -> a.functionDeclaration().get("name").equals(reply.functionName()))
                .findFirst()
                .map(a -> a.handle(user, message, reply.functionArgs()))
                .orElse(new AgentResult("KiteAI", "Sorry, I can't help with that yet.", null));
    }
}
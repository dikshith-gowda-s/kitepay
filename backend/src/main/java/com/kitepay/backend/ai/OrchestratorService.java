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
            You are KiteAI, the assistant inside KitePay, a payments app for India.
            KitePay has a wallet, payments to other users by KitePay ID (like amma@kite),
            and international transfers to the USA, UK, Europe, Canada, Australia and Singapore.
            When a request matches one of your tools, call exactly one tool.
            If no tool fits, answer briefly in at most 3 sentences.
            Never say that you have sent money; payments always need the user's confirmation.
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
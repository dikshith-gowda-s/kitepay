package com.kitepay.backend.ai.agents;

import com.kitepay.backend.ai.Agent;
import com.kitepay.backend.ai.AgentResult;
import com.kitepay.backend.ai.GeminiClient;
import com.kitepay.backend.ai.KnowledgeBase;
import com.kitepay.backend.model.User;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Component
@RequiredArgsConstructor
public class SupportAgent implements Agent {

    private final KnowledgeBase knowledgeBase;
    private final GeminiClient gemini;

    @Override
    public String name() {
        return "Support Agent";
    }

    @Override
    public Map<String, Object> functionDeclaration() {
        return Agent.declaration(
                "answer_support_question",
                "Use for questions about how KitePay works: fees, limits, delivery times, why a payment failed, "
                        + "refunds, double payments, fraud checks, account safety, OTP, KitePay IDs, supported countries or rules.",
                Map.of("question", Agent.prop("STRING", "The user's support question")),
                List.of("question"));
    }

    @Override
    public AgentResult handle(User user, String userMessage, Map<String, Object> args) {
        String question = String.valueOf(args.getOrDefault("question", userMessage));

        // 1. RETRIEVE the 3 most relevant help articles
        List<KnowledgeBase.Chunk> articles = knowledgeBase.search(question, 3);

        // 2. AUGMENT the prompt with only those articles
        String context = articles.stream()
                .map(c -> "### " + c.title() + "\n" + c.text())
                .collect(Collectors.joining("\n\n"));

        String system = """
                You are KitePay's Support Agent.
                Answer ONLY using the help articles below. If the answer is not in them,
                say you are not sure and suggest emailing support@kitepay.demo.
                Answer in 2 to 4 short sentences. Do not use markdown.

                Help articles:
                """ + context;

        // 3. GENERATE the answer
        String reply = gemini.ask(system, question);

        List<String> sources = articles.stream().map(KnowledgeBase.Chunk::title).toList();
        return new AgentResult(name(), reply, Map.of("type", "SOURCES", "titles", sources));
    }
}
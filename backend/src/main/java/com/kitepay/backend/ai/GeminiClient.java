package com.kitepay.backend.ai;

import com.kitepay.backend.exception.ApiException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Component
public class GeminiClient {

    private final RestClient restClient;
    private final String apiKey;
    private final String model;
    private final String embeddingModel;

    public GeminiClient(@Value("${kitepay.ai.gemini.api-key:}") String apiKey,
                        @Value("${kitepay.ai.gemini.model}") String model,
                        @Value("${kitepay.ai.gemini.embedding-model:gemini-embedding-001}") String embeddingModel) {
        this.apiKey = apiKey;
        this.model = model;
        this.embeddingModel = embeddingModel;

        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(10));
        factory.setReadTimeout(Duration.ofSeconds(60));

        this.restClient = RestClient.builder()
                .baseUrl("https://generativelanguage.googleapis.com/v1beta")
                .requestFactory(factory)
                .build();
    }

    public record GeminiReply(String text, String functionName, Map<String, Object> functionArgs) {
        public boolean isFunctionCall() { return functionName != null; }
    }

    public static Map<String, Object> userMessage(String text) {
        return Map.of("role", "user", "parts", List.of(Map.of("text", text)));
    }

    public String ask(String systemPrompt, String userText) {
        return generate(systemPrompt, List.of(userMessage(userText)), null).text();
    }

    @SuppressWarnings("unchecked")
    public GeminiReply generate(String systemPrompt,
                                List<Map<String, Object>> contents,
                                List<Map<String, Object>> functionDeclarations) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("systemInstruction", Map.of("parts", List.of(Map.of("text", systemPrompt))));
        body.put("contents", contents);
        if (functionDeclarations != null && !functionDeclarations.isEmpty()) {
            body.put("tools", List.of(Map.of("functionDeclarations", functionDeclarations)));
        }

        Map<String, Object> res = call(model, "generateContent", body);

        List<Map<String, Object>> candidates = (List<Map<String, Object>>) res.get("candidates");
        if (candidates == null || candidates.isEmpty()) {
            return new GeminiReply("Sorry, I couldn't answer that. Please try rephrasing.", null, null);
        }
        Map<String, Object> content = (Map<String, Object>) candidates.get(0).get("content");
        List<Map<String, Object>> parts = content == null ? List.of() : (List<Map<String, Object>>) content.get("parts");

        StringBuilder text = new StringBuilder();
        for (Map<String, Object> part : parts) {
            if (part.get("functionCall") instanceof Map<?, ?> fc) {
                Object args = fc.get("args");
                return new GeminiReply(null, (String) fc.get("name"),
                        args == null ? Map.of() : (Map<String, Object>) args);
            }
            if (part.get("text") instanceof String t && !Boolean.TRUE.equals(part.get("thought"))) {
                text.append(t);
            }
        }
        return new GeminiReply(text.toString().trim(), null, null);
    }

    /** Text → embedding vector (numbers that capture meaning). Used for RAG search. */
    @SuppressWarnings("unchecked")
    public float[] embed(String text) {
        Map<String, Object> body = Map.of("content", Map.of("parts", List.of(Map.of("text", text))));
        Map<String, Object> res = call(embeddingModel, "embedContent", body);

        Map<String, Object> embedding = (Map<String, Object>) res.get("embedding");
        List<Number> values = (List<Number>) embedding.get("values");
        float[] vector = new float[values.size()];
        for (int i = 0; i < vector.length; i++) {
            vector[i] = values.get(i).floatValue();
        }
        return vector;
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> call(String modelName, String method, Object body) {
        if (apiKey == null || apiKey.isBlank()) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "AI is not configured: GEMINI_API_KEY is missing");
        }
        for (int attempt = 1; ; attempt++) {
            try {
                return restClient.post()
                        .uri("/models/{model}:{method}", modelName, method)
                        .header("x-goog-api-key", apiKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(body)
                        .retrieve()
                        .body(Map.class);
            } catch (RestClientResponseException e) {
                int code = e.getStatusCode().value();
                if ((code == 500 || code == 503) && attempt < 3) {
                    sleep(1000L * attempt);
                    continue;
                }
                String hint = switch (code) {
                    case 400, 401, 403 -> "check your GEMINI_API_KEY";
                    case 404 -> "model '" + modelName + "' not found, check application.yml";
                    case 429 -> "free quota reached, wait a minute and try again";
                    default -> "try again shortly";
                };
                throw new ApiException(HttpStatus.BAD_GATEWAY, "AI service error " + code + ": " + hint);
            } catch (ResourceAccessException e) {
                throw new ApiException(HttpStatus.GATEWAY_TIMEOUT, "AI service took too long, please try again");
            }
        }
    }

    private static void sleep(long ms) {
        try {
            Thread.sleep(ms);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}
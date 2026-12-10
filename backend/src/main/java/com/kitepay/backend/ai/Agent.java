package com.kitepay.backend.ai;

import com.kitepay.backend.model.User;

import java.util.List;
import java.util.Map;

public interface Agent {

    /** Name shown in the chat, e.g. "Pay Assistant" */
    String name();

    /** How Gemini sees this agent: a tool with a name, a description and parameters */
    Map<String, Object> functionDeclaration();

    /** Do the work once Gemini chooses this agent */
    AgentResult handle(User user, String userMessage, Map<String, Object> args);

    // helpers to describe tools in Gemini's format
    static Map<String, Object> declaration(String name, String description,
                                           Map<String, Object> properties, List<String> required) {
        return Map.of(
                "name", name,
                "description", description,
                "parameters", Map.of("type", "OBJECT", "properties", properties, "required", required));
    }

    static Map<String, Object> prop(String type, String description) {
        return Map.of("type", type, "description", description);
    }
}
package com.kitepay.backend.controller;

import com.kitepay.backend.ai.AgentResult;
import com.kitepay.backend.ai.OrchestratorService;
import com.kitepay.backend.model.User;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/ai")
@RequiredArgsConstructor
public class AiController {

    private final OrchestratorService orchestrator;

    public record ChatRequest(@NotBlank @Size(max = 500) String message) {}

    @PostMapping("/chat")
    public AgentResult chat(@AuthenticationPrincipal User user, @Valid @RequestBody ChatRequest request) {
        return orchestrator.chat(user, request.message());
    }
}
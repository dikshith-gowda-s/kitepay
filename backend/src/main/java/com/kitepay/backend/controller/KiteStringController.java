package com.kitepay.backend.controller;

import com.kitepay.backend.model.User;
import com.kitepay.backend.service.KiteStringService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/strings")
@RequiredArgsConstructor
public class KiteStringController {

    private final KiteStringService service;

    @GetMapping
    public List<KiteStringService.StringResponse> list(@AuthenticationPrincipal User user) {
        return service.list(user);
    }

    /** Plain English → rule card (nothing is saved yet) */
    @PostMapping("/parse")
    public KiteStringService.Draft parse(@AuthenticationPrincipal User user,
                                         @Valid @RequestBody KiteStringService.ParseRequest req) {
        return service.parse(user, req.text());
    }

    /** Activate a rule (PIN / fingerprint required) */
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public KiteStringService.StringResponse create(@AuthenticationPrincipal User user,
                                                   @Valid @RequestBody KiteStringService.Draft draft) {
        return service.create(user, draft);
    }

    @PostMapping("/{id}/pause")
    public KiteStringService.StringResponse pause(@AuthenticationPrincipal User user, @PathVariable Long id) {
        return service.setActive(user, id, false);
    }

    @PostMapping("/{id}/resume")
    public KiteStringService.StringResponse resume(@AuthenticationPrincipal User user, @PathVariable Long id) {
        return service.setActive(user, id, true);
    }

    @PostMapping("/{id}/run")
    public KiteStringService.StringResponse run(@AuthenticationPrincipal User user, @PathVariable Long id) {
        return service.runNow(user, id);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal User user, @PathVariable Long id) {
        service.delete(user, id);
    }
}
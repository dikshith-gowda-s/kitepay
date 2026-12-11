package com.kitepay.backend.controller;

import com.kitepay.backend.model.User;
import com.kitepay.backend.service.AutoPayService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/autopay")
@RequiredArgsConstructor
public class AutoPayController {

    private final AutoPayService autoPayService;

    @GetMapping
    public List<AutoPayService.AutoPayResponse> list(@AuthenticationPrincipal User user) {
        return autoPayService.list(user);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public AutoPayService.AutoPayResponse create(@AuthenticationPrincipal User user,
                                                 @Valid @RequestBody AutoPayService.CreateRequest req) {
        return autoPayService.create(user, req);
    }

    @PostMapping("/{id}/pause")
    public AutoPayService.AutoPayResponse pause(@AuthenticationPrincipal User user, @PathVariable Long id) {
        return autoPayService.setActive(user, id, false);
    }

    @PostMapping("/{id}/resume")
    public AutoPayService.AutoPayResponse resume(@AuthenticationPrincipal User user, @PathVariable Long id) {
        return autoPayService.setActive(user, id, true);
    }

    @PostMapping("/{id}/run")
    public AutoPayService.AutoPayResponse runNow(@AuthenticationPrincipal User user, @PathVariable Long id) {
        return autoPayService.runNow(user, id);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal User user, @PathVariable Long id) {
        autoPayService.delete(user, id);
    }
}
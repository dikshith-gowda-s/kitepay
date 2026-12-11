package com.kitepay.backend.controller;

import com.kitepay.backend.model.User;
import com.kitepay.backend.service.PinService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/pin")
@RequiredArgsConstructor
public class PinController {

    private final PinService pinService;

    @GetMapping("/status")
    public PinService.StatusResponse status(@AuthenticationPrincipal User user) {
        return pinService.status(user);
    }

    @PostMapping
    public PinService.StatusResponse setPin(@AuthenticationPrincipal User user,
                                            @Valid @RequestBody PinService.SetPinRequest req) {
        return pinService.setPin(user, req);
    }
}
package com.kitepay.backend.controller;

import com.kitepay.backend.model.User;
import com.kitepay.backend.service.BankService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class BankController {

    private final BankService bankService;

    @GetMapping("/banks")
    public List<BankService.BankResponse> list(@AuthenticationPrincipal User user) {
        return bankService.list(user);
    }

    @PostMapping("/banks")
    @ResponseStatus(HttpStatus.CREATED)
    public BankService.BankResponse link(@AuthenticationPrincipal User user,
                                         @Valid @RequestBody BankService.LinkRequest req) {
        return bankService.link(user, req);
    }

    @DeleteMapping("/banks/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remove(@AuthenticationPrincipal User user, @PathVariable Long id) {
        bankService.remove(user, id);
    }

    @PostMapping("/wallet/topup")
    public BankService.TopupResponse topup(@AuthenticationPrincipal User user,
                                           @Valid @RequestBody BankService.TopupRequest req) {
        return bankService.topup(user, req);
    }
}
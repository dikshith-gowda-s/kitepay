package com.kitepay.backend.controller;

import com.kitepay.backend.dto.SendMoneyRequest;
import com.kitepay.backend.dto.TransactionResponse;
import com.kitepay.backend.model.User;
import com.kitepay.backend.service.PaymentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class PaymentController {

    private final PaymentService paymentService;

    @PostMapping("/payments/send")
    @ResponseStatus(HttpStatus.CREATED)
    public TransactionResponse send(@AuthenticationPrincipal User user,
                                    @Valid @RequestBody SendMoneyRequest request,
                                    @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey) {
        return paymentService.sendMoney(user, request, idempotencyKey);
    }

    @GetMapping("/transactions")
    public List<TransactionResponse> history(@AuthenticationPrincipal User user) {
        return paymentService.history(user);
    }
}
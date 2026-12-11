package com.kitepay.backend.controller;

import com.kitepay.backend.model.User;
import com.kitepay.backend.service.ReceiptService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/receipts")
@RequiredArgsConstructor
public class ReceiptController {

    private final ReceiptService receiptService;

    @GetMapping("/{ref}")
    public ReceiptService.ReceiptResponse receipt(@AuthenticationPrincipal User user, @PathVariable String ref) {
        return receiptService.receipt(user, ref);
    }

    @PostMapping("/verify")
    public ReceiptService.VerifyResponse verify(@AuthenticationPrincipal User user,
                                                @Valid @RequestBody ReceiptService.VerifyRequest req) {
        return receiptService.verify(user, req.payload());
    }
}
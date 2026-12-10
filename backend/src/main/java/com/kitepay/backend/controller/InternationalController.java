package com.kitepay.backend.controller;

import com.kitepay.backend.dto.InternationalSendRequest;
import com.kitepay.backend.dto.InternationalTransferResponse;
import com.kitepay.backend.dto.QuoteResponse;
import com.kitepay.backend.exception.ApiException;
import com.kitepay.backend.model.InternationalTransfer;
import com.kitepay.backend.model.User;
import com.kitepay.backend.service.FxRateService;
import com.kitepay.backend.service.InternationalService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.Set;

@RestController
@RequestMapping("/api/international")
@RequiredArgsConstructor
public class InternationalController {

    private final InternationalService internationalService;

    @GetMapping("/currencies")
    public Set<String> currencies() {
        return FxRateService.SUPPORTED;
    }

    @GetMapping("/quote")
    public QuoteResponse quote(@RequestParam String currency,
                               @RequestParam BigDecimal amount,
                               @RequestParam(defaultValue = "EXPRESS") InternationalTransfer.Speed speed) {
        if (amount.compareTo(new BigDecimal("500")) < 0 || amount.compareTo(new BigDecimal("500000")) > 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Amount must be between ₹500 and ₹5,00,000");
        }
        return internationalService.quote(currency, amount, speed);
    }

    @PostMapping("/send")
    @ResponseStatus(HttpStatus.CREATED)
    public InternationalTransferResponse send(@AuthenticationPrincipal User user,
                                              @Valid @RequestBody InternationalSendRequest request,
                                              @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey) {
        return internationalService.send(user, request, idempotencyKey);
    }

    @GetMapping("/transfers")
    public List<InternationalTransferResponse> myTransfers(@AuthenticationPrincipal User user) {
        return internationalService.myTransfers(user);
    }

    @GetMapping("/transfers/{referenceId}")
    public InternationalTransferResponse track(@AuthenticationPrincipal User user,
                                               @PathVariable String referenceId) {
        return internationalService.track(user, referenceId);
    }
}
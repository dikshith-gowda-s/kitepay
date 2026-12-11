package com.kitepay.backend.controller;

import com.kitepay.backend.service.SplitService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/split")
@RequiredArgsConstructor
public class SplitController {

    private final SplitService splitService;

    @PostMapping("/scan")
    public SplitService.Bill scan(@Valid @RequestBody SplitService.ScanRequest req) {
        return splitService.scan(req.image());
    }
}
package com.kitepay.backend.controller;

import com.kitepay.backend.service.NewsService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/news")
@RequiredArgsConstructor
public class NewsController {

    private final NewsService newsService;

    @GetMapping
    public NewsService.Digest today(@RequestParam(defaultValue = "false") boolean refresh) {
        return newsService.today(refresh);
    }
}
package com.kitepay.backend.service;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.kitepay.backend.exception.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class FxRateService {

    public static final Set<String> SUPPORTED = Set.of("USD", "GBP", "EUR", "CAD", "AUD", "SGD");
    private static final Duration CACHE_TTL = Duration.ofMinutes(10);

    private final RestClient restClient;
    private final Map<String, CachedRate> cache = new ConcurrentHashMap<>();

    private record CachedRate(BigDecimal rate, Instant fetchedAt) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record FrankfurterResponse(BigDecimal amount, String base, String date, Map<String, BigDecimal> rates) {}

       public FxRateService() {
        this.restClient = RestClient.create("https://api.frankfurter.dev");
    }

    /** Mid-market rate: 1 INR = ? toCurrency */
    public BigDecimal getInrRate(String toCurrency) {
        String cur = toCurrency.toUpperCase();
        if (!SUPPORTED.contains(cur)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Currency not supported: " + cur);
        }

        CachedRate cached = cache.get(cur);
        if (cached != null && cached.fetchedAt().isAfter(Instant.now().minus(CACHE_TTL))) {
            return cached.rate();                       // fresh enough, no API call
        }

        try {
            FrankfurterResponse res = restClient.get()
                    .uri("/v1/latest?base=INR&symbols={cur}", cur)
                    .retrieve()
                    .body(FrankfurterResponse.class);
            BigDecimal rate = res.rates().get(cur);
            cache.put(cur, new CachedRate(rate, Instant.now()));
            return rate;
        } catch (Exception e) {
            if (cached != null) return cached.rate();   // API down? use the last known rate
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "Exchange rates unavailable, try again shortly");
        }
    }
}
package com.kitepay.backend.config;

import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
@RequiredArgsConstructor
public class PinWebConfig implements WebMvcConfigurer {

    private final PinInterceptor pinInterceptor;

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
             registry.addInterceptor(pinInterceptor).addPathPatterns(
                "/api/payments/send",      // Pay anyone, QR, KiteAI
                "/api/international/send", // Send abroad
                "/api/autopay",            // creating an AutoPay mandate
                "/api/autopay/*/run",      // "Pay now"
                "/api/passkeys/register",  // adding a fingerprint needs your PIN
                "/api/strings",            // activating a Kite String
                "/api/strings/*/run");     // running a Kite String now
    }
}
package com.kitepay.backend.config;

import com.kitepay.backend.model.User;
import com.kitepay.backend.service.PasskeyService;
import com.kitepay.backend.service.PinService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

/** 🔐 No money moves without approval: a fingerprint (passkey) or the PIN */
@Component
@RequiredArgsConstructor
public class PinInterceptor implements HandlerInterceptor {

    public static final String PIN_HEADER = "X-KitePay-Pin";
    public static final String PASSKEY_HEADER = "X-KitePay-Passkey";

    private final PinService pinService;
    private final PasskeyService passkeyService;

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        if (!"POST".equalsIgnoreCase(request.getMethod())) return true;
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof User user)) return true;

        String passkey = request.getHeader(PASSKEY_HEADER);
        boolean addingPasskey = request.getRequestURI().endsWith("/api/passkeys/register");
        if (passkey != null && !passkey.isBlank() && !addingPasskey) {
            passkeyService.verifyPayment(user, passkey); // 👆 Touch ID
        } else {
            pinService.verify(user, request.getHeader(PIN_HEADER)); // 🔢 PIN
        }
        return true;
    }
}
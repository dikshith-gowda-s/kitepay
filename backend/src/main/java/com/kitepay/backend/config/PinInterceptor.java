package com.kitepay.backend.config;

import com.kitepay.backend.model.User;
import com.kitepay.backend.service.PinService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

/** 🔐 No money moves without the right PIN: checked before the controller even runs */
@Component
@RequiredArgsConstructor
public class PinInterceptor implements HandlerInterceptor {

    public static final String PIN_HEADER = "X-KitePay-Pin";

    private final PinService pinService;

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        if (!"POST".equalsIgnoreCase(request.getMethod())) return true;
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof User user)) return true; // security already blocks anonymous users
        pinService.verify(user, request.getHeader(PIN_HEADER));
        return true;
    }
}
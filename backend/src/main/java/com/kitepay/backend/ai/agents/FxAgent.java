package com.kitepay.backend.ai.agents;

import com.kitepay.backend.ai.Agent;
import com.kitepay.backend.ai.AgentResult;
import com.kitepay.backend.dto.QuoteResponse;
import com.kitepay.backend.model.InternationalTransfer.Speed;
import com.kitepay.backend.model.User;
import com.kitepay.backend.service.InternationalService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@Component
@RequiredArgsConstructor
public class FxAgent implements Agent {

    private final InternationalService internationalService;

    @Override
    public String name() {
        return "FX Agent";
    }

    @Override
    public Map<String, Object> functionDeclaration() {
        return Agent.declaration(
                "get_fx_quote",
                "Use when the user asks about exchange rates, how much money someone abroad would receive, "
                        + "or the cost of sending money to the USA, UK, Europe, Canada, Australia or Singapore.",
                Map.of(
                        "currency", Agent.prop("STRING", "3-letter code: USD, GBP, EUR, CAD, AUD or SGD"),
                        "amount_inr", Agent.prop("NUMBER", "Amount in Indian rupees to send; use 10000 if not given")),
                List.of("currency"));
    }

    @Override
    public AgentResult handle(User user, String userMessage, Map<String, Object> args) {
        String currency = String.valueOf(args.getOrDefault("currency", "USD")).toUpperCase();
        BigDecimal amount = new BigDecimal(String.valueOf(args.getOrDefault("amount_inr", "10000")));

        if (amount.compareTo(new BigDecimal("500")) < 0) {
            return new AgentResult(name(), "International transfers start at ₹500.", null);
        }

        QuoteResponse express = internationalService.quote(currency, amount, Speed.EXPRESS);
        QuoteResponse economy = internationalService.quote(currency, amount, Speed.ECONOMY);

        String reply = String.format(
                "For ₹%s to %s at today's live rate (1 INR = %s %s):%n"
                        + "• Express: they get %s %s, fee ₹%s, arrives within minutes.%n"
                        + "• Economy: they get %s %s, no fee, arrives in 1-2 business days.%n"
                        + "Tip: if it isn't urgent, Economy saves you ₹%s.",
                amount.toPlainString(), currency, express.kitepayRate(), currency,
                express.receiveAmount(), currency, express.fee(),
                economy.receiveAmount(), currency,
                express.fee());

        return new AgentResult(name(), reply, Map.of("type", "FX_QUOTE", "currency", currency, "amount", amount));
    }
}
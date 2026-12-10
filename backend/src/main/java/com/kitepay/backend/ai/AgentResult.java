package com.kitepay.backend.ai;

import java.util.Map;

/** agent = who answered, reply = the message, action = optional card for the app (e.g. payment to confirm) */
public record AgentResult(String agent, String reply, Map<String, Object> action) {}
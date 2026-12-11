package com.kitepay.backend.service;

import com.kitepay.backend.ai.GeminiClient;
import com.kitepay.backend.exception.ApiException;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** 🧾 Snap & Split: Gemini Vision reads a bill photo into structured line items */
@Service
@RequiredArgsConstructor
public class SplitService {

    private static final Set<String> IMAGE_TYPES = Set.of("image/jpeg", "image/png", "image/webp");

    private final GeminiClient gemini;

    public record ScanRequest(@NotBlank @Size(max = 8_000_000) String image) {
    }

    public record BillItem(String name, BigDecimal price) {
    }

    public record Bill(String merchant, List<BillItem> items, BigDecimal tax, BigDecimal serviceCharge,
                       BigDecimal discount, BigDecimal total, BigDecimal itemsTotal, boolean totalMatches) {
    }

    public Bill scan(String dataUrl) {
        // "data:image/jpeg;base64,AAAA..."
        int comma = dataUrl.indexOf(',');
        if (!dataUrl.startsWith("data:") || comma < 0 || !dataUrl.substring(0, comma).endsWith(";base64")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Please upload a photo of the bill");
        }
        String mime = dataUrl.substring(5, dataUrl.indexOf(';'));
        if (!IMAGE_TYPES.contains(mime)) throw new ApiException(HttpStatus.BAD_REQUEST, "Use a JPG, PNG or WebP photo");
        String base64 = dataUrl.substring(comma + 1);

        String system = """
                You read restaurant and shop bills from photos.
                Call save_bill with every line item exactly as printed: its name and its LINE TOTAL in rupees
                (price × quantity). Put all taxes (GST, CGST, SGST, VAT) together in tax, any service charge in
                service_charge, any discount as a positive number in discount, and the final amount payable in total.
                Never invent items. If the image is not a bill, do not call the function: reply in one short sentence.
                """;

        Map<String, Object> item = Map.of(
                "type", "OBJECT",
                "properties", Map.of(
                        "name", Map.of("type", "STRING", "description", "Item name as printed"),
                        "price", Map.of("type", "NUMBER", "description", "Line total in rupees")),
                "required", List.of("name", "price"));
        Map<String, Object> decl = Map.of(
                "name", "save_bill",
                "description", "Save the line items read from a bill",
                "parameters", Map.of(
                        "type", "OBJECT",
                        "properties", Map.of(
                                "merchant", Map.of("type", "STRING", "description", "Shop or restaurant name"),
                                "items", Map.of("type", "ARRAY", "items", item),
                                "tax", Map.of("type", "NUMBER", "description", "All taxes added together"),
                                "service_charge", Map.of("type", "NUMBER"),
                                "discount", Map.of("type", "NUMBER", "description", "Positive number"),
                                "total", Map.of("type", "NUMBER", "description", "Final amount payable")),
                        "required", List.of("items", "total")));

        Map<String, Object> message = Map.of("role", "user", "parts", List.of(
                Map.of("inlineData", Map.of("mimeType", mime, "data", base64)),
                Map.of("text", "Read this bill and call save_bill.")));

        GeminiClient.GeminiReply reply = gemini.generate(system, List.of(message), List.of(decl));
        if (!reply.isFunctionCall()) {
            String why = reply.text() == null || reply.text().isBlank() ? "I couldn't read a bill in that photo." : reply.text();
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, why);
        }
        return toBill(reply.functionArgs());
    }

    @SuppressWarnings("unchecked")
    private Bill toBill(Map<String, Object> a) {
        List<BillItem> items = new ArrayList<>();
        if (a.get("items") instanceof List<?> raw) {
            for (Object o : raw) {
                if (!(o instanceof Map<?, ?> m) || items.size() >= 60) continue;
                String name = String.valueOf(((Map<String, Object>) m).getOrDefault("name", "Item")).trim();
                BigDecimal price = money(((Map<String, Object>) m).get("price"));
                if (price == null || price.signum() < 0) continue;
                items.add(new BillItem(name.length() > 60 ? name.substring(0, 60) : name, price));
            }
        }
        if (items.isEmpty()) throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "I couldn't find any items on this bill.");

        BigDecimal tax = orZero(money(a.get("tax")));
        BigDecimal service = orZero(money(a.get("service_charge")));
        BigDecimal discount = orZero(money(a.get("discount"))).abs();
        BigDecimal itemsTotal = items.stream().map(BillItem::price).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal computed = itemsTotal.add(tax).add(service).subtract(discount);
        BigDecimal total = money(a.get("total"));
        boolean matches = total == null || computed.subtract(total).abs().compareTo(BigDecimal.ONE) <= 0;

        Object merchant = a.get("merchant");
        return new Bill(merchant == null ? "Bill" : String.valueOf(merchant).trim(), items, tax, service, discount,
                total == null ? computed : total, itemsTotal, matches);
    }

    private static BigDecimal money(Object o) {
        if (o == null) return null;
        try {
            return new BigDecimal(String.valueOf(o).replace(",", "").replace("₹", "").trim()).setScale(2, RoundingMode.HALF_UP);
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private static BigDecimal orZero(BigDecimal v) {
        return v == null ? BigDecimal.ZERO : v;
    }
}
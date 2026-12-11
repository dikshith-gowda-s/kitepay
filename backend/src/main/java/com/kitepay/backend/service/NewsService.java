package com.kitepay.backend.service;

import com.kitepay.backend.ai.GeminiClient;
import com.kitepay.backend.exception.ApiException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.w3c.dom.Document;
import org.w3c.dom.Element;
import org.w3c.dom.Node;
import org.w3c.dom.NodeList;
import org.xml.sax.InputSource;

import javax.xml.parsers.DocumentBuilderFactory;
import java.io.StringReader;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.*;

/**
 * 📰 Kite News, a daily money briefing.
 * Tier 1: Gemini + Google Search grounding. Tier 2: real RSS headlines + Gemini summaries.
 * Tier 3: plain headlines. Cached for the day.
 */
@Slf4j
@Service
public class NewsService {

    private static final ZoneId INDIA = ZoneId.of("Asia/Kolkata");
    private static final Set<String> CATEGORIES = Set.of("UPI", "RBI", "Markets", "Fintech", "Rupee", "Safety");
    private static final String GOOGLE_NEWS = "https://news.google.com/rss/search?q="
            + URLEncoder.encode("UPI OR RBI OR NPCI OR fintech OR rupee OR \"digital payments\" when:2d", StandardCharsets.UTF_8)
            + "&hl=en-IN&gl=IN&ceid=IN:en";
    private static final String RBI_FEED = "https://www.rbi.org.in/pressreleases_rss.xml";

    private final GeminiClient gemini;
    private final RestClient http;

    @Value("${kitepay.ai.gemini.news-models:gemini-flash-latest,gemini-3.5-flash-lite}")
    private String newsModels;

    private volatile Digest cached;
    private volatile Instant lastGenerated = Instant.EPOCH;

    public NewsService(GeminiClient gemini) {
        this.gemini = gemini;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(10));
        factory.setReadTimeout(Duration.ofSeconds(15));
        this.http = RestClient.builder().requestFactory(factory).build();
    }

    public record Source(String title, String url) {
    }

    public record Story(String category, String headline, String summary, String whyItMatters, List<Source> sources) {
    }

    public record Digest(LocalDate date, Instant generatedAt, List<Story> stories, List<Source> sources, String method) {
    }

    private record Headline(String title, String link, String publisher, String snippet) {
    }

    public synchronized Digest today(boolean refresh) {
        LocalDate today = LocalDate.now(INDIA);
        boolean fresh = cached != null && cached.date().equals(today);
        boolean refreshAllowed = refresh && Duration.between(lastGenerated, Instant.now()).toMinutes() >= 30;
        if (fresh && !refreshAllowed) return cached;

        Digest digest = null;
        // Tier 1: Google Search grounding
        for (String model : newsModels.split(",")) {
            try {
                digest = grounded(model.trim(), today);
                log.info("Kite News: generated with Google Search ({})", model.trim());
                break;
            } catch (Exception e) {
                log.warn("Kite News: search with {} failed ({})", model.trim(), e.getMessage());
            }
        }
        // Tier 2 and 3: RSS headlines (+ Gemini summaries when available)
        if (digest == null) {
            try {
                digest = fromFeeds(today);
                log.info("Kite News: generated from news feeds ({})", digest.method());
            } catch (Exception e) {
                log.warn("Kite News: feeds failed ({})", e.getMessage());
            }
        }
        if (digest != null) {
            cached = digest;
            lastGenerated = Instant.now();
            return digest;
        }
        if (cached != null) return cached;
        throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "Kite News couldn't load right now. Try again in a minute.");
    }

    // ---------- Tier 1: Google Search grounding ----------

    private Digest grounded(String model, LocalDate today) {
        String date = today.format(DateTimeFormatter.ofPattern("EEEE d MMMM yyyy", Locale.ENGLISH));
        String system = """
                You are the editor of Kite News, a daily money briefing inside KitePay, an Indian payments app.
                Use Google Search to find 5 real, important news stories from the last 2 days about: UPI and digital
                payments in India, RBI and NPCI rules, the rupee and markets, fintech, and money safety or scams.
                Write every story in your own words. Never copy sentences from articles.
                Output EXACTLY 5 lines and nothing else, each in this format:
                STORY|<category: UPI, RBI, Markets, Fintech, Rupee or Safety>|<headline, max 12 words>|<summary: 2 short sentences>|<why it matters for an ordinary person's money: 1 sentence>
                Never use the | character inside a field.
                """;
        GeminiClient.GroundedReply reply = gemini.askWithSearch(model, system, "Today is " + date + ". Write today's Kite News.");

        List<Story> stories = new ArrayList<>();
        for (String raw : reply.text().split("\n")) {
            int start = raw.indexOf("STORY|");
            if (start < 0) continue;
            String line = raw.substring(start);
            String[] f = line.split("\\|");
            if (f.length < 5) continue;
            stories.add(new Story(category(f[1]), f[2].trim(), f[3].trim(), f[4].trim(), groundedSources(line, reply)));
            if (stories.size() == 5) break;
        }
        if (stories.isEmpty()) throw new IllegalStateException("no stories in the reply");
        List<Source> all = reply.sources().stream().filter(s -> s.url() != null)
                .map(s -> new Source(s.title(), s.url())).distinct().limit(8).toList();
        return new Digest(today, Instant.now(), stories, all, "Google Search");
    }

    private static List<Source> groundedSources(String line, GeminiClient.GroundedReply reply) {
        Set<Integer> idx = new LinkedHashSet<>();
        for (GeminiClient.Support s : reply.supports()) {
            String segment = s.text().trim();
            if (segment.length() > 10 && line.contains(segment)) idx.addAll(s.chunks());
        }
        List<Source> out = new ArrayList<>();
        for (Integer i : idx) {
            if (i < 0 || i >= reply.sources().size()) continue;
            GeminiClient.WebSource w = reply.sources().get(i);
            Source src = new Source(w.title(), w.url());
            if (w.url() != null && !out.contains(src)) out.add(src);
            if (out.size() == 3) break;
        }
        return out;
    }

    // ---------- Tier 2 + 3: real headlines from RSS feeds ----------

    private Digest fromFeeds(LocalDate today) {
        List<Headline> headlines = new ArrayList<>();
        headlines.addAll(readFeed(GOOGLE_NEWS, 15));
        headlines.addAll(readFeed(RBI_FEED, 5));
        if (headlines.isEmpty()) throw new IllegalStateException("no headlines from feeds");

        StringBuilder list = new StringBuilder();
        for (int i = 0; i < headlines.size(); i++) {
            Headline h = headlines.get(i);
            list.append(i).append(". ").append(h.title());
            if (!h.snippet().isBlank()) list.append(" (").append(h.snippet()).append(")");
            list.append("\n");
        }

        String system = """
                You are the editor of Kite News, a daily money briefing in KitePay, an Indian payments app.
                From the numbered real headlines below, pick the 5 most useful for ordinary people's money
                (UPI, payments, RBI/NPCI rules, rupee, markets, fintech, scams). Use ONLY the information in each
                headline. Do not add facts, numbers or names that are not in it. Write in your own words.
                Output EXACTLY 5 lines and nothing else, each in this format:
                STORY|<number of the headline>|<category: UPI, RBI, Markets, Fintech, Rupee or Safety>|<clear headline, max 12 words>|<summary: 1-2 short sentences>|<why it matters for an ordinary person's money: 1 sentence>
                Never use the | character inside a field.
                """;
        List<Story> stories = new ArrayList<>();
        String method = "news feeds + KiteAI";
        try {
            String reply = gemini.ask(system, list.toString());
            Set<Integer> used = new HashSet<>();
            for (String raw : reply.split("\n")) {
                int start = raw.indexOf("STORY|");
                if (start < 0) continue;
                String[] f = raw.substring(start).split("\\|");
                if (f.length < 6) continue;
                int n;
                try {
                    n = Integer.parseInt(f[1].trim());
                } catch (NumberFormatException e) {
                    continue;
                }
                if (n < 0 || n >= headlines.size() || !used.add(n)) continue;
                Headline h = headlines.get(n);
                stories.add(new Story(category(f[2]), f[3].trim(), f[4].trim(), f[5].trim(),
                        List.of(new Source(h.publisher(), h.link()))));
                if (stories.size() == 5) break;
            }
        } catch (Exception e) {
            log.warn("Kite News: AI summaries unavailable ({}), showing plain headlines", e.getMessage());
        }

        // Tier 3: plain headlines, if the AI couldn't help
        if (stories.isEmpty()) {
            method = "news feeds";
            for (Headline h : headlines.subList(0, Math.min(5, headlines.size()))) {
                stories.add(new Story("Fintech", h.title(), "Tap the source to read the full story.", null,
                        List.of(new Source(h.publisher(), h.link()))));
            }
        }
        List<Source> all = stories.stream().flatMap(s -> s.sources().stream()).distinct().toList();
        return new Digest(today, Instant.now(), stories, all, method);
    }

    /** Parse an RSS feed safely (no DTDs or external entities, which blocks XXE attacks) */
    private List<Headline> readFeed(String url, int max) {
        try {
            String xml = http.get().uri(java.net.URI.create(url))
                    .header("User-Agent", "KitePay/1.0 (demo app)")
                    .retrieve().body(String.class);
            if (xml == null) return List.of();

            DocumentBuilderFactory factory = DocumentBuilderFactory.newInstance();
            factory.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
            factory.setXIncludeAware(false);
            factory.setExpandEntityReferences(false);
            Document doc = factory.newDocumentBuilder().parse(new InputSource(new StringReader(xml)));

            String feedPublisher = url.contains("rbi.org.in") ? "Reserve Bank of India" : "Google News";
            NodeList items = doc.getElementsByTagName("item");
            List<Headline> out = new ArrayList<>();
            for (int i = 0; i < items.getLength() && out.size() < max; i++) {
                Element item = (Element) items.item(i);
                String title = text(item, "title");
                String link = text(item, "link");
                if (title.isBlank() || link.isBlank()) continue;
                String publisher = text(item, "source");
                // Google News titles end with " - Publisher"
                int dash = title.lastIndexOf(" - ");
                if (publisher.isBlank() && dash > 0) publisher = title.substring(dash + 3);
                if (dash > 0 && url.contains("news.google")) title = title.substring(0, dash);
                String snippet = text(item, "description").replaceAll("<[^>]+>", " ").replaceAll("\\s+", " ").trim();
                if (snippet.length() > 160 || snippet.startsWith(title)) snippet = "";
                out.add(new Headline(title.trim(), link.trim(), publisher.isBlank() ? feedPublisher : publisher.trim(), snippet));
            }
            return out;
        } catch (Exception e) {
            log.warn("Kite News: couldn't read {} ({})", url, e.getMessage());
            return List.of();
        }
    }

    private static String text(Element parent, String tag) {
        NodeList list = parent.getElementsByTagName(tag);
        if (list.getLength() == 0) return "";
        Node node = list.item(0);
        return node.getTextContent() == null ? "" : node.getTextContent();
    }

    private static String category(String raw) {
        String c = raw == null ? "" : raw.trim();
        return CATEGORIES.contains(c) ? c : "Fintech";
    }
}
package com.kitepay.backend.ai;

import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.function.IntToDoubleFunction;
import java.util.stream.IntStream;

@Slf4j
@Component
@RequiredArgsConstructor
public class KnowledgeBase {

    public record Chunk(String title, String text) {}

    private final GeminiClient gemini;

    private List<Chunk> chunks = List.of();
    private List<float[]> vectors;
    private boolean embeddingsFailed = false;

    @PostConstruct
    void load() throws IOException {
        String markdown = new ClassPathResource("kb/kitepay-help.md").getContentAsString(StandardCharsets.UTF_8);
        List<Chunk> list = new ArrayList<>();
        for (String section : markdown.split("\n## ")) {
            String s = section.strip();
            if (s.isEmpty() || s.startsWith("# ")) continue;
            int newline = s.indexOf('\n');
            if (newline < 0) continue;
            list.add(new Chunk(s.substring(0, newline).strip(), s.substring(newline + 1).strip()));
        }
        chunks = list;
        log.info("KnowledgeBase: loaded {} help articles", chunks.size());
    }

    public List<Chunk> search(String question, int k) {
        ensureVectors();
        if (vectors != null) {
            try {
                float[] q = gemini.embed(question);
                return topK(i -> cosine(q, vectors.get(i)), k);
            } catch (Exception e) {
                log.warn("KnowledgeBase: embedding the question failed ({}), using keyword search", e.getMessage());
            }
        }
        Set<String> words = tokenize(question);
        return topK(i -> keywordScore(words, chunks.get(i)), k);
    }

    private synchronized void ensureVectors() {
        if (vectors != null || embeddingsFailed) return;
        try {
            List<float[]> v = new ArrayList<>();
            for (Chunk c : chunks) {
                v.add(gemini.embed(c.title() + "\n" + c.text()));
            }
            vectors = v;
            log.info("KnowledgeBase: embedded {} articles ({} numbers each)", v.size(), v.get(0).length);
        } catch (Exception e) {
            embeddingsFailed = true;
            log.warn("KnowledgeBase: embeddings unavailable ({}), using keyword search", e.getMessage());
        }
    }

    private List<Chunk> topK(IntToDoubleFunction score, int k) {
        return IntStream.range(0, chunks.size()).boxed()
                .sorted(Comparator.comparingDouble((Integer i) -> score.applyAsDouble(i)).reversed())
                .limit(k)
                .map(chunks::get)
                .toList();
    }

    private static double cosine(float[] a, float[] b) {
        double dot = 0, na = 0, nb = 0;
        for (int i = 0; i < a.length; i++) {
            dot += a[i] * b[i];
            na += a[i] * a[i];
            nb += b[i] * b[i];
        }
        return dot / (Math.sqrt(na) * Math.sqrt(nb) + 1e-9);
    }

    private static Set<String> tokenize(String text) {
        Set<String> words = new HashSet<>();
        for (String w : text.toLowerCase().split("[^a-z0-9]+")) {
            if (w.length() > 2) words.add(w);
        }
        return words;
    }

    private static double keywordScore(Set<String> words, Chunk c) {
        String haystack = (c.title() + " " + c.text()).toLowerCase();
        return words.stream().filter(haystack::contains).count();
    }
}
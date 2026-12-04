package at.htl.rezeptverwaltung.service;

import org.springframework.stereotype.Component;

import java.util.ArrayDeque;
import java.util.concurrent.ConcurrentHashMap;

/** Zählt Fehlversuche je Schlüssel in einem gleitenden 15-Minuten-Fenster (nur im Speicher). */
@Component
public class AttemptLimiter {
    private static final long WINDOW_MS = 15 * 60 * 1000L;
    private final ConcurrentHashMap<String, ArrayDeque<Long>> fails = new ConcurrentHashMap<>();

    public boolean blocked(String key, int max) {
        var q = fails.computeIfAbsent(key, k -> new ArrayDeque<>());
        synchronized (q) {
            long now = System.currentTimeMillis();
            while (!q.isEmpty() && now - q.peekFirst() > WINDOW_MS) q.pollFirst();
            return q.size() >= max;
        }
    }

    public void fail(String key) {
        var q = fails.computeIfAbsent(key, k -> new ArrayDeque<>());
        synchronized (q) { q.addLast(System.currentTimeMillis()); }
    }

    public void reset(String key) { fails.remove(key); }
}

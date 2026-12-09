package com.studytalk.admin;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

@Component
public class AdminAuthRateLimiter {
    private static final long WINDOW_MILLIS = 60_000;
    private static final int MAX_BUCKETS = 10_000;
    private static final int BOOTSTRAP_LIMIT = 5;
    private static final int LOGIN_IP_LIMIT = 20;
    private static final int LOGIN_ACCOUNT_LIMIT = 10;

    private final Map<String, Bucket> buckets = new LinkedHashMap<>(16, 0.75f, true);

    public synchronized void checkBootstrap(String remoteAddress) {
        enforce("bootstrap:" + clientKey(remoteAddress), BOOTSTRAP_LIMIT);
    }

    public synchronized void checkLogin(String remoteAddress, String email) {
        String ipKey = "login-ip:" + clientKey(remoteAddress);
        String accountKey = "login-account:" + emailHash(email);
        if (isLimited(ipKey, LOGIN_IP_LIMIT) || isLimited(accountKey, LOGIN_ACCOUNT_LIMIT)) {
            throw rateLimitExceeded();
        }
        record(ipKey);
        record(accountKey);
    }

    private void enforce(String key, int limit) {
        if (isLimited(key, limit)) {
            throw rateLimitExceeded();
        }
        record(key);
    }

    private boolean isLimited(String key, int limit) {
        long now = System.currentTimeMillis();
        Bucket bucket = buckets.get(key);
        if (bucket == null || now - bucket.windowStartedAt >= WINDOW_MILLIS) {
            buckets.put(key, new Bucket(now, 0));
            trimExpired(now);
            return false;
        }
        return bucket.requestCount >= limit;
    }

    private void record(String key) {
        Bucket bucket = buckets.get(key);
        if (bucket == null) {
            bucket = new Bucket(System.currentTimeMillis(), 0);
            buckets.put(key, bucket);
        }
        bucket.requestCount++;
        trimToCapacity();
    }

    private void trimExpired(long now) {
        Iterator<Map.Entry<String, Bucket>> iterator = buckets.entrySet().iterator();
        while (iterator.hasNext()) {
            if (now - iterator.next().getValue().windowStartedAt >= WINDOW_MILLIS) {
                iterator.remove();
            }
        }
    }

    private void trimToCapacity() {
        while (buckets.size() > MAX_BUCKETS) {
            buckets.remove(buckets.keySet().iterator().next());
        }
    }

    private String emailHash(String email) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256")
                    .digest(email.trim().toLowerCase(Locale.ROOT).getBytes(StandardCharsets.UTF_8));
            return java.util.HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 is unavailable.", exception);
        }
    }

    private String clientKey(String remoteAddress) {
        return remoteAddress == null || remoteAddress.isBlank() ? "unknown" : remoteAddress;
    }

    private ResponseStatusException rateLimitExceeded() {
        return new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Too many admin authentication attempts.");
    }

    private static final class Bucket {
        private final long windowStartedAt;
        private int requestCount;

        private Bucket(long windowStartedAt, int requestCount) {
            this.windowStartedAt = windowStartedAt;
            this.requestCount = requestCount;
        }
    }
}

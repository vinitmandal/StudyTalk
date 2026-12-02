package com.studytalk.call;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class CallIceServerService {
    private static final String STUN_URL = "stun:stun.l.google.com:19302";
    private final List<String> turnUrls;
    private final String turnSharedSecret;
    private final long credentialTtlSeconds;

    public CallIceServerService(
            @Value("${studytalk.turn.urls:}") String configuredTurnUrls,
            @Value("${studytalk.turn.shared-secret:}") String turnSharedSecret,
            @Value("${studytalk.turn.credential-ttl-seconds:3600}") long credentialTtlSeconds) {
        this.turnUrls = configuredTurnUrls.isBlank() ? List.of()
                : List.of(configuredTurnUrls.split(",")).stream().map(String::trim).filter(url -> !url.isEmpty()).toList();
        if (this.turnUrls.size() > 8 || this.turnUrls.stream().anyMatch(url ->
                !(url.startsWith("turn:") || url.startsWith("turns:")) || url.length() > 500)) {
            throw new IllegalArgumentException("TURN_URLS must contain up to 8 valid turn:/turns: URLs.");
        }
        if (credentialTtlSeconds < 300 || credentialTtlSeconds > 86_400) {
            throw new IllegalArgumentException("TURN_CREDENTIAL_TTL_SECONDS must be between 300 and 86400.");
        }
        this.turnSharedSecret = turnSharedSecret;
        this.credentialTtlSeconds = credentialTtlSeconds;
    }

    public IceServerConfiguration forStudent(String username) {
        List<IceServer> servers = new ArrayList<>();
        servers.add(new IceServer(List.of(STUN_URL), null, null));
        if (!turnUrls.isEmpty()) {
            if (turnSharedSecret.isBlank()) {
                throw new IllegalStateException("TURN_URLS is set but TURN_SHARED_SECRET is not configured.");
            }
            String turnUsername = (System.currentTimeMillis() / 1000 + credentialTtlSeconds) + ":" + username;
            servers.add(new IceServer(turnUrls, turnUsername, sign(turnUsername)));
        }
        return new IceServerConfiguration(servers);
    }

    private String sign(String username) {
        try {
            Mac hmac = Mac.getInstance("HmacSHA1");
            hmac.init(new SecretKeySpec(turnSharedSecret.getBytes(StandardCharsets.UTF_8), "HmacSHA1"));
            return Base64.getEncoder().encodeToString(hmac.doFinal(username.getBytes(StandardCharsets.UTF_8)));
        } catch (java.security.GeneralSecurityException exception) {
            throw new IllegalStateException("Could not create temporary TURN credentials.", exception);
        }
    }

    public record IceServer(List<String> urls, String username, String credential) {}
    public record IceServerConfiguration(List<IceServer> iceServers) {}
}

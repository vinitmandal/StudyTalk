package com.studytalk.call;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.nio.charset.StandardCharsets;
import java.util.Base64;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.junit.jupiter.api.Test;

class CallIceServerServiceTest {
    @Test
    void issuesShortLivedCoturnRestCredentialsWithoutReturningTheSharedSecret() throws Exception {
        String sharedSecret = "server-only-turn-shared-secret";
        long before = System.currentTimeMillis() / 1000;
        CallIceServerService service = new CallIceServerService(
                "turn:turn.example.test:3478,turns:turn.example.test:5349", sharedSecret, 3600);

        CallIceServerService.IceServerConfiguration configuration = service.forStudent("ST-STUDENT");

        assertEquals(2, configuration.iceServers().size());
        CallIceServerService.IceServer turn = configuration.iceServers().get(1);
        assertEquals(2, turn.urls().size());
        String[] parts = turn.username().split(":", 2);
        long expiration = Long.parseLong(parts[0]);
        assertEquals("ST-STUDENT", parts[1]);
        assertTrue(expiration >= before + 3599 && expiration <= before + 3601);
        Mac hmac = Mac.getInstance("HmacSHA1");
        hmac.init(new SecretKeySpec(sharedSecret.getBytes(StandardCharsets.UTF_8), "HmacSHA1"));
        String expectedCredential = Base64.getEncoder()
                .encodeToString(hmac.doFinal(turn.username().getBytes(StandardCharsets.UTF_8)));
        assertEquals(expectedCredential, turn.credential());
        assertFalse(turn.credential().contains(sharedSecret));
    }
}

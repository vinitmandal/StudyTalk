package com.studytalk.call;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.studytalk.auth.AuthDtos.AuthResponse;
import com.studytalk.auth.AuthDtos.RegisterRequest;
import com.studytalk.auth.AuthService;
import com.studytalk.call.CallDtos.CallEvent;
import com.studytalk.call.CallDtos.ClientSignal;
import com.studytalk.security.JwtService;
import java.lang.reflect.Type;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeoutException;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.messaging.converter.MappingJackson2MessageConverter;
import org.springframework.messaging.simp.stomp.StompFrameHandler;
import org.springframework.messaging.simp.stomp.StompHeaders;
import org.springframework.messaging.simp.stomp.StompSession;
import org.springframework.messaging.simp.stomp.StompSessionHandlerAdapter;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.web.socket.WebSocketHttpHeaders;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.messaging.WebSocketStompClient;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureMockMvc
@ActiveProfiles("test")
class CallWebSocketIntegrationTest {
    @LocalServerPort
    private int port;

    @Autowired
    private AuthService authService;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private CallMatchmakingService matchmaking;

    private WebSocketStompClient webSocketClient;
    private StompSession firstSession;
    private StompSession secondSession;

    @AfterEach
    void disconnectSessions() {
        if (firstSession != null && firstSession.isConnected()) firstSession.disconnect();
        if (secondSession != null && secondSession.isConnected()) secondSession.disconnect();
        if (webSocketClient != null) webSocketClient.stop();
    }

    @Test
    void centralAdminRoleCannotAuthenticateAsAStudentForCallSignaling() throws Exception {
        AuthResponse student = registerStudent("role-isolation");
        String adminRoleToken = jwtService.issueToken(student.student().username(), "ROLE_CENTRAL_ADMIN");
        webSocketClient = new WebSocketStompClient(new StandardWebSocketClient());
        webSocketClient.setMessageConverter(new MappingJackson2MessageConverter());

        assertThrows(TimeoutException.class, () -> connect(adminRoleToken, 2));
    }

    @Test
    void authenticatedStudentsArePairedAndExchangeOnlyTheirCallSignals() throws Exception {
        AuthResponse firstAccount = registerStudent("first");
        AuthResponse secondAccount = registerStudent("second");
        webSocketClient = new WebSocketStompClient(new StandardWebSocketClient());
        webSocketClient.setMessageConverter(new MappingJackson2MessageConverter());

        firstSession = connect(firstAccount.accessToken());
        secondSession = connect(secondAccount.accessToken());
        CompletableFuture<CallEvent> firstEvents = subscribe(firstSession);
        CompletableFuture<CallEvent> secondEvents = subscribe(secondSession);

        firstSession.send("/app/call.join", Map.of());
        CallEvent waiting = firstEvents.get(5, TimeUnit.SECONDS);
        assertEquals("waiting", waiting.type());

        firstEvents = subscribe(firstSession);
        secondSession.send("/app/call.join", Map.of());
        CallEvent firstMatched = firstEvents.get(5, TimeUnit.SECONDS);
        CallEvent secondMatched = secondEvents.get(5, TimeUnit.SECONDS);
        assertEquals("matched", firstMatched.type());
        assertEquals("matched", secondMatched.type());
        assertNotNull(firstMatched.roomId());
        assertNotNull(firstMatched.callLogId());
        assertEquals(firstMatched.roomId(), secondMatched.roomId());
        assertEquals(firstMatched.callLogId(), secondMatched.callLogId());
        assertTrue(firstMatched.initiator());
        assertFalse(secondMatched.initiator());

        CompletableFuture<CallEvent> forwardedSignal = subscribe(secondSession);
        firstSession.send("/app/call.signal", new ClientSignal(
                firstMatched.roomId(), "offer",
                new ObjectMapper().createObjectNode().put("type", "offer").put("sdp", "test-description")));
        CallEvent offer = forwardedSignal.get(5, TimeUnit.SECONDS);
        assertEquals("offer", offer.type());
        assertEquals(firstMatched.roomId(), offer.roomId());
        assertEquals("test-description", offer.data().get("sdp").asText());

        CompletableFuture<CallEvent> peerLeft = subscribe(secondSession);
        firstSession.send("/app/call.leave", Map.of());
        assertEquals("peer_left", peerLeft.get(5, TimeUnit.SECONDS).type());

        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                        .get("/api/calls/logs").header("Authorization", "Bearer " + firstAccount.accessToken()))
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.status().isOk())
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$[0].id")
                        .value(firstMatched.callLogId()))
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$[0].username")
                        .value(secondAccount.student().username()))
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$[0].durationSeconds")
                        .isNumber())
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$[0].friend")
                        .value(false));

        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                        .post("/api/calls/logs/" + firstMatched.callLogId() + "/friend")
                        .header("Authorization", "Bearer " + firstAccount.accessToken()))
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.status().isNoContent());
        MvcResult friendRequest = mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                        .get("/api/friends").header("Authorization", "Bearer " + secondAccount.accessToken()))
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.status().isOk())
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.incomingRequests[0].username")
                        .value(firstAccount.student().username()))
                .andReturn();
        long friendRequestId = ((Number) com.jayway.jsonpath.JsonPath.read(
                friendRequest.getResponse().getContentAsString(), "$.incomingRequests[0].id")).longValue();
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                        .post("/api/friends/requests/" + friendRequestId + "/accept")
                        .header("Authorization", "Bearer " + secondAccount.accessToken()))
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.status().isNoContent());
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                        .get("/api/calls/logs").header("Authorization", "Bearer " + secondAccount.accessToken()))
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.status().isOk())
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$[0].friend")
                        .value(true));

        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                        .post("/api/calls/logs/" + firstMatched.callLogId() + "/block")
                        .header("Authorization", "Bearer " + firstAccount.accessToken()))
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.status().isNoContent());
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                        .get("/api/calls/logs").header("Authorization", "Bearer " + firstAccount.accessToken()))
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.status().isOk())
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$[0].friend")
                        .value(false))
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$[0].blockedByMe")
                        .value(true));

        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                        .post("/api/calls/logs/" + firstMatched.callLogId() + "/block")
                        .header("Authorization", "Bearer " + secondAccount.accessToken()))
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.status().isNoContent());

        String firstUsername = firstAccount.student().username();
        String secondUsername = secondAccount.student().username();
        matchmaking.join(firstUsername, "blocked-first-test-session");
        matchmaking.join(secondUsername, "blocked-second-test-session");
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                        .get("/api/calls/logs").header("Authorization", "Bearer " + firstAccount.accessToken()))
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.status().isOk())
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.length()")
                        .value(1));
        matchmaking.leave(firstUsername, "blocked-first-test-session");
        matchmaking.leave(secondUsername, "blocked-second-test-session");

        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                        .post("/api/calls/logs/" + firstMatched.callLogId() + "/unblock")
                        .header("Authorization", "Bearer " + firstAccount.accessToken()))
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.status().isNoContent());

        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                        .post("/api/calls/logs/" + firstMatched.callLogId() + "/block")
                        .header("Authorization", "Bearer " + authService
                                .register(new RegisterRequest("outsider-" + System.nanoTime() + "@example.test",
                                        "local-integration-password-123", "Unrelated Student"))
                                .accessToken()))
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.status().isNotFound());
    }

    private AuthResponse registerStudent(String label) {
        return authService.register(new RegisterRequest(
                label + "-" + System.nanoTime() + "@example.test",
                "local-integration-password-123",
                "Call Test"));
    }

    private StompSession connect(String token) throws Exception {
        return connect(token, 8);
    }

    private StompSession connect(String token, long timeoutSeconds) throws Exception {
        StompHeaders headers = new StompHeaders();
        headers.add("Authorization", "Bearer " + token);
        CompletableFuture<StompSession> connected = new CompletableFuture<>();
        webSocketClient.connectAsync(
                "ws://localhost:" + port + "/ws",
                new WebSocketHttpHeaders(),
                headers,
                new StompSessionHandlerAdapter() {
                    @Override
                    public void afterConnected(StompSession session, StompHeaders connectedHeaders) {
                        connected.complete(session);
                    }

                    @Override
                    public void handleException(
                            StompSession session, org.springframework.messaging.simp.stomp.StompCommand command,
                            StompHeaders headers, byte[] payload, Throwable exception) {
                        connected.completeExceptionally(exception);
                    }
                });
        return connected.get(timeoutSeconds, TimeUnit.SECONDS);
    }

    private CompletableFuture<CallEvent> subscribe(StompSession session) throws Exception {
        CompletableFuture<CallEvent> nextEvent = new CompletableFuture<>();
        session.subscribe("/user/queue/call", new StompFrameHandler() {
            @Override
            public Type getPayloadType(StompHeaders headers) {
                return CallEvent.class;
            }

            @Override
            public void handleFrame(StompHeaders headers, Object payload) {
                nextEvent.complete((CallEvent) payload);
            }
        });
        Thread.sleep(100);
        return nextEvent;
    }
}

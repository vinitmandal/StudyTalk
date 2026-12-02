package com.studytalk.call;

import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.never;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.studytalk.call.CallDtos.CallEvent;
import com.studytalk.call.CallDtos.ClientSignal;
import java.util.Map;
import java.util.List;
import org.mockito.ArgumentCaptor;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.messaging.simp.SimpMessagingTemplate;

class CallMatchmakingServiceTest {
    private SimpMessagingTemplate messaging;
    private CallMatchmakingService matchmaking;
    private CallBlockRepository blocks;
    private CallLogService callLogService;

    @BeforeEach
    void setUp() {
        messaging = mock(SimpMessagingTemplate.class);
        blocks = mock(CallBlockRepository.class);
        callLogService = mock(CallLogService.class);
        when(callLogService.start("ST-FIRST", "ST-SECOND")).thenReturn(41L);
        when(callLogService.start("ST-SECOND", "ST-FIRST")).thenReturn(42L);
        matchmaking = new CallMatchmakingService(messaging, blocks, callLogService);
    }

    @Test
    void pairsTwoDistinctOptedInStudentsAndRoutesEventsToTheirOwnSessions() {
        matchmaking.join("ST-FIRST", "first-session");
        matchmaking.join("ST-SECOND", "second-session");

        ArgumentCaptor<CallEvent> events = ArgumentCaptor.forClass(CallEvent.class);
        verify(messaging, times(3)).convertAndSendToUser(
                any(String.class), eq("/queue/call"), events.capture(),
                org.mockito.ArgumentMatchers.<Map<String, Object>>any());
        List<CallEvent> matched = events.getAllValues().stream()
                .filter(event -> event.type().equals("matched")).toList();
        assertEquals(2, matched.size());
        assertEquals(matched.get(0).roomId(), matched.get(1).roomId());
        assertTrue(matched.get(0).initiator());
        assertTrue(!matched.get(1).initiator());
        assertEquals("ST-SECOND", matched.get(0).peerUsername());
        assertEquals("ST-FIRST", matched.get(1).peerUsername());
        assertEquals(41L, matched.get(0).callLogId());
        assertEquals(41L, matched.get(1).callLogId());
    }

    @Test
    void refusesToSignalAnActiveCallFromAnotherSession() {
        matchmaking.join("ST-FIRST", "first-session");
        matchmaking.join("ST-SECOND", "second-session");
        matchmaking.forwardSignal("ST-FIRST", "unrelated-session",
                new ClientSignal("not-a-room", "offer", new ObjectMapper().createObjectNode()));

        verify(messaging, times(1)).convertAndSendToUser(
                eq("ST-SECOND"), eq("/queue/call"),
                org.mockito.ArgumentMatchers.any(CallEvent.class),
                org.mockito.ArgumentMatchers.<Map<String, Object>>argThat(
                        headers -> "second-session".equals(headers.get(SimpMessageHeaderAccessor.SESSION_ID_HEADER))));
        verify(messaging).convertAndSendToUser(
                eq("ST-FIRST"), eq("/queue/call"),
                eq(CallEvent.status("error", "You are not a participant in this call.")),
                org.mockito.ArgumentMatchers.<Map<String, Object>>argThat(
                        headers -> "unrelated-session".equals(headers.get(SimpMessageHeaderAccessor.SESSION_ID_HEADER))));
    }

    @Test
    void disconnectingAPartnerNotifiesTheOtherStudentAndRemovesTheMatch() {
        matchmaking.join("ST-FIRST", "first-session");
        matchmaking.join("ST-SECOND", "second-session");
        matchmaking.disconnected("ST-SECOND", "second-session");
        matchmaking.join("ST-FIRST", "first-session");

        verify(messaging).convertAndSendToUser(eq("ST-FIRST"), eq("/queue/call"),
                eq(CallEvent.status("peer_left", "Your study partner left the call.")),
                eq(Map.of(SimpMessageHeaderAccessor.SESSION_ID_HEADER, "first-session")));
        verify(messaging, times(4)).convertAndSendToUser(eq("ST-FIRST"), eq("/queue/call"),
                org.mockito.ArgumentMatchers.any(CallEvent.class),
                org.mockito.ArgumentMatchers.<Map<String, Object>>argThat(
                        headers -> "first-session".equals(headers.get(SimpMessageHeaderAccessor.SESSION_ID_HEADER))));
        verify(callLogService).finish(41L, "ST-SECOND");
    }

    @Test
    void doesNotMatchStudentsWhenEitherOneHasBlockedTheOther() {
        when(blocks.existsByBlockerUsernameAndBlockedUsernameOrBlockerUsernameAndBlockedUsername(
                "ST-SECOND", "ST-FIRST", "ST-FIRST", "ST-SECOND")).thenReturn(true);
        matchmaking.join("ST-FIRST", "first-session");
        matchmaking.join("ST-SECOND", "second-session");

        verify(callLogService, never()).start("ST-FIRST", "ST-SECOND");
        verify(callLogService, never()).start("ST-SECOND", "ST-FIRST");
    }
}

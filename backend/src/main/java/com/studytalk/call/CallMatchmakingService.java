package com.studytalk.call;

import com.fasterxml.jackson.databind.JsonNode;
import com.studytalk.call.CallDtos.CallEvent;
import com.studytalk.call.CallDtos.ClientSignal;
import java.security.Principal;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import java.util.ArrayList;
import java.util.concurrent.ThreadLocalRandom;
import java.util.stream.Collectors;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

@Service
public class CallMatchmakingService {
    private static final String DESTINATION = "/queue/call";
    private static final int MAX_WAITING_STUDENTS = 250;
    private final Object lock = new Object();
    private final LinkedHashMap<String, Participant> waiting = new LinkedHashMap<>();
    private final Map<String, Match> matchesByUsername = new LinkedHashMap<>();
    private final SimpMessagingTemplate messaging;
    private final CallBlockRepository callBlockRepository;
    private final CallLogService callLogService;

    public CallMatchmakingService(
            SimpMessagingTemplate messaging,
            CallBlockRepository callBlockRepository,
            CallLogService callLogService) {
        this.messaging = messaging;
        this.callBlockRepository = callBlockRepository;
        this.callLogService = callLogService;
    }

    public void join(String username, String sessionId) {
        synchronized (lock) {
            Match active = matchesByUsername.get(username);
            if (active != null) {
                Participant current = active.participant(username);
                if (!current.sessionId.equals(sessionId)) {
                    send(username, CallEvent.status("error", "This account is already in a call."), sessionId);
                } else {
                    send(username, CallEvent.matched(
                            active.roomId, active.callLogId, active.initiator(username), active.partner(username).username),
                            sessionId);
                }
                return;
            }

            Participant queued = waiting.get(username);
            if (queued != null) {
                if (!queued.sessionId.equals(sessionId)) {
                    send(username, CallEvent.status("error", "This account is already in the matching queue."), sessionId);
                } else {
                    send(username, CallEvent.status("waiting", "Looking for another student..."), sessionId);
                }
                return;
            }

            Participant current = new Participant(username, sessionId);
            ArrayList<Participant> candidates = waiting.values().stream()
                    .filter(candidate -> !isBlocked(username, candidate.username))
                    .collect(Collectors.toCollection(ArrayList::new));
            Participant partner = candidates.isEmpty() ? null
                    : candidates.get(ThreadLocalRandom.current().nextInt(candidates.size()));
            if (partner == null) {
                if (waiting.size() >= MAX_WAITING_STUDENTS) {
                    send(username, CallEvent.status("error", "The call queue is full. Please try again soon."), sessionId);
                    return;
                }
                waiting.put(username, current);
                send(username, CallEvent.status("waiting", "You are in the queue. Stay here while we find a study partner."), sessionId);
                return;
            }

            waiting.remove(partner.username);
            Long callLogId = callLogService.start(partner.username, current.username);
            Match match = new Match(UUID.randomUUID().toString(), callLogId, partner, current);
            matchesByUsername.put(partner.username, match);
            matchesByUsername.put(current.username, match);
            send(partner.username, CallEvent.matched(match.roomId, match.callLogId, true, current.username), partner.sessionId);
            send(current.username, CallEvent.matched(match.roomId, match.callLogId, false, partner.username), current.sessionId);
        }
    }

    public void leave(String username, String sessionId) {
        synchronized (lock) {
            Participant queued = waiting.get(username);
            if (queued != null && queued.sessionId.equals(sessionId)) {
                waiting.remove(username);
                send(username, CallEvent.status("left", "You left the matching queue."), sessionId);
            }

            Match match = matchesByUsername.get(username);
            if (match == null || !match.participant(username).sessionId.equals(sessionId)) {
                return;
            }

            Participant partner = match.partner(username);
            matchesByUsername.remove(username);
            matchesByUsername.remove(partner.username);
            callLogService.finish(match.callLogId, username);
            send(partner.username, CallEvent.status("peer_left", "Your study partner left the call."), partner.sessionId);
            send(username, CallEvent.status("left", "Call ended."), sessionId);
        }
    }

    private boolean isBlocked(String firstUsername, String secondUsername) {
        return callBlockRepository.existsByBlockerUsernameAndBlockedUsernameOrBlockerUsernameAndBlockedUsername(
                firstUsername, secondUsername, secondUsername, firstUsername);
    }

    public void forwardSignal(String username, String sessionId, ClientSignal signal) {
        if (signal == null || signal.roomId() == null || signal.roomId().length() > 64
                || signal.type() == null || !signal.type().matches("offer|answer|ice")
                || signal.data() == null || signal.data().isNull()) {
            send(username, CallEvent.status("error", "Invalid call signal."), sessionId);
            return;
        }

        synchronized (lock) {
            Match match = matchesByUsername.get(username);
            if (match == null || !match.roomId.equals(signal.roomId())
                    || !match.participant(username).sessionId.equals(sessionId)) {
                send(username, CallEvent.status("error", "You are not a participant in this call."), sessionId);
                return;
            }
            Participant partner = match.partner(username);
            send(partner.username, CallEvent.signal(match.roomId, signal.type(), signal.data()), partner.sessionId);
        }
    }

    public void disconnected(String username, String sessionId) {
        if (username != null && sessionId != null) {
            leave(username, sessionId);
        }
    }

    private void send(String username, CallEvent event, String sessionId) {
        Map<String, Object> headers = new HashMap<>();
        headers.put(SimpMessageHeaderAccessor.SESSION_ID_HEADER, sessionId);
        messaging.convertAndSendToUser(username, DESTINATION, event, headers);
    }

    private record Participant(String username, String sessionId) {}

    private record Match(String roomId, Long callLogId, Participant first, Participant second) {
        Participant participant(String username) {
            return first.username.equals(username) ? first : second;
        }

        Participant partner(String username) {
            return first.username.equals(username) ? second : first;
        }

        boolean initiator(String username) {
            return first.username.equals(username);
        }
    }
}

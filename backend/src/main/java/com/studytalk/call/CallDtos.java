package com.studytalk.call;

import com.fasterxml.jackson.databind.JsonNode;

public final class CallDtos {
    private CallDtos() {}

    public record ClientSignal(String roomId, String type, JsonNode data) {}

    public record CallEvent(
            String type,
            String roomId,
            Long callLogId,
            boolean initiator,
            JsonNode data,
            String message,
            String peerUsername) {
        public static CallEvent status(String type, String message) {
            return new CallEvent(type, null, null, false, null, message, null);
        }

        public static CallEvent matched(String roomId, Long callLogId, boolean initiator, String peerUsername) {
            return new CallEvent("matched", roomId, callLogId, initiator, null, null, peerUsername);
        }

        public static CallEvent signal(String roomId, String type, JsonNode data) {
            return new CallEvent(type, roomId, null, false, data, null, null);
        }
    }

    public record CallHistoryItem(
            Long id,
            String username,
            java.time.Instant startedAt,
            java.time.Instant endedAt,
            Long durationSeconds,
            String endedBy,
            boolean friend,
            boolean blockedByMe,
            String friendRequestStatus) {}
}

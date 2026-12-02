package com.studytalk.call;

import java.security.Principal;
import org.springframework.context.event.EventListener;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;

@Component
public class CallSessionListener {
    private final CallMatchmakingService matchmaking;

    public CallSessionListener(CallMatchmakingService matchmaking) {
        this.matchmaking = matchmaking;
    }

    @EventListener
    public void handleDisconnect(SessionDisconnectEvent event) {
        StompHeaderAccessor accessor = StompHeaderAccessor.wrap(event.getMessage());
        Principal principal = accessor.getUser();
        if (principal != null) {
            matchmaking.disconnected(principal.getName(), accessor.getSessionId());
        }
    }
}

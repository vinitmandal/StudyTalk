package com.studytalk.call;

import com.studytalk.call.CallDtos.ClientSignal;
import java.security.Principal;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.stereotype.Controller;

@Controller
public class CallController {
    private final CallMatchmakingService matchmaking;

    public CallController(CallMatchmakingService matchmaking) {
        this.matchmaking = matchmaking;
    }

    @MessageMapping("/call.join")
    public void join(Principal principal, SimpMessageHeaderAccessor headers) {
        matchmaking.join(principal.getName(), headers.getSessionId());
    }

    @MessageMapping("/call.leave")
    public void leave(Principal principal, SimpMessageHeaderAccessor headers) {
        matchmaking.leave(principal.getName(), headers.getSessionId());
    }

    @MessageMapping("/call.signal")
    public void signal(Principal principal, SimpMessageHeaderAccessor headers, @Payload ClientSignal signal) {
        matchmaking.forwardSignal(principal.getName(), headers.getSessionId(), signal);
    }
}

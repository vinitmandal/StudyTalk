package com.studytalk.call;

import com.studytalk.call.CallDtos.CallHistoryItem;
import java.security.Principal;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/calls/logs")
public class CallHistoryController {
    private final CallHistoryService historyService;

    public CallHistoryController(CallHistoryService historyService) {
        this.historyService = historyService;
    }

    @GetMapping
    public List<CallHistoryItem> list(Principal principal) {
        return historyService.forStudent(principal.getName());
    }

    @PostMapping("/{callLogId}/friend")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void addFriend(Principal principal, @PathVariable long callLogId) {
        historyService.addFriend(principal.getName(), callLogId);
    }

    @PostMapping("/{callLogId}/block")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void block(Principal principal, @PathVariable long callLogId) {
        historyService.block(principal.getName(), callLogId);
    }

    @PostMapping("/{callLogId}/unblock")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unblock(Principal principal, @PathVariable long callLogId) {
        historyService.unblock(principal.getName(), callLogId);
    }
}

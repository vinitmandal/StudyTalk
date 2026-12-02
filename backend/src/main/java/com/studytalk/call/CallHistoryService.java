package com.studytalk.call;

import com.studytalk.call.CallDtos.CallHistoryItem;
import com.studytalk.social.FriendRequestRepository;
import com.studytalk.social.FriendshipService;
import java.util.List;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class CallHistoryService {
    private final CallLogRepository callLogRepository;
    private final CallFriendRepository callFriendRepository;
    private final CallBlockRepository callBlockRepository;
    private final FriendRequestRepository friendRequestRepository;
    private final FriendshipService friendshipService;

    public CallHistoryService(
            CallLogRepository callLogRepository,
            CallFriendRepository callFriendRepository,
            CallBlockRepository callBlockRepository,
            FriendRequestRepository friendRequestRepository,
            FriendshipService friendshipService) {
        this.callLogRepository = callLogRepository;
        this.callFriendRepository = callFriendRepository;
        this.callBlockRepository = callBlockRepository;
        this.friendRequestRepository = friendRequestRepository;
        this.friendshipService = friendshipService;
    }

    @Transactional(readOnly = true)
    public List<CallHistoryItem> forStudent(String username) {
        return callLogRepository.findRecentForUsername(username, PageRequest.of(0, 100)).stream()
                .filter(log -> log.getEndedAt() != null)
                .map(log -> historyItem(log, username))
                .toList();
    }

    @Transactional
    public void addFriend(String username, long callLogId) {
        CallLog log = requireCompletedCallWith(username, callLogId);
        friendshipService.request(username, log.peerOf(username));
    }

    @Transactional
    public void block(String username, long callLogId) {
        CallLog log = requireCompletedCallWith(username, callLogId);
        String peer = log.peerOf(username);
        if (!callBlockRepository.existsByBlockerUsernameAndBlockedUsername(username, peer)) {
            callBlockRepository.save(new CallBlock(username, peer));
        }
        String first = username.compareTo(peer) < 0 ? username : peer;
        String second = username.compareTo(peer) < 0 ? peer : username;
        callFriendRepository.deleteByFirstUsernameAndSecondUsername(first, second);
        friendRequestRepository.deleteByFirstUsernameAndSecondUsername(first, second);
    }

    @Transactional
    public void unblock(String username, long callLogId) {
        CallLog log = requireCompletedCallWith(username, callLogId);
        callBlockRepository.deleteByBlockerUsernameAndBlockedUsername(username, log.peerOf(username));
    }

    public boolean areBlocked(String first, String second) {
        return callBlockRepository.existsByBlockerUsernameAndBlockedUsernameOrBlockerUsernameAndBlockedUsername(
                first, second, second, first);
    }

    private CallHistoryItem historyItem(CallLog log, String username) {
        String peer = log.peerOf(username);
        String first = username.compareTo(peer) < 0 ? username : peer;
        String second = username.compareTo(peer) < 0 ? peer : username;
        return new CallHistoryItem(
                log.getId(), peer, log.getStartedAt(), log.getEndedAt(), log.getDurationSeconds(),
                log.getEndedByUsername(), callFriendRepository.existsByFirstUsernameAndSecondUsername(first, second),
                callBlockRepository.existsByBlockerUsernameAndBlockedUsername(username, peer),
                friendshipService.requestStatus(username, peer));
    }

    private CallLog requireCompletedCallWith(String username, long callLogId) {
        CallLog log = callLogRepository.findById(callLogId)
                .filter(candidate -> candidate.getEndedAt() != null && candidate.includes(username))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Completed call was not found."));
        return log;
    }
}

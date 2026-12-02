package com.studytalk.social;

import com.studytalk.call.CallBlock;
import com.studytalk.call.CallBlockRepository;
import com.studytalk.call.CallFriend;
import com.studytalk.call.CallFriendRepository;
import com.studytalk.social.SocialDtos.FriendItem;
import com.studytalk.social.SocialDtos.FriendOverview;
import com.studytalk.social.SocialDtos.FriendRequestItem;
import com.studytalk.user.Student;
import com.studytalk.user.UserRepository;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class FriendshipService {
    private final UserRepository userRepository;
    private final FriendRequestRepository requestRepository;
    private final CallFriendRepository friendRepository;
    private final CallBlockRepository blockRepository;

    public FriendshipService(
            UserRepository userRepository,
            FriendRequestRepository requestRepository,
            CallFriendRepository friendRepository,
            CallBlockRepository blockRepository) {
        this.userRepository = userRepository;
        this.requestRepository = requestRepository;
        this.friendRepository = friendRepository;
        this.blockRepository = blockRepository;
    }

    @Transactional(readOnly = true)
    public FriendOverview overview(String username) {
        List<FriendItem> friends = friendRepository.findByFirstUsernameOrSecondUsername(username, username).stream()
                .map(friend -> new FriendItem(
                        friend.getFirstUsername().equals(username)
                                ? friend.getSecondUsername() : friend.getFirstUsername(),
                        friend.getCreatedAt()))
                .toList();
        List<FriendRequestItem> incoming = requestRepository.findByRecipientUsernameOrderByCreatedAtDesc(username)
                .stream().map(request -> new FriendRequestItem(
                        request.getId(), request.getRequesterUsername(), request.getCreatedAt()))
                .toList();
        List<FriendRequestItem> outgoing = requestRepository.findByRequesterUsernameOrderByCreatedAtDesc(username)
                .stream().map(request -> new FriendRequestItem(
                        request.getId(), request.getRecipientUsername(), request.getCreatedAt()))
                .toList();
        List<String> blocked = blockRepository.findByBlockerUsernameOrderByCreatedAtDesc(username).stream()
                .map(CallBlock::getBlockedUsername)
                .toList();
        return new FriendOverview(friends, incoming, outgoing, blocked);
    }

    @Transactional
    public FriendRequestItem request(String username, String targetUsername) {
        Student requester = requireStudent(username);
        Student recipient = requireStudent(targetUsername);
        String sender = requester.getUsername();
        String receiver = recipient.getUsername();
        if (sender.equals(receiver)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "You cannot send a friend request to yourself.");
        }
        String first = first(sender, receiver);
        String second = second(sender, receiver);
        if (areBlocked(sender, receiver)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A block prevents friend requests between these accounts.");
        }
        if (friendRepository.existsByFirstUsernameAndSecondUsername(first, second)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "You are already friends.");
        }
        if (requestRepository.existsByRequesterUsernameAndRecipientUsername(receiver, sender)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This student already sent you a request. Review it in Friends.");
        }
        if (requestRepository.existsByFirstUsernameAndSecondUsername(first, second)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A friend request is already pending.");
        }
        FriendRequest saved = requestRepository.save(new FriendRequest(sender, receiver));
        return new FriendRequestItem(saved.getId(), receiver, saved.getCreatedAt());
    }

    @Transactional
    public void accept(String username, long requestId) {
        FriendRequest request = requireRequestForRecipient(username, requestId);
        if (areBlocked(request.getRequesterUsername(), request.getRecipientUsername())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A block prevents this friendship.");
        }
        if (!friendRepository.existsByFirstUsernameAndSecondUsername(
                request.getFirstUsername(), request.getSecondUsername())) {
            friendRepository.save(new CallFriend(request.getFirstUsername(), request.getSecondUsername()));
        }
        requestRepository.delete(request);
    }

    @Transactional
    public void reject(String username, long requestId) {
        requestRepository.delete(requireRequestForRecipient(username, requestId));
    }

    @Transactional
    public void block(String username, String targetUsername) {
        String current = requireStudent(username).getUsername();
        String target = requireStudent(targetUsername).getUsername();
        if (current.equals(target)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "You cannot block your own account.");
        }
        if (!blockRepository.existsByBlockerUsernameAndBlockedUsername(current, target)) {
            blockRepository.save(new CallBlock(current, target));
        }
        String first = first(current, target);
        String second = second(current, target);
        friendRepository.deleteByFirstUsernameAndSecondUsername(first, second);
        requestRepository.deleteByFirstUsernameAndSecondUsername(first, second);
    }

    @Transactional
    public void unblock(String username, String targetUsername) {
        String current = requireStudent(username).getUsername();
        String target = requireStudent(targetUsername).getUsername();
        blockRepository.deleteByBlockerUsernameAndBlockedUsername(current, target);
    }

    @Transactional(readOnly = true)
    public boolean areFriends(String first, String second) {
        return friendRepository.existsByFirstUsernameAndSecondUsername(first(first, second), second(first, second))
                && !areBlocked(first, second);
    }

    @Transactional(readOnly = true)
    public String requestStatus(String username, String peer) {
        if (requestRepository.existsByRequesterUsernameAndRecipientUsername(username, peer)) return "SENT";
        if (requestRepository.existsByRequesterUsernameAndRecipientUsername(peer, username)) return "RECEIVED";
        return "NONE";
    }

    private FriendRequest requireRequestForRecipient(String username, long requestId) {
        return requestRepository.findById(requestId)
                .filter(request -> request.getRecipientUsername().equals(username))
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Incoming friend request was not found."));
    }

    private Student requireStudent(String username) {
        return userRepository.findByUsernameIgnoreCase(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Student account was not found."));
    }

    private boolean areBlocked(String first, String second) {
        return blockRepository.existsByBlockerUsernameAndBlockedUsernameOrBlockerUsernameAndBlockedUsername(
                first, second, second, first);
    }

    private static String first(String first, String second) {
        return first.compareTo(second) < 0 ? first : second;
    }

    private static String second(String first, String second) {
        return first.compareTo(second) < 0 ? second : first;
    }
}

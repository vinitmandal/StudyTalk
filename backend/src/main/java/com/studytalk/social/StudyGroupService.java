package com.studytalk.social;

import com.studytalk.social.SocialDtos.GroupCreateRequest;
import com.studytalk.social.SocialDtos.StudyGroupItem;
import com.studytalk.user.Student;
import com.studytalk.user.UserRepository;
import java.util.LinkedHashSet;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class StudyGroupService {
    private static final int MAX_MEMBERS = 50;

    private final StudyGroupRepository groupRepository;
    private final StudyGroupMemberRepository memberRepository;
    private final UserRepository userRepository;
    private final FriendshipService friendshipService;

    public StudyGroupService(
            StudyGroupRepository groupRepository,
            StudyGroupMemberRepository memberRepository,
            UserRepository userRepository,
            FriendshipService friendshipService) {
        this.groupRepository = groupRepository;
        this.memberRepository = memberRepository;
        this.userRepository = userRepository;
        this.friendshipService = friendshipService;
    }

    @Transactional(readOnly = true)
    public List<StudyGroupItem> list(String username) {
        return groupRepository.findGroupsForMember(username).stream()
                .map(this::toItem)
                .toList();
    }

    @Transactional
    public StudyGroupItem create(String username, GroupCreateRequest request) {
        String owner = canonicalUsername(username);
        LinkedHashSet<String> invitees = canonicalFriends(owner, request.members());
        if (invitees.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose at least one accepted friend for the group.");
        }
        if (invitees.size() + 1 > MAX_MEMBERS) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Groups can have at most 50 students.");
        }
        StudyGroup group = groupRepository.save(new StudyGroup(request.name().trim(), owner));
        memberRepository.save(new StudyGroupMember(group.getId(), owner));
        for (String invitee : invitees) {
            memberRepository.save(new StudyGroupMember(group.getId(), invitee));
        }
        return toItem(group);
    }

    @Transactional
    public StudyGroupItem addMembers(String username, long groupId, List<String> usernames) {
        StudyGroup group = requireGroup(groupId);
        if (!group.getOwnerUsername().equalsIgnoreCase(username)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the group creator can add members.");
        }
        LinkedHashSet<String> invitees = canonicalFriends(group.getOwnerUsername(), usernames);
        long currentCount = memberRepository.countByGroupId(groupId);
        long additionalCount = invitees.stream()
                .filter(invitee -> !memberRepository.existsByGroupIdAndUsername(groupId, invitee))
                .count();
        if (currentCount + additionalCount > MAX_MEMBERS) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Groups can have at most 50 students.");
        }
        for (String invitee : invitees) {
            if (!memberRepository.existsByGroupIdAndUsername(groupId, invitee)) {
                memberRepository.save(new StudyGroupMember(groupId, invitee));
            }
        }
        return toItem(group);
    }

    @Transactional
    public void leave(String username, long groupId) {
        StudyGroup group = requireGroup(groupId);
        if (group.getOwnerUsername().equalsIgnoreCase(username)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "The group creator cannot leave the group.");
        }
        if (memberRepository.deleteByGroupIdAndUsername(groupId, username) == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "You are not a member of this group.");
        }
    }

    @Transactional(readOnly = true)
    public void requireMember(String username, long groupId) {
        if (!memberRepository.existsByGroupIdAndUsername(groupId, username)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only group members can access this conversation.");
        }
    }

    @Transactional(readOnly = true)
    public List<String> members(long groupId) {
        return memberRepository.findByGroupIdOrderByJoinedAtAsc(groupId).stream()
                .map(StudyGroupMember::getUsername)
                .toList();
    }

    private LinkedHashSet<String> canonicalFriends(String owner, List<String> requestedUsernames) {
        LinkedHashSet<String> invitees = new LinkedHashSet<>();
        for (String requested : requestedUsernames) {
            String invitee = canonicalUsername(requested);
            if (owner.equals(invitee)) continue;
            if (!friendshipService.areFriends(owner, invitee)) {
                throw new ResponseStatusException(
                        HttpStatus.FORBIDDEN, "Groups can include only your accepted, unblocked friends.");
            }
            invitees.add(invitee);
        }
        return invitees;
    }

    private String canonicalUsername(String username) {
        Student student = userRepository.findByUsernameIgnoreCase(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Student account was not found."));
        return student.getUsername();
    }

    private StudyGroup requireGroup(long groupId) {
        return groupRepository.findById(groupId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Study group was not found."));
    }

    private StudyGroupItem toItem(StudyGroup group) {
        return new StudyGroupItem(
                group.getId(), group.getName(), group.getOwnerUsername(), group.getCreatedAt(), members(group.getId()));
    }
}

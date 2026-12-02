package com.studytalk.social;

import com.studytalk.social.SocialDtos.GroupCreateRequest;
import com.studytalk.social.SocialDtos.GroupMembersRequest;
import com.studytalk.social.SocialDtos.StudyGroupItem;
import jakarta.validation.Valid;
import java.security.Principal;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/groups")
public class StudyGroupController {
    private final StudyGroupService groupService;

    public StudyGroupController(StudyGroupService groupService) {
        this.groupService = groupService;
    }

    @GetMapping
    public List<StudyGroupItem> list(Principal principal) {
        return groupService.list(principal.getName());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public StudyGroupItem create(Principal principal, @Valid @RequestBody GroupCreateRequest request) {
        return groupService.create(principal.getName(), request);
    }

    @PostMapping("/{groupId}/members")
    public StudyGroupItem addMembers(
            Principal principal, @PathVariable long groupId, @Valid @RequestBody GroupMembersRequest request) {
        return groupService.addMembers(principal.getName(), groupId, request.members());
    }

    @DeleteMapping("/{groupId}/members/me")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void leave(Principal principal, @PathVariable long groupId) {
        groupService.leave(principal.getName(), groupId);
    }
}

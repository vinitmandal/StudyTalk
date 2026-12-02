package com.studytalk.social;

import com.studytalk.social.SocialDtos.FriendOverview;
import com.studytalk.social.SocialDtos.FriendRequestInput;
import com.studytalk.social.SocialDtos.FriendRequestItem;
import jakarta.validation.Valid;
import java.security.Principal;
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
@RequestMapping("/api/friends")
public class FriendController {
    private final FriendshipService friendshipService;

    public FriendController(FriendshipService friendshipService) {
        this.friendshipService = friendshipService;
    }

    @GetMapping
    public FriendOverview overview(Principal principal) {
        return friendshipService.overview(principal.getName());
    }

    @PostMapping("/requests")
    @ResponseStatus(HttpStatus.CREATED)
    public FriendRequestItem request(Principal principal, @Valid @RequestBody FriendRequestInput input) {
        return friendshipService.request(principal.getName(), input.username());
    }

    @PostMapping("/requests/{requestId}/accept")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void accept(Principal principal, @PathVariable long requestId) {
        friendshipService.accept(principal.getName(), requestId);
    }

    @PostMapping("/requests/{requestId}/reject")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void reject(Principal principal, @PathVariable long requestId) {
        friendshipService.reject(principal.getName(), requestId);
    }

    @PostMapping("/{username}/block")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void block(Principal principal, @PathVariable String username) {
        friendshipService.block(principal.getName(), username);
    }

    @PostMapping("/{username}/unblock")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unblock(Principal principal, @PathVariable String username) {
        friendshipService.unblock(principal.getName(), username);
    }
}

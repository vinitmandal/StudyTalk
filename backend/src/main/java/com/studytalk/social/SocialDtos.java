package com.studytalk.social;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;

public final class SocialDtos {
    private SocialDtos() {}

    public record FriendRequestInput(@NotBlank @Size(max = 20) String username) {}

    public record FriendRequestItem(Long id, String username, Instant createdAt) {}

    public record FriendItem(String username, Instant friendsSince) {}

    public record FriendOverview(
            List<FriendItem> friends,
            List<FriendRequestItem> incomingRequests,
            List<FriendRequestItem> outgoingRequests,
            List<String> blockedUsers) {}

    public record ChatMessageItem(
            Long id,
            String senderUsername,
            String text,
            Instant createdAt,
            String attachmentName,
            String attachmentContentType,
            Long attachmentSize,
            Long groupId) {}

    public record GroupCreateRequest(
            @NotBlank @Size(max = 60) String name,
            @NotNull @NotEmpty @Size(max = 49) List<@NotBlank @Size(max = 20) String> members) {}

    public record GroupMembersRequest(
            @NotEmpty @Size(max = 49) List<@NotBlank @Size(max = 20) String> members) {}

    public record StudyGroupItem(
            Long id, String name, String ownerUsername, Instant createdAt, List<String> members) {}
}

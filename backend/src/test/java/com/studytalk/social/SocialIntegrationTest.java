package com.studytalk.social;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.studytalk.auth.AuthDtos.AuthResponse;
import com.studytalk.auth.AuthDtos.RegisterRequest;
import com.studytalk.auth.AuthService;
import java.util.Arrays;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class SocialIntegrationTest {
    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private AuthService authService;

    @Test
    void friendsMustAcceptRequestsBeforePrivateChatAndMediaSharing() throws Exception {
        AuthResponse first = register("first");
        AuthResponse second = register("second");
        String firstUsername = first.student().username();
        String secondUsername = second.student().username();

        MvcResult initialRequest = mockMvc.perform(post("/api/friends/requests")
                        .header("Authorization", "Bearer " + first.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"%s"}
                                """.formatted(secondUsername)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.username").value(secondUsername))
                .andReturn();
        long requestId = ((Number) JsonPath.read(initialRequest.getResponse().getContentAsString(), "$.id")).longValue();

        mockMvc.perform(get("/api/chat/" + secondUsername + "/messages")
                        .header("Authorization", "Bearer " + first.accessToken()))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/friends").header("Authorization", "Bearer " + second.accessToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.incomingRequests[0].username").value(firstUsername));

        mockMvc.perform(post("/api/friends/requests/" + requestId + "/reject")
                        .header("Authorization", "Bearer " + second.accessToken()))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/friends").header("Authorization", "Bearer " + first.accessToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.outgoingRequests.length()").value(0));

        MvcResult retriedRequest = mockMvc.perform(post("/api/friends/requests")
                        .header("Authorization", "Bearer " + first.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"%s"}
                                """.formatted(secondUsername)))
                .andExpect(status().isCreated())
                .andReturn();
        long retriedRequestId = ((Number) JsonPath.read(retriedRequest.getResponse().getContentAsString(), "$.id")).longValue();
        mockMvc.perform(post("/api/friends/requests/" + retriedRequestId + "/accept")
                        .header("Authorization", "Bearer " + second.accessToken()))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/friends").header("Authorization", "Bearer " + first.accessToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.friends[0].username").value(secondUsername));

        MockMultipartFile image = new MockMultipartFile(
                "file", "study.png", "image/png", new byte[] {1, 2, 3, 4});
        mockMvc.perform(multipart("/api/chat/" + secondUsername + "/messages")
                        .file(image)
                        .param("text", "Here are my notes")
                        .header("Authorization", "Bearer " + first.accessToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.text").value("Here are my notes"))
                .andExpect(jsonPath("$.attachmentName").value("study.png"))
                .andExpect(jsonPath("$.attachmentSize").value(4))
                .andExpect(jsonPath("$.attachmentData").doesNotExist());

        MvcResult conversation = mockMvc.perform(get("/api/chat/" + firstUsername + "/messages")
                        .header("Authorization", "Bearer " + second.accessToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].senderUsername").value(firstUsername))
                .andExpect(jsonPath("$[0].attachmentContentType").value("image/png"))
                .andReturn();
        long messageId = ((Number) JsonPath.read(conversation.getResponse().getContentAsString(), "$[0].id")).longValue();
        MvcResult attachment = mockMvc.perform(get("/api/chat/messages/" + messageId + "/attachment")
                        .header("Authorization", "Bearer " + second.accessToken()))
                .andExpect(status().isOk())
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers
                        .header().string("X-Content-Type-Options", "nosniff"))
                .andReturn();
        org.junit.jupiter.api.Assertions.assertTrue(Arrays.equals(
                new byte[] {1, 2, 3, 4}, attachment.getResponse().getContentAsByteArray()));

        mockMvc.perform(post("/api/friends/" + secondUsername + "/block")
                        .header("Authorization", "Bearer " + first.accessToken()))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/chat/" + secondUsername + "/messages")
                        .header("Authorization", "Bearer " + first.accessToken()))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/chat/messages/" + messageId + "/attachment")
                        .header("Authorization", "Bearer " + first.accessToken()))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/friends/requests")
                        .header("Authorization", "Bearer " + second.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"%s"}
                                """.formatted(firstUsername)))
                .andExpect(status().isConflict());
        mockMvc.perform(get("/api/friends").header("Authorization", "Bearer " + first.accessToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.friends.length()").value(0))
                .andExpect(jsonPath("$.blockedUsers[0]").value(secondUsername));
    }

    @Test
    void onlyTheRequestRecipientCanAcceptOrReject() throws Exception {
        AuthResponse requester = register("requester");
        AuthResponse recipient = register("recipient");
        AuthResponse outsider = register("outsider");
        MvcResult request = mockMvc.perform(post("/api/friends/requests")
                        .header("Authorization", "Bearer " + requester.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"%s"}
                                """.formatted(recipient.student().username())))
                .andExpect(status().isCreated())
                .andReturn();
        long requestId = ((Number) JsonPath.read(request.getResponse().getContentAsString(), "$.id")).longValue();

        mockMvc.perform(post("/api/friends/requests/" + requestId + "/accept")
                        .header("Authorization", "Bearer " + outsider.accessToken()))
                .andExpect(status().isNotFound());
        mockMvc.perform(post("/api/friends/requests/" + requestId + "/accept")
                        .header("Authorization", "Bearer " + requester.accessToken()))
                .andExpect(status().isNotFound());

        mockMvc.perform(post("/api/friends/" + requester.student().username() + "/block")
                        .header("Authorization", "Bearer " + recipient.accessToken()))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/friends").header("Authorization", "Bearer " + recipient.accessToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.incomingRequests.length()").value(0))
                .andExpect(jsonPath("$.blockedUsers[0]").value(requester.student().username()));
        mockMvc.perform(post("/api/friends/requests")
                        .header("Authorization", "Bearer " + requester.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"%s"}
                                """.formatted(recipient.student().username())))
                .andExpect(status().isConflict());
    }

    @Test
    void groupChatIsLimitedToMembersAndSupportsGifUploads() throws Exception {
        AuthResponse owner = register("group-owner");
        AuthResponse friend = register("group-friend");
        AuthResponse secondFriend = register("group-second-friend");
        AuthResponse outsider = register("group-outsider");
        String ownerName = owner.student().username();
        String friendName = friend.student().username();
        String secondFriendName = secondFriend.student().username();

        MvcResult request = mockMvc.perform(post("/api/friends/requests")
                        .header("Authorization", "Bearer " + owner.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"%s"}
                                """.formatted(friendName)))
                .andExpect(status().isCreated())
                .andReturn();
        long requestId = ((Number) JsonPath.read(request.getResponse().getContentAsString(), "$.id")).longValue();
        mockMvc.perform(post("/api/friends/requests/" + requestId + "/accept")
                        .header("Authorization", "Bearer " + friend.accessToken()))
                .andExpect(status().isNoContent());

        MvcResult secondRequest = mockMvc.perform(post("/api/friends/requests")
                        .header("Authorization", "Bearer " + owner.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"%s"}
                                """.formatted(secondFriendName)))
                .andExpect(status().isCreated())
                .andReturn();
        long secondRequestId = ((Number) JsonPath.read(
                secondRequest.getResponse().getContentAsString(), "$.id")).longValue();
        mockMvc.perform(post("/api/friends/requests/" + secondRequestId + "/accept")
                        .header("Authorization", "Bearer " + secondFriend.accessToken()))
                .andExpect(status().isNoContent());

        MvcResult createdGroup = mockMvc.perform(post("/api/groups")
                        .header("Authorization", "Bearer " + owner.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Exam prep","members":["%s"]}
                                """.formatted(friendName)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("Exam prep"))
                .andExpect(jsonPath("$.members.length()").value(2))
                .andReturn();
        long groupId = ((Number) JsonPath.read(createdGroup.getResponse().getContentAsString(), "$.id")).longValue();

        mockMvc.perform(post("/api/groups/" + groupId + "/members")
                        .header("Authorization", "Bearer " + owner.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"members":["%s","%s"]}
                                """.formatted(friendName, secondFriendName)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.members.length()").value(3))
                .andExpect(jsonPath("$.members", org.hamcrest.Matchers.hasItem(secondFriendName)));

        mockMvc.perform(multipart("/api/chat/groups/" + groupId + "/messages")
                        .header("Authorization", "Bearer " + owner.accessToken())
                        .param("text", "📚 Who is ready?"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.text").value("📚 Who is ready?"))
                .andExpect(jsonPath("$.groupId").value(groupId));

        MockMultipartFile gif = new MockMultipartFile(
                "file", "celebrate.gif", "image/gif", new byte[] {71, 73, 70, 56, 57, 97});
        mockMvc.perform(multipart("/api/chat/groups/" + groupId + "/messages")
                        .file(gif)
                        .header("Authorization", "Bearer " + friend.accessToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.attachmentName").value("celebrate.gif"))
                .andExpect(jsonPath("$.attachmentContentType").value("image/gif"));

        mockMvc.perform(get("/api/chat/groups/" + groupId + "/messages")
                        .header("Authorization", "Bearer " + friend.accessToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].senderUsername").value(ownerName))
                .andExpect(jsonPath("$[0].text").value("📚 Who is ready?"));
        mockMvc.perform(get("/api/chat/groups/" + groupId + "/messages")
                        .header("Authorization", "Bearer " + outsider.accessToken()))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/groups/" + groupId + "/members")
                        .header("Authorization", "Bearer " + outsider.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"members":["%s"]}
                                """.formatted(ownerName)))
                .andExpect(status().isForbidden());
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                        .delete("/api/groups/" + groupId + "/members/me")
                        .header("Authorization", "Bearer " + friend.accessToken()))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/chat/groups/" + groupId + "/messages")
                        .header("Authorization", "Bearer " + friend.accessToken()))
                .andExpect(status().isForbidden());
    }

    private AuthResponse register(String label) {
        return authService.register(new RegisterRequest(
                label + "-" + System.nanoTime() + "@example.test",
                "local-integration-password-123",
                "Social Test"));
    }
}

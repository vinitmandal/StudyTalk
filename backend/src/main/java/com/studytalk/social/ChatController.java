package com.studytalk.social;

import com.studytalk.social.SocialDtos.ChatMessageItem;
import java.security.Principal;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/chat")
public class ChatController {
    private final ChatService chatService;

    public ChatController(ChatService chatService) {
        this.chatService = chatService;
    }

    @GetMapping("/{username}/messages")
    public List<ChatMessageItem> conversation(Principal principal, @PathVariable String username) {
        return chatService.conversation(principal.getName(), username);
    }

    @PostMapping(path = "/{username}/messages", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ChatMessageItem send(
            Principal principal,
            @PathVariable String username,
            @RequestParam(required = false) String text,
            @RequestParam(required = false) MultipartFile file) {
        return chatService.send(principal.getName(), username, text, file);
    }

    @GetMapping("/groups/{groupId}/messages")
    public List<ChatMessageItem> groupConversation(Principal principal, @PathVariable long groupId) {
        return chatService.groupConversation(principal.getName(), groupId);
    }

    @PostMapping(path = "/groups/{groupId}/messages", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ChatMessageItem sendGroupMessage(
            Principal principal,
            @PathVariable long groupId,
            @RequestParam(required = false) String text,
            @RequestParam(required = false) MultipartFile file) {
        return chatService.sendGroupMessage(principal.getName(), groupId, text, file);
    }

    @GetMapping("/messages/{messageId}/attachment")
    public ResponseEntity<byte[]> attachment(Principal principal, @PathVariable long messageId) {
        ChatService.AttachmentDownload attachment = chatService.attachment(principal.getName(), messageId);
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.parseMediaType(attachment.contentType()));
        headers.setContentLength(attachment.data().length);
        headers.setContentDisposition(ContentDisposition.attachment()
                .filename(attachment.filename(), StandardCharsets.UTF_8).build());
        headers.set("X-Content-Type-Options", "nosniff");
        return ResponseEntity.ok().headers(headers).body(attachment.data());
    }
}

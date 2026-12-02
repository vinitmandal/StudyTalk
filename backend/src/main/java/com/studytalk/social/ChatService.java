package com.studytalk.social;

import com.studytalk.social.SocialDtos.ChatMessageItem;
import java.io.IOException;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ChatService {
    private static final long MAX_ATTACHMENT_SIZE = 15L * 1024 * 1024;
    private static final long MAX_GIF_SIZE = 20L * 1024 * 1024;
    private static final int MAX_TEXT_LENGTH = 4000;
    private static final Set<String> ALLOWED_CONTENT_TYPES = Set.of(
            "image/jpeg", "image/png", "image/gif", "image/webp",
            "audio/mpeg", "audio/mp4", "audio/ogg", "audio/wav", "audio/webm",
            "video/mp4", "video/webm", "video/quicktime",
            "application/pdf", "text/plain", "application/zip", "application/x-zip-compressed",
            "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "application/vnd.ms-excel", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "application/vnd.ms-powerpoint",
            "application/vnd.openxmlformats-officedocument.presentationml.presentation");

    private final ChatMessageRepository messageRepository;
    private final ChatAttachmentRepository attachmentRepository;
    private final FriendshipService friendshipService;
    private final StudyGroupService groupService;

    public ChatService(
            ChatMessageRepository messageRepository,
            ChatAttachmentRepository attachmentRepository,
            FriendshipService friendshipService,
            StudyGroupService groupService) {
        this.messageRepository = messageRepository;
        this.attachmentRepository = attachmentRepository;
        this.friendshipService = friendshipService;
        this.groupService = groupService;
    }

    @Transactional(readOnly = true)
    public List<ChatMessageItem> conversation(String username, String peer) {
        requireFriendship(username, peer);
        List<ChatMessage> messages = messageRepository.findConversation(username, peer, PageRequest.of(0, 100));
        List<ChatMessage> chronological = new ArrayList<>(messages);
        Collections.reverse(chronological);
        return chronological.stream().map(ChatService::toItem).toList();
    }

    @Transactional
    public ChatMessageItem send(String username, String peer, String text, MultipartFile file) {
        requireFriendship(username, peer);
        return saveMessage(username, peer, null, text, file);
    }

    @Transactional(readOnly = true)
    public List<ChatMessageItem> groupConversation(String username, long groupId) {
        groupService.requireMember(username, groupId);
        List<ChatMessage> messages = messageRepository.findByGroupIdOrderByCreatedAtDescIdDesc(
                groupId, PageRequest.of(0, 100));
        List<ChatMessage> chronological = new ArrayList<>(messages);
        Collections.reverse(chronological);
        return chronological.stream().map(ChatService::toItem).toList();
    }

    @Transactional
    public ChatMessageItem sendGroupMessage(
            String username, long groupId, String text, MultipartFile file) {
        groupService.requireMember(username, groupId);
        return saveMessage(username, null, groupId, text, file);
    }

    @Transactional
    public AttachmentDownload attachment(String username, long messageId) {
        ChatMessage message = messageRepository.findById(messageId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Message was not found."));
        if (message.getGroupId() != null) {
            groupService.requireMember(username, message.getGroupId());
        } else {
            if (!message.getSenderUsername().equals(username) && !message.getRecipientUsername().equals(username)) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Message was not found.");
            }
            requireFriendship(username, message.getSenderUsername().equals(username)
                    ? message.getRecipientUsername() : message.getSenderUsername());
        }
        ChatAttachment attachment = attachmentRepository.findByMessageId(messageId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "This message has no attachment."));
        return new AttachmentDownload(
                message.getAttachmentName(), message.getAttachmentContentType(), attachment.getData());
    }

    private ChatMessageItem saveMessage(
            String username, String recipient, Long groupId, String text, MultipartFile file) {
        String messageText = text == null ? null : text.trim();
        if (messageText != null && messageText.isEmpty()) messageText = null;
        if (messageText != null && messageText.length() > MAX_TEXT_LENGTH) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Messages cannot exceed 4000 characters.");
        }
        if (file == null || file.isEmpty()) {
            file = null;
        }
        if (messageText == null && file == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Write a message or attach a file.");
        }

        String filename = null;
        String contentType = null;
        byte[] attachment = null;
        if (file != null) {
            contentType = file.getContentType() == null
                    ? "" : file.getContentType().split(";", 2)[0].trim().toLowerCase(Locale.ROOT);
            long maximumSize = contentType.equals("image/gif") ? MAX_GIF_SIZE : MAX_ATTACHMENT_SIZE;
            if (file.getSize() > maximumSize) {
                throw new ResponseStatusException(
                        HttpStatus.PAYLOAD_TOO_LARGE,
                        contentType.equals("image/gif")
                                ? "GIF files must be 20 MB or smaller."
                                : "Attachments must be 15 MB or smaller.");
            }
            if (!ALLOWED_CONTENT_TYPES.contains(contentType)) {
                throw new ResponseStatusException(
                        HttpStatus.UNSUPPORTED_MEDIA_TYPE,
                        "Use an image, GIF, audio/video, PDF, text, ZIP, or Office document attachment.");
            }
            filename = safeFilename(file.getOriginalFilename());
            try {
                attachment = file.getBytes();
            } catch (IOException exception) {
                throw new ResponseStatusException(
                        HttpStatus.INTERNAL_SERVER_ERROR, "The attachment could not be read.", exception);
            }
            if (contentType.equals("image/gif") && !isGif(attachment)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The selected file is not a valid GIF.");
            }
        }
        ChatMessage message = messageRepository.save(
                groupId == null
                        ? new ChatMessage(username, recipient, messageText, filename, contentType,
                                attachment == null ? null : (long) attachment.length)
                        : new ChatMessage(username, groupId, messageText, filename, contentType,
                                attachment == null ? null : (long) attachment.length));
        if (attachment != null) {
            attachmentRepository.save(new ChatAttachment(message.getId(), attachment));
        }
        return toItem(message);
    }

    private void requireFriendship(String username, String peer) {
        if (!friendshipService.areFriends(username, peer)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Chat is only available between unblocked friends.");
        }
    }

    private static String safeFilename(String originalFilename) {
        String candidate = originalFilename == null ? "attachment" : originalFilename.replace('\\', '/');
        candidate = candidate.substring(candidate.lastIndexOf('/') + 1)
                .replaceAll("[\\p{Cntrl}]", "").trim();
        if (candidate.isEmpty()) candidate = "attachment";
        return candidate.length() > 255 ? candidate.substring(candidate.length() - 255) : candidate;
    }

    private static boolean isGif(byte[] data) {
        return data.length >= 6
                && data[0] == 'G' && data[1] == 'I' && data[2] == 'F'
                && data[3] == '8' && (data[4] == '7' || data[4] == '9') && data[5] == 'a';
    }

    private static ChatMessageItem toItem(ChatMessage message) {
        return new ChatMessageItem(
                message.getId(), message.getSenderUsername(), message.getText(), message.getCreatedAt(),
                message.getAttachmentName(), message.getAttachmentContentType(),
                message.getAttachmentSize(), message.getGroupId());
    }

    public record AttachmentDownload(String filename, String contentType, byte[] data) {}
}

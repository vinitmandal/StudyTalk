package com.studytalk.call;

import com.studytalk.security.JwtService;
import com.studytalk.user.UserRepository;
import io.jsonwebtoken.JwtException;
import java.util.Arrays;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessageDeliveryException;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketTransportRegistration;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

@Configuration
@EnableWebSocketMessageBroker
public class CallWebSocketConfig implements WebSocketMessageBrokerConfigurer {
    private static final String CALL_QUEUE = "/user/queue/call";
    private final JwtService jwtService;
    private final UserRepository userRepository;
    private final String[] allowedOrigins;

    public CallWebSocketConfig(
            JwtService jwtService,
            UserRepository userRepository,
            @Value("${studytalk.cors.allowed-origins}") String allowedOrigins) {
        this.jwtService = jwtService;
        this.userRepository = userRepository;
        this.allowedOrigins = Arrays.stream(allowedOrigins.split(","))
                .map(String::trim).filter(origin -> !origin.isEmpty()).toArray(String[]::new);
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        registry.addEndpoint("/ws").setAllowedOrigins(allowedOrigins);
    }

    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        registry.enableSimpleBroker("/queue");
        registry.setApplicationDestinationPrefixes("/app");
        registry.setUserDestinationPrefix("/user");
    }

    @Override
    public void configureClientInboundChannel(ChannelRegistration registration) {
        registration.interceptors(new ChannelInterceptor() {
            @Override
            public Message<?> preSend(Message<?> message, MessageChannel channel) {
                StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
                if (accessor == null || accessor.getCommand() == null) {
                    return message;
                }

                if (accessor.getCommand() == StompCommand.CONNECT) {
                    authenticate(accessor);
                } else if (accessor.getCommand() == StompCommand.SEND) {
                    requireAuthenticated(accessor);
                    String destination = accessor.getDestination();
                    if (!List.of("/app/call.join", "/app/call.leave", "/app/call.signal")
                            .contains(destination)) {
                        throw new MessageDeliveryException(message, "This WebSocket destination is not available.");
                    }
                } else if (accessor.getCommand() == StompCommand.SUBSCRIBE) {
                    requireAuthenticated(accessor);
                    if (!CALL_QUEUE.equals(accessor.getDestination())) {
                        throw new MessageDeliveryException(message, "This WebSocket subscription is not available.");
                    }
                } else if (accessor.getCommand() != StompCommand.DISCONNECT
                        && accessor.getCommand() != StompCommand.UNSUBSCRIBE) {
                    requireAuthenticated(accessor);
                }
                return message;
            }
        });
    }

    @Override
    public void configureWebSocketTransport(WebSocketTransportRegistration registration) {
        registration.setMessageSizeLimit(128 * 1024);
        registration.setSendBufferSizeLimit(512 * 1024);
        registration.setSendTimeLimit(15_000);
    }

    private void authenticate(StompHeaderAccessor accessor) {
        String header = accessor.getFirstNativeHeader("Authorization");
        if (header == null || !header.startsWith("Bearer ")) {
            throw new MessageDeliveryException("A bearer token is required for call signaling.");
        }
        try {
            String username = jwtService.extractUsername(header.substring(7));
            if (!jwtService.isValid(header.substring(7), username)
                    || !"ROLE_STUDENT".equals(jwtService.extractRole(header.substring(7)))
                    || !userRepository.existsByUsernameIgnoreCase(username)) {
                throw new MessageDeliveryException("The call signaling token is invalid or expired.");
            }
            accessor.setUser(new UsernamePasswordAuthenticationToken(
                    username, null, List.of(new SimpleGrantedAuthority("ROLE_STUDENT"))));
        } catch (JwtException | IllegalArgumentException exception) {
            throw new MessageDeliveryException("The call signaling token is invalid or expired.");
        }
    }

    private void requireAuthenticated(StompHeaderAccessor accessor) {
        if (accessor.getUser() == null) {
            throw new MessageDeliveryException("A signed-in account is required for call signaling.");
        }
    }
}

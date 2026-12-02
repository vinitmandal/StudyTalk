package com.studytalk.call;

import java.security.Principal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/calls")
public class CallIceServerController {
    private final CallIceServerService iceServerService;

    public CallIceServerController(CallIceServerService iceServerService) {
        this.iceServerService = iceServerService;
    }

    @GetMapping("/ice-servers")
    public CallIceServerService.IceServerConfiguration getIceServers(Principal principal) {
        return iceServerService.forStudent(principal.getName());
    }
}

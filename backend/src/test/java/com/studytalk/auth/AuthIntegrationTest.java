package com.studytalk.auth;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AuthIntegrationTest {
    @Autowired
    private MockMvc mockMvc;

    @Test
    void registrationIssuesPrivateGeneratedIdentityAndProtectsProfile() throws Exception {
        String email = "student-" + System.nanoTime() + "@example.test";
        MvcResult result = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","password":"correct-horse-battery","displayName":"Study Partner"}
                                """.formatted(email)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.student.username").value(org.hamcrest.Matchers.startsWith("ST-")))
                .andExpect(jsonPath("$.student.email").doesNotExist())
                .andExpect(jsonPath("$.student.password").doesNotExist())
                .andReturn();

        String token = com.jayway.jsonpath.JsonPath.read(result.getResponse().getContentAsString(), "$.accessToken");
        mockMvc.perform(get("/api/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.displayName").value("Study Partner"))
                .andExpect(jsonPath("$.email").doesNotExist());
    }

    @Test
    void loginRejectsIncorrectPasswordAndProtectedEndpointsRejectAnonymousRequests() throws Exception {
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"missing@example.test","password":"not-a-valid-password"}
                                """))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/me"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void registrationValidatesPasswordLength() throws Exception {
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"short@example.test","password":"short","displayName":"Student"}
                                """))
                .andExpect(status().isBadRequest());
    }

    @Test
    void iceServerConfigurationRequiresAuthentication() throws Exception {
        String token = register("calls-" + System.nanoTime() + "@example.test", "Call Student");
        mockMvc.perform(get("/api/calls/ice-servers").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.iceServers[0].urls[0]").value("stun:stun.l.google.com:19302"))
                .andExpect(jsonPath("$.iceServers[0].username").doesNotExist());
        mockMvc.perform(get("/api/calls/ice-servers"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void profileUpdatesArePrivateAndUsernameSearchDoesNotRevealEmail() throws Exception {
        String suffix = Long.toString(System.nanoTime());
        String firstToken = register("first-" + suffix + "@example.test", "First Student");
        String secondToken = register("second-" + suffix + "@example.test", "Private Student");
        String secondUsername = com.jayway.jsonpath.JsonPath.read(
                mockMvc.perform(get("/api/me").header("Authorization", "Bearer " + secondToken))
                        .andReturn().getResponse().getContentAsString(),
                "$.username");

        mockMvc.perform(get("/api/users")
                        .param("query", secondUsername)
                        .header("Authorization", "Bearer " + firstToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].username").value(secondUsername))
                .andExpect(jsonPath("$[0].displayName").value(org.hamcrest.Matchers.nullValue()))
                .andExpect(jsonPath("$[0].email").doesNotExist());

        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch("/api/me")
                        .header("Authorization", "Bearer " + secondToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"displayName":"Visible Name","bio":"Study group member","visibility":"PUBLIC"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.displayName").value("Visible Name"));
    }

    private String register(String email, String displayName) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","password":"correct-horse-battery","displayName":"%s"}
                                """.formatted(email, displayName)))
                .andExpect(status().isCreated())
                .andReturn();
        return com.jayway.jsonpath.JsonPath.read(result.getResponse().getContentAsString(), "$.accessToken");
    }
}

package com.studytalk.admin;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.jayway.jsonpath.JsonPath;
import com.studytalk.auth.AuthDtos.RegisterRequest;
import com.studytalk.auth.AuthService;
import com.studytalk.college.CollegeDepartmentRepository;
import com.studytalk.college.CollegeCourseRepository;
import com.studytalk.college.CollegeRepository;
import org.springframework.jdbc.core.JdbcTemplate;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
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
class AdminCollegeIntegrationTest {
    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private CentralAdminRepository centralAdminRepository;

    @Autowired
    private CollegeDepartmentRepository departmentRepository;

    @Autowired
    private CollegeCourseRepository courseRepository;

    @Autowired
    private CollegeRepository collegeRepository;

    @Autowired
    private AuthService authService;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @BeforeEach
    void cleanData() {
        departmentRepository.deleteAll();
        courseRepository.deleteAll();
        collegeRepository.deleteAll();
        centralAdminRepository.deleteAll();
        jdbcTemplate.update("UPDATE central_admin_bootstrap_state SET bootstrap_used = FALSE WHERE id = 1");
    }

    @Test
    void bootstrapRequiresTheSetupKeyAndCanOnlyBeUsedOnce() throws Exception {
        String remoteAddress = "bootstrap-onetime-test";
        mockMvc.perform(post("/api/admin/bootstrap")
                        .with(request -> {
                            request.setRemoteAddr(remoteAddress);
                            return request;
                        })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "setupKey":"wrong-key",
                                  "email":"admin@example.test",
                                  "password":"central-admin-password",
                                  "displayName":"Central Admin"
                                }
                                """))
                .andExpect(status().isForbidden());

        MvcResult bootstrap = mockMvc.perform(post("/api/admin/bootstrap")
                        .with(request -> {
                            request.setRemoteAddr(remoteAddress);
                            return request;
                        })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "setupKey":"test-central-admin-bootstrap-key",
                                  "email":"admin@example.test",
                                  "password":"central-admin-password",
                                  "displayName":"Central Admin"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.admin.email").value("admin@example.test"))
                .andExpect(jsonPath("$.admin.username").value("CENTRAL_ADMIN"))
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andReturn();

        mockMvc.perform(post("/api/admin/bootstrap")
                        .with(request -> {
                            request.setRemoteAddr(remoteAddress);
                            return request;
                        })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "setupKey":"test-central-admin-bootstrap-key",
                                  "email":"other-admin@example.test",
                                  "password":"central-admin-password",
                                  "displayName":"Other Admin"
                                }
                                """))
                .andExpect(status().isConflict());

        mockMvc.perform(post("/api/admin/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"admin@example.test","password":"central-admin-password"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isNotEmpty());

        mockMvc.perform(post("/api/admin/colleges")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"officialName":"Unauthorized College","shortName":"UC","state":"State","city":"City","active":true,"courses":[],"departments":[]}
                                """))
                .andExpect(status().isUnauthorized());

        String token = JsonPath.read(
                bootstrap.getResponse().getContentAsString(), "$.accessToken");
        mockMvc.perform(post("/api/admin/colleges")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"officialName":"Unauthorized College","shortName":"UC","state":"State","city":"City","active":true,"courses":[],"departments":[]}
                                """))
                .andExpect(status().isCreated());

        centralAdminRepository.deleteAll();
        mockMvc.perform(post("/api/admin/bootstrap")
                        .contentType(MediaType.APPLICATION_JSON)
                        .with(request -> {
                            request.setRemoteAddr(remoteAddress);
                            return request;
                        })
                        .content("""
                                {
                                  "setupKey":"test-central-admin-bootstrap-key",
                                  "email":"replacement-admin@example.test",
                                  "password":"central-admin-password",
                                  "displayName":"Replacement Admin"
                                }
                                """))
                .andExpect(status().isConflict());
    }

    @Test
    void centralAdminCanManageAndPublicApiOnlyReturnsActiveColleges() throws Exception {
        String adminToken = bootstrapAdmin();

        MvcResult created = mockMvc.perform(post("/api/admin/colleges")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "officialName":"Central Technical University",
                                  "shortName":"CTU",
                                  "state":"Test State",
                                  "city":"Test City",
                                  "officialWebsite":"https://ctu.example.test",
                                  "active":true,
                                  "courses":[
                                    {"name":"B.Tech","active":true}
                                  ],
                                  "departments":[
                                    {"courseId":null,"name":"Computer Science","active":true}
                                  ]
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.officialName").value("Central Technical University"))
                .andExpect(jsonPath("$.courses[0].name").value("B.Tech"))
                .andExpect(jsonPath("$.departments[0].name").value("Computer Science"))
                .andReturn();
        long collegeId = ((Number) JsonPath.read(
                created.getResponse().getContentAsString(), "$.id")).longValue();

        mockMvc.perform(get("/api/colleges/active"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].officialName").value("Central Technical University"));

        mockMvc.perform(post("/api/admin/colleges/" + collegeId + "/deactivate")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active").value(false));

        mockMvc.perform(get("/api/colleges/active"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));

        mockMvc.perform(post("/api/admin/colleges/" + collegeId + "/activate")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active").value(true));

        mockMvc.perform(patch("/api/admin/colleges/" + collegeId)
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "officialName":"Central University",
                                  "shortName":"CU",
                                  "state":"Updated State",
                                  "city":"Updated City",
                                  "officialWebsite":"https://cu.example.test",
                                  "active":true,
                                  "courses":[{"name":"BCA","active":true}],
                                  "departments":[{"courseId":null,"name":"Information Technology","active":true}]
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.officialName").value("Central University"))
                .andExpect(jsonPath("$.shortName").value("CU"));

        mockMvc.perform(get("/api/admin/colleges")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void studentJwtCannotCreateOrManageColleges() throws Exception {
        String adminToken = bootstrapAdmin();
        var student = authService.register(new RegisterRequest(
                "student-" + System.nanoTime() + "@example.test",
                "student-password-123",
                "Student"));

        mockMvc.perform(post("/api/admin/colleges")
                        .header("Authorization", "Bearer " + student.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"officialName":"Student College","shortName":"SC","state":"State","city":"City","active":true,"courses":[],"departments":[]}
                                """))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/admin/colleges")
                        .header("Authorization", "Bearer " + student.accessToken()))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/admin/colleges")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/me")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isForbidden());
    }

    @Test
    void adminAuthenticationEndpointsAreRateLimited() throws Exception {
        String bootstrapBody = """
                {
                  "setupKey":"wrong-key",
                  "email":"rate-limit-admin@example.test",
                  "password":"central-admin-password",
                  "displayName":"Central Admin"
                }
                """;
        for (int attempt = 0; attempt < 5; attempt++) {
            mockMvc.perform(post("/api/admin/bootstrap")
                            .with(request -> {
                                request.setRemoteAddr("198.51.100.47");
                                return request;
                            })
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(bootstrapBody))
                    .andExpect(status().isForbidden());
        }
        mockMvc.perform(post("/api/admin/bootstrap")
                        .with(request -> {
                            request.setRemoteAddr("198.51.100.47");
                            return request;
                        })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bootstrapBody))
                .andExpect(status().isTooManyRequests());

        String loginBody = """
                {"email":"missing-rate-limit@example.test","password":"incorrect-password"}
                """;
        for (int attempt = 0; attempt < 10; attempt++) {
            mockMvc.perform(post("/api/admin/auth/login")
                            .with(request -> {
                                request.setRemoteAddr("198.51.100.48");
                                return request;
                            })
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(loginBody))
                    .andExpect(status().isUnauthorized());
        }
        mockMvc.perform(post("/api/admin/auth/login")
                        .with(request -> {
                            request.setRemoteAddr("198.51.100.48");
                            return request;
                        })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(loginBody))
                .andExpect(status().isTooManyRequests());
    }

    @Test
    void concurrentBootstrapRequestsCanCreateOnlyOneCentralAdmin() throws Exception {
        CountDownLatch start = new CountDownLatch(1);
        ExecutorService executor = Executors.newFixedThreadPool(2);
        String body = """
                {
                  "setupKey":"test-central-admin-bootstrap-key",
                  "email":"concurrent-admin@example.test",
                  "password":"central-admin-password",
                  "displayName":"Central Admin"
                }
                """;
        try {
            Future<Integer> first = executor.submit(() -> bootstrapAtBarrier(start, "bootstrap-race-1", body));
            Future<Integer> second = executor.submit(() -> bootstrapAtBarrier(start, "bootstrap-race-2", body));
            start.countDown();
            int firstStatus = first.get(10, TimeUnit.SECONDS);
            int secondStatus = second.get(10, TimeUnit.SECONDS);

            assertTrue(
                    (firstStatus == 201 && secondStatus == 409)
                            || (firstStatus == 409 && secondStatus == 201),
                    "Exactly one concurrent bootstrap request should succeed.");
            org.junit.jupiter.api.Assertions.assertEquals(1, centralAdminRepository.count());
        } finally {
            executor.shutdownNow();
        }
    }

    private int bootstrapAtBarrier(CountDownLatch start, String remoteAddress, String body) throws Exception {
        start.await();
        return mockMvc.perform(post("/api/admin/bootstrap")
                        .with(request -> {
                            request.setRemoteAddr(remoteAddress);
                            return request;
                        })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andReturn()
                .getResponse()
                .getStatus();
    }

    private String bootstrapAdmin() throws Exception {
        MvcResult result = mockMvc.perform(post("/api/admin/bootstrap")
                        .with(request -> {
                            request.setRemoteAddr("bootstrap-helper-" + System.nanoTime());
                            return request;
                        })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "setupKey":"test-central-admin-bootstrap-key",
                                  "email":"central-admin@example.test",
                                  "password":"central-admin-password",
                                  "displayName":"Central Admin"
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        return JsonPath.read(result.getResponse().getContentAsString(), "$.accessToken");
    }
}

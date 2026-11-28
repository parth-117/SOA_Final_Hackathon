package com.voltgrid.billing.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.voltgrid.billing.dto.BillingRequest;
import com.voltgrid.billing.dto.BillingUpdateRequest;
import com.voltgrid.billing.dto.PaymentRequest;
import com.voltgrid.billing.dto.SessionCompletedEvent;
import com.voltgrid.billing.entity.PaymentStatus;
import com.voltgrid.billing.repository.BillingRepository;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import javax.crypto.SecretKey;
import java.math.BigDecimal;
import java.util.Date;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class BillingControllerIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private BillingRepository billingRepository;

    @Value("${voltgrid.jwt.secret}")
    private String jwtSecret;

    @BeforeEach
    void cleanDb() {
        billingRepository.deleteAll();
    }

    private String generateToken(Long userId, String role) {
        SecretKey key = Keys.hmacShaKeyFor(Decoders.BASE64.decode(jwtSecret));
        return Jwts.builder()
                .subject("user" + userId + "@voltgrid.io")
                .claim("userId", userId)
                .claim("role", role)
                .issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + 3600000L))
                .signWith(key)
                .compact();
    }

    @Test
    void fullBillingWorkflowAndCrudShouldSucceed() throws Exception {
        String userToken = generateToken(10L, "USER");
        String adminToken = generateToken(1L, "ADMIN");

        SessionCompletedEvent event = new SessionCompletedEvent(501L, 10L, 3L, 20.0, 70.0);
        MvcResult result = mockMvc.perform(post("/api/billings/session-completed")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(event)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.sessionId").value(501))
                .andExpect(jsonPath("$.peakMultiplier").value(1.25))
                .andExpect(jsonPath("$.totalCost").value(8.0))
                .andExpect(jsonPath("$.paymentStatus").value("PENDING"))
                .andReturn();

        JsonNode created = objectMapper.readTree(result.getResponse().getContentAsString());
        long billingId = created.get("billingId").asLong();

        mockMvc.perform(get("/api/billings/user/10")
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].billingId").value(billingId));

        mockMvc.perform(post("/api/billings/" + billingId + "/pay")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new PaymentRequest("CREDIT_CARD"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.paymentStatus").value("PAID"));

        mockMvc.perform(put("/api/billings/" + billingId)
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new BillingUpdateRequest(BigDecimal.valueOf(9.50), PaymentStatus.PAID))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalCost").value(9.5));

        mockMvc.perform(delete("/api/billings/" + billingId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isNoContent());
    }

    @Test
    void unauthorizedAndInvalidRequestsShouldBeRejected() throws Exception {
        mockMvc.perform(get("/api/billings"))
                .andExpect(status().isUnauthorized());

        String userToken = generateToken(10L, "USER");
        mockMvc.perform(post("/api/billings")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new BillingRequest(1L, 10L, 1L, 10.0, 20.0))))
                .andExpect(status().isForbidden());

        String adminToken = generateToken(1L, "ADMIN");
        mockMvc.perform(post("/api/billings")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new BillingRequest(null, 10L, 1L, -5.0, 20.0))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.validationErrors.sessionId").exists())
                .andExpect(jsonPath("$.validationErrors.energyConsumed").exists());
    }
}

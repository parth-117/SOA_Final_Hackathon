package com.voltgrid.session.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.voltgrid.session.client.BillingClient;
import com.voltgrid.session.client.StationClient;
import com.voltgrid.session.dto.EnergyUpdateRequest;
import com.voltgrid.session.dto.GridLoadSummaryResponse;
import com.voltgrid.session.dto.LoadAllocationRequest;
import com.voltgrid.session.dto.PlugInRequest;
import com.voltgrid.session.dto.SessionCompletedEvent;
import com.voltgrid.session.dto.SessionUpdateRequest;
import com.voltgrid.session.dto.StationDetailsResponse;
import com.voltgrid.session.entity.SessionStatus;
import com.voltgrid.session.repository.SessionRepository;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import javax.crypto.SecretKey;
import java.util.Date;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class SessionControllerIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private SessionRepository sessionRepository;

    @MockBean
    private StationClient stationClient;

    @MockBean
    private BillingClient billingClient;

    @Value("${voltgrid.jwt.secret}")
    private String jwtSecret;

    @BeforeEach
    void cleanDb() {
        sessionRepository.deleteAll();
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
    void fullPlugInEnergyAndCompleteWorkflowShouldSucceed() throws Exception {
        String userToken = generateToken(15L, "USER");
        String adminToken = generateToken(1L, "ADMIN");

        StationDetailsResponse station = new StationDetailsResponse(4L, "Austin SuperHub", "AVAILABLE", 150.0, 0.0, 150.0, 0, "CCS2");
        when(stationClient.getStationById(4L)).thenReturn(station);
        when(stationClient.allocateLoad(eq(4L), any(LoadAllocationRequest.class))).thenReturn(station);
        when(stationClient.releaseLoad(eq(4L), any(LoadAllocationRequest.class))).thenReturn(station);
        when(stationClient.getGridLoadSummary()).thenReturn(new GridLoadSummaryResponse(2, 1, 300.0, 120.0, 40.0, "STABLE"));

        MvcResult plugInRes = mockMvc.perform(post("/api/sessions/plug-in")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new PlugInRequest(null, 4L, 60.0))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.userId").value(15))
                .andExpect(jsonPath("$.stationId").value(4))
                .andExpect(jsonPath("$.sessionStatus").value("ACTIVE"))
                .andReturn();

        JsonNode created = objectMapper.readTree(plugInRes.getResponse().getContentAsString());
        long sessionId = created.get("sessionId").asLong();

        mockMvc.perform(patch("/api/sessions/" + sessionId + "/energy")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new EnergyUpdateRequest(18.5))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.energyConsumed").value(18.5));

        mockMvc.perform(post("/api/sessions/" + sessionId + "/complete")
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sessionStatus").value("COMPLETED"));

        verify(billingClient, timeout(2000)).processSessionCompleted(eq("Bearer " + userToken), any(SessionCompletedEvent.class));

        mockMvc.perform(get("/api/sessions/user/15")
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].sessionId").value(sessionId));

        mockMvc.perform(put("/api/sessions/" + sessionId)
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new SessionUpdateRequest(20.0, SessionStatus.COMPLETED))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.energyConsumed").value(20.0));

        mockMvc.perform(delete("/api/sessions/" + sessionId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isNoContent());
    }

    @Test
    void unauthorizedAndInvalidRequestsShouldBeRejected() throws Exception {
        mockMvc.perform(get("/api/sessions"))
                .andExpect(status().isUnauthorized());

        String userToken = generateToken(15L, "USER");
        mockMvc.perform(post("/api/sessions/plug-in")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new PlugInRequest(null, null, -10.0))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.validationErrors.stationId").exists())
                .andExpect(jsonPath("$.validationErrors.requestedPowerKw").exists());
    }
}

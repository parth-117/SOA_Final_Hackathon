package com.voltgrid.station.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.voltgrid.station.dto.LoadAllocationRequest;
import com.voltgrid.station.dto.StationRequest;
import com.voltgrid.station.dto.StationStatusUpdateRequest;
import com.voltgrid.station.entity.ConnectorType;
import com.voltgrid.station.entity.StationStatus;
import com.voltgrid.station.repository.StationRepository;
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
import java.util.Date;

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
class StationControllerIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private StationRepository stationRepository;

    @Value("${voltgrid.jwt.secret}")
    private String jwtSecret;

    @BeforeEach
    void cleanDb() {
        stationRepository.deleteAll();
    }

    private String generateToken(String role) {
        SecretKey key = Keys.hmacShaKeyFor(Decoders.BASE64.decode(jwtSecret));
        return Jwts.builder()
                .subject("tester@voltgrid.io")
                .claim("userId", 1L)
                .claim("role", role)
                .issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + 3600000L))
                .signWith(key)
                .compact();
    }

    @Test
    void fullStationCrudAndGridLoadWorkflowShouldSucceed() throws Exception {
        String adminToken = generateToken("ADMIN");
        StationRequest req = new StationRequest("San Jose Grid Hub 01", StationStatus.AVAILABLE, 150.0, ConnectorType.CCS2);

        MvcResult createResult = mockMvc.perform(post("/api/stations")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.location").value("San Jose Grid Hub 01"))
                .andExpect(jsonPath("$.availablePower").value(150.0))
                .andReturn();

        JsonNode created = objectMapper.readTree(createResult.getResponse().getContentAsString());
        long stationId = created.get("stationId").asLong();

        mockMvc.perform(post("/api/stations/" + stationId + "/allocate-load")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoadAllocationRequest(75.0))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CHARGING"))
                .andExpect(jsonPath("$.activeLoad").value(75.0));

        mockMvc.perform(get("/api/stations/grid-load")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalActiveLoadKw").value(75.0))
                .andExpect(jsonPath("$.gridStabilityStatus").value("STABLE"));

        mockMvc.perform(post("/api/stations/" + stationId + "/release-load")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoadAllocationRequest(75.0))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("AVAILABLE"));

        mockMvc.perform(put("/api/stations/" + stationId)
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new StationRequest("San Jose Hub Updated", StationStatus.AVAILABLE, 200.0, ConnectorType.NACS))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.connectorType").value("NACS"));

        mockMvc.perform(patch("/api/stations/" + stationId + "/status")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new StationStatusUpdateRequest(StationStatus.MAINTENANCE))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("MAINTENANCE"));

        mockMvc.perform(delete("/api/stations/" + stationId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isNoContent());
    }

    @Test
    void regularUserShouldNotCreateStationAndInvalidRequestShouldReturn400() throws Exception {
        String userToken = generateToken("USER");
        StationRequest req = new StationRequest("Unauthorized Hub", StationStatus.AVAILABLE, 100.0, ConnectorType.TYPE2);

        mockMvc.perform(post("/api/stations")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isForbidden());

        String adminToken = generateToken("ADMIN");
        StationRequest invalid = new StationRequest("", StationStatus.AVAILABLE, -50.0, null);
        mockMvc.perform(post("/api/stations")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(invalid)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.validationErrors.location").exists())
                .andExpect(jsonPath("$.validationErrors.powerCapacity").exists());
    }
}

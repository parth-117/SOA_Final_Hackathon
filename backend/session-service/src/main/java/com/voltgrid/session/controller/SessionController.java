package com.voltgrid.session.controller;

import com.voltgrid.session.dto.EnergyUpdateRequest;
import com.voltgrid.session.dto.PlugInRequest;
import com.voltgrid.session.dto.SessionResponse;
import com.voltgrid.session.dto.SessionUpdateRequest;
import com.voltgrid.session.security.AuthenticatedUser;
import com.voltgrid.session.service.SessionService;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/sessions")
public class SessionController {

    private final SessionService sessionService;

    public SessionController(SessionService sessionService) {
        this.sessionService = sessionService;
    }

    @PostMapping({"/plug-in", ""})
    public ResponseEntity<SessionResponse> plugIn(
            @Valid @RequestBody PlugInRequest request,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResponseEntity.status(HttpStatus.CREATED).body(sessionService.plugIn(request, currentUser));
    }

    @PatchMapping("/{sessionId}/energy")
    public ResponseEntity<SessionResponse> updateEnergyConsumption(
            @PathVariable Long sessionId,
            @Valid @RequestBody EnergyUpdateRequest request,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResponseEntity.ok(sessionService.updateEnergyConsumption(sessionId, request, currentUser));
    }

    @PostMapping({"/{sessionId}/complete", "/{sessionId}/plug-out"})
    public ResponseEntity<SessionResponse> completeSession(
            @PathVariable Long sessionId,
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorizationHeader) {
        return ResponseEntity.ok(sessionService.completeSession(sessionId, currentUser, authorizationHeader));
    }

    @PostMapping("/{sessionId}/cancel")
    public ResponseEntity<SessionResponse> cancelSession(
            @PathVariable Long sessionId,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResponseEntity.ok(sessionService.cancelSession(sessionId, currentUser));
    }

    @GetMapping
    public ResponseEntity<List<SessionResponse>> getSessions(@AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResponseEntity.ok(sessionService.getSessions(currentUser));
    }

    @GetMapping("/{sessionId}")
    public ResponseEntity<SessionResponse> getSessionById(
            @PathVariable Long sessionId,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResponseEntity.ok(sessionService.getSessionById(sessionId, currentUser));
    }

    @GetMapping("/user/{userId}")
    public ResponseEntity<List<SessionResponse>> getSessionsByUserId(
            @PathVariable Long userId,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResponseEntity.ok(sessionService.getSessionsByUserId(userId, currentUser));
    }

    @GetMapping("/station/{stationId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'OPERATOR')")
    public ResponseEntity<List<SessionResponse>> getSessionsByStationId(@PathVariable Long stationId) {
        return ResponseEntity.ok(sessionService.getSessionsByStationId(stationId));
    }

    @PutMapping("/{sessionId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'OPERATOR')")
    public ResponseEntity<SessionResponse> updateSession(
            @PathVariable Long sessionId,
            @Valid @RequestBody SessionUpdateRequest request) {
        return ResponseEntity.ok(sessionService.updateSession(sessionId, request));
    }

    @DeleteMapping("/{sessionId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'OPERATOR')")
    public ResponseEntity<Void> deleteSession(@PathVariable Long sessionId) {
        sessionService.deleteSession(sessionId);
        return ResponseEntity.noContent().build();
    }
}

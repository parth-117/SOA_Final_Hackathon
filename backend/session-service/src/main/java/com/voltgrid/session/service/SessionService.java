package com.voltgrid.session.service;

import com.voltgrid.session.client.StationClient;
import com.voltgrid.session.dto.EnergyUpdateRequest;
import com.voltgrid.session.dto.GridLoadSummaryResponse;
import com.voltgrid.session.dto.LoadAllocationRequest;
import com.voltgrid.session.dto.PlugInRequest;
import com.voltgrid.session.dto.SessionCompletedEvent;
import com.voltgrid.session.dto.SessionResponse;
import com.voltgrid.session.dto.SessionUpdateRequest;
import com.voltgrid.session.dto.StationDetailsResponse;
import com.voltgrid.session.entity.ChargingSession;
import com.voltgrid.session.entity.SessionStatus;
import com.voltgrid.session.event.SessionCompletedNotification;
import com.voltgrid.session.exception.InvalidSessionStateException;
import com.voltgrid.session.exception.ResourceNotFoundException;
import com.voltgrid.session.repository.SessionRepository;
import com.voltgrid.session.security.AuthenticatedUser;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class SessionService {

    private static final Logger log = LoggerFactory.getLogger(SessionService.class);
    private static final double DEFAULT_POWER_KW = 50.0;

    private final SessionRepository sessionRepository;
    private final StationClient stationClient;
    private final ApplicationEventPublisher eventPublisher;

    public SessionService(SessionRepository sessionRepository,
                          StationClient stationClient,
                          ApplicationEventPublisher eventPublisher) {
        this.sessionRepository = sessionRepository;
        this.stationClient = stationClient;
        this.eventPublisher = eventPublisher;
    }

    @Transactional
    public SessionResponse plugIn(PlugInRequest request, AuthenticatedUser currentUser) {
        Long targetUserId = resolveTargetUserId(request.userId(), currentUser);

        StationDetailsResponse station = stationClient.getStationById(request.stationId());
        double powerToAllocate = request.requestedPowerKw() != null
                ? request.requestedPowerKw()
                : Math.min(DEFAULT_POWER_KW, station.availablePower() != null && station.availablePower() > 0
                ? station.availablePower()
                : DEFAULT_POWER_KW);

        stationClient.allocateLoad(request.stationId(), new LoadAllocationRequest(powerToAllocate));

        try {
            ChargingSession session = new ChargingSession();
            session.setUserId(targetUserId);
            session.setStationId(request.stationId());
            session.setEnergyConsumed(0.0);
            session.setPowerAllocatedKw(powerToAllocate);
            session.setSessionStatus(SessionStatus.ACTIVE);
            return toResponse(sessionRepository.save(session));
        } catch (RuntimeException ex) {
            try {
                stationClient.releaseLoad(request.stationId(), new LoadAllocationRequest(powerToAllocate));
            } catch (Exception releaseEx) {
                log.warn("Failed to compensate station load release after session creation error: {}", releaseEx.getMessage());
            }
            throw ex;
        }
    }

    @Transactional
    public SessionResponse updateEnergyConsumption(Long sessionId, EnergyUpdateRequest request, AuthenticatedUser currentUser) {
        ChargingSession session = findOrThrow(sessionId);
        ensureOwnerOrStaff(session.getUserId(), currentUser);

        if (session.getSessionStatus() != SessionStatus.ACTIVE) {
            throw new InvalidSessionStateException("Cannot update energy for non-active session " + sessionId);
        }

        double updatedEnergy = Math.round((session.getEnergyConsumed() + request.energyAddedKwh()) * 1000.0) / 1000.0;
        session.setEnergyConsumed(updatedEnergy);
        return toResponse(sessionRepository.save(session));
    }

    @Transactional
    public SessionResponse completeSession(Long sessionId, AuthenticatedUser currentUser, String authorizationHeader) {
        ChargingSession session = findOrThrow(sessionId);
        ensureOwnerOrStaff(session.getUserId(), currentUser);

        if (session.getSessionStatus() != SessionStatus.ACTIVE) {
            throw new InvalidSessionStateException("Session " + sessionId + " is already " + session.getSessionStatus());
        }

        stationClient.releaseLoad(session.getStationId(), new LoadAllocationRequest(session.getPowerAllocatedKw()));

        double gridUtilization = fetchGridUtilizationSafely();
        session.setSessionStatus(SessionStatus.COMPLETED);
        session.setCompletedAt(LocalDateTime.now());
        ChargingSession saved = sessionRepository.save(session);

        SessionCompletedEvent event = new SessionCompletedEvent(
                saved.getSessionId(),
                saved.getUserId(),
                saved.getStationId(),
                saved.getEnergyConsumed(),
                gridUtilization
        );
        eventPublisher.publishEvent(new SessionCompletedNotification(event, authorizationHeader));

        return toResponse(saved);
    }

    @Transactional
    public SessionResponse cancelSession(Long sessionId, AuthenticatedUser currentUser) {
        ChargingSession session = findOrThrow(sessionId);
        ensureOwnerOrStaff(session.getUserId(), currentUser);

        if (session.getSessionStatus() != SessionStatus.ACTIVE) {
            throw new InvalidSessionStateException("Session " + sessionId + " is already " + session.getSessionStatus());
        }

        stationClient.releaseLoad(session.getStationId(), new LoadAllocationRequest(session.getPowerAllocatedKw()));
        session.setSessionStatus(SessionStatus.CANCELLED);
        session.setCompletedAt(LocalDateTime.now());
        return toResponse(sessionRepository.save(session));
    }

    public List<SessionResponse> getSessions(AuthenticatedUser currentUser) {
        if (isStaff(currentUser)) {
            return sessionRepository.findAll().stream().map(this::toResponse).toList();
        }
        return sessionRepository.findByUserId(currentUser.userId()).stream().map(this::toResponse).toList();
    }

    public SessionResponse getSessionById(Long sessionId, AuthenticatedUser currentUser) {
        ChargingSession session = findOrThrow(sessionId);
        ensureOwnerOrStaff(session.getUserId(), currentUser);
        return toResponse(session);
    }

    public List<SessionResponse> getSessionsByUserId(Long userId, AuthenticatedUser currentUser) {
        ensureOwnerOrStaff(userId, currentUser);
        return sessionRepository.findByUserId(userId).stream().map(this::toResponse).toList();
    }

    public List<SessionResponse> getSessionsByStationId(Long stationId) {
        return sessionRepository.findByStationId(stationId).stream().map(this::toResponse).toList();
    }

    @Transactional
    public SessionResponse updateSession(Long sessionId, SessionUpdateRequest request) {
        ChargingSession session = findOrThrow(sessionId);
        if (request.energyConsumed() != null) {
            session.setEnergyConsumed(request.energyConsumed());
        }
        if (request.sessionStatus() != null) {
            session.setSessionStatus(request.sessionStatus());
            if (request.sessionStatus() != SessionStatus.ACTIVE && session.getCompletedAt() == null) {
                session.setCompletedAt(LocalDateTime.now());
            }
        }
        return toResponse(sessionRepository.save(session));
    }

    @Transactional
    public void deleteSession(Long sessionId) {
        ChargingSession session = findOrThrow(sessionId);
        if (session.getSessionStatus() == SessionStatus.ACTIVE) {
            throw new InvalidSessionStateException("Cannot delete an active charging session; complete or cancel it first");
        }
        sessionRepository.delete(session);
    }

    private double fetchGridUtilizationSafely() {
        try {
            GridLoadSummaryResponse summary = stationClient.getGridLoadSummary();
            return summary != null ? summary.utilizationPercent() : 0.0;
        } catch (Exception ex) {
            log.warn("Unable to fetch grid utilization from station-service, defaulting to 0.0%: {}", ex.getMessage());
            return 0.0;
        }
    }

    private Long resolveTargetUserId(Long requestedUserId, AuthenticatedUser currentUser) {
        if (currentUser == null) {
            throw new AccessDeniedException("Missing authenticated user");
        }
        if (requestedUserId == null) {
            if (currentUser.userId() == null) {
                throw new IllegalArgumentException("User ID is required when missing from JWT token");
            }
            return currentUser.userId();
        }
        if (!isStaff(currentUser) && !requestedUserId.equals(currentUser.userId())) {
            throw new AccessDeniedException("Cannot start a charging session for another user");
        }
        return requestedUserId;
    }

    private void ensureOwnerOrStaff(Long targetUserId, AuthenticatedUser currentUser) {
        if (currentUser == null) {
            throw new AccessDeniedException("Missing authenticated user");
        }
        if (isStaff(currentUser)) {
            return;
        }
        if (targetUserId == null || !targetUserId.equals(currentUser.userId())) {
            throw new AccessDeniedException("You are not authorized to access or modify this session");
        }
    }

    private boolean isStaff(AuthenticatedUser currentUser) {
        return currentUser != null && ("ADMIN".equals(currentUser.role()) || "OPERATOR".equals(currentUser.role()));
    }

    private ChargingSession findOrThrow(Long sessionId) {
        return sessionRepository.findById(sessionId)
                .orElseThrow(() -> new ResourceNotFoundException("Charging session not found with id: " + sessionId));
    }

    private SessionResponse toResponse(ChargingSession s) {
        return new SessionResponse(
                s.getSessionId(),
                s.getUserId(),
                s.getStationId(),
                s.getEnergyConsumed(),
                s.getPowerAllocatedKw(),
                s.getSessionStatus(),
                s.getCreatedAt(),
                s.getUpdatedAt(),
                s.getCompletedAt()
        );
    }
}

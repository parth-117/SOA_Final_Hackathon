package com.voltgrid.session.service;

import com.voltgrid.session.client.StationClient;
import com.voltgrid.session.dto.EnergyUpdateRequest;
import com.voltgrid.session.dto.GridLoadSummaryResponse;
import com.voltgrid.session.dto.LoadAllocationRequest;
import com.voltgrid.session.dto.PlugInRequest;
import com.voltgrid.session.dto.SessionResponse;
import com.voltgrid.session.dto.StationDetailsResponse;
import com.voltgrid.session.entity.ChargingSession;
import com.voltgrid.session.entity.SessionStatus;
import com.voltgrid.session.event.SessionCompletedNotification;
import com.voltgrid.session.exception.InvalidSessionStateException;
import com.voltgrid.session.repository.SessionRepository;
import com.voltgrid.session.security.AuthenticatedUser;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class SessionServiceTest {

    @Mock
    private SessionRepository sessionRepository;

    @Mock
    private StationClient stationClient;

    @Mock
    private ApplicationEventPublisher eventPublisher;

    private SessionService sessionService;

    @BeforeEach
    void setUp() {
        sessionService = new SessionService(sessionRepository, stationClient, eventPublisher);
    }

    @Test
    void plugInShouldAllocateStationLoadAndCreateActiveSession() {
        AuthenticatedUser user = new AuthenticatedUser(10L, "driver@voltgrid.io", "USER");
        StationDetailsResponse station = new StationDetailsResponse(2L, "Hub A", "AVAILABLE", 150.0, 0.0, 150.0, 0, "CCS2");

        when(stationClient.getStationById(2L)).thenReturn(station);
        when(stationClient.allocateLoad(eq(2L), any(LoadAllocationRequest.class))).thenReturn(station);
        when(sessionRepository.save(any(ChargingSession.class))).thenAnswer(inv -> {
            ChargingSession s = inv.getArgument(0);
            s.setSessionId(100L);
            return s;
        });

        SessionResponse response = sessionService.plugIn(new PlugInRequest(null, 2L, 50.0), user);

        assertThat(response.sessionId()).isEqualTo(100L);
        assertThat(response.userId()).isEqualTo(10L);
        assertThat(response.sessionStatus()).isEqualTo(SessionStatus.ACTIVE);
        assertThat(response.powerAllocatedKw()).isEqualTo(50.0);
        verify(stationClient).allocateLoad(eq(2L), eq(new LoadAllocationRequest(50.0)));
    }

    @Test
    void completeSessionShouldReleaseLoadAndPublishAsyncBillingEvent() {
        AuthenticatedUser user = new AuthenticatedUser(10L, "driver@voltgrid.io", "USER");
        ChargingSession active = new ChargingSession();
        active.setSessionId(100L);
        active.setUserId(10L);
        active.setStationId(2L);
        active.setEnergyConsumed(32.5);
        active.setPowerAllocatedKw(50.0);
        active.setSessionStatus(SessionStatus.ACTIVE);

        when(sessionRepository.findById(100L)).thenReturn(Optional.of(active));
        when(stationClient.getGridLoadSummary()).thenReturn(new GridLoadSummaryResponse(4, 2, 400.0, 300.0, 75.0, "HIGH_LOAD"));
        when(sessionRepository.save(any(ChargingSession.class))).thenAnswer(inv -> inv.getArgument(0));

        SessionResponse completed = sessionService.completeSession(100L, user, "Bearer test-jwt");

        assertThat(completed.sessionStatus()).isEqualTo(SessionStatus.COMPLETED);
        verify(stationClient).releaseLoad(2L, new LoadAllocationRequest(50.0));

        ArgumentCaptor<SessionCompletedNotification> eventCaptor = ArgumentCaptor.forClass(SessionCompletedNotification.class);
        verify(eventPublisher).publishEvent(eventCaptor.capture());
        assertThat(eventCaptor.getValue().payload().energyConsumed()).isEqualTo(32.5);
        assertThat(eventCaptor.getValue().payload().gridUtilizationPercent()).isEqualTo(75.0);
    }

    @Test
    void updateEnergyShouldRejectCompletedSession() {
        AuthenticatedUser user = new AuthenticatedUser(10L, "driver@voltgrid.io", "USER");
        ChargingSession completed = new ChargingSession();
        completed.setSessionId(100L);
        completed.setUserId(10L);
        completed.setSessionStatus(SessionStatus.COMPLETED);

        when(sessionRepository.findById(100L)).thenReturn(Optional.of(completed));

        assertThatThrownBy(() -> sessionService.updateEnergyConsumption(100L, new EnergyUpdateRequest(5.0), user))
                .isInstanceOf(InvalidSessionStateException.class);
    }
}

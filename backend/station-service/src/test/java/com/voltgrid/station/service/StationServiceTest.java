package com.voltgrid.station.service;

import com.voltgrid.station.dto.LoadAllocationRequest;
import com.voltgrid.station.dto.StationRequest;
import com.voltgrid.station.dto.StationResponse;
import com.voltgrid.station.entity.ChargingStation;
import com.voltgrid.station.entity.ConnectorType;
import com.voltgrid.station.entity.StationStatus;
import com.voltgrid.station.exception.GridCapacityConflictException;
import com.voltgrid.station.repository.StationRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class StationServiceTest {

    @Mock
    private StationRepository stationRepository;

    private StationService stationService;

    @BeforeEach
    void setUp() {
        stationService = new StationService(stationRepository);
    }

    @Test
    void createStationShouldInitializeAvailableWithZeroLoad() {
        when(stationRepository.save(any(ChargingStation.class))).thenAnswer(inv -> {
            ChargingStation s = inv.getArgument(0);
            s.setStationId(10L);
            return s;
        });

        StationResponse res = stationService.createStation(new StationRequest("Austin Hub A", null, 150.0, ConnectorType.CCS2));

        assertThat(res.stationId()).isEqualTo(10L);
        assertThat(res.status()).isEqualTo(StationStatus.AVAILABLE);
        assertThat(res.activeLoad()).isZero();
        assertThat(res.availablePower()).isEqualTo(150.0);
    }

    @Test
    void allocateLoadShouldRejectWhenCapacityExceeded() {
        ChargingStation station = new ChargingStation(1L, "Hub 1", StationStatus.CHARGING, 100.0, ConnectorType.CCS2, 80.0, 1);
        when(stationRepository.findById(1L)).thenReturn(Optional.of(station));

        assertThatThrownBy(() -> stationService.allocateLoad(1L, new LoadAllocationRequest(30.0)))
                .isInstanceOf(GridCapacityConflictException.class);
    }

    @Test
    void releaseLoadShouldRestoreAvailableWhenNoActiveSessionsRemain() {
        ChargingStation station = new ChargingStation(1L, "Hub 1", StationStatus.CHARGING, 100.0, ConnectorType.CCS2, 50.0, 1);
        when(stationRepository.findById(1L)).thenReturn(Optional.of(station));
        when(stationRepository.save(any(ChargingStation.class))).thenAnswer(inv -> inv.getArgument(0));

        StationResponse res = stationService.releaseLoad(1L, new LoadAllocationRequest(50.0));

        assertThat(res.status()).isEqualTo(StationStatus.AVAILABLE);
        assertThat(res.activeLoad()).isZero();
        assertThat(res.activeSessions()).isZero();
    }
}

package com.voltgrid.station.service;

import com.voltgrid.station.dto.GridLoadSummaryResponse;
import com.voltgrid.station.dto.LoadAllocationRequest;
import com.voltgrid.station.dto.StationRequest;
import com.voltgrid.station.dto.StationResponse;
import com.voltgrid.station.entity.ChargingStation;
import com.voltgrid.station.entity.ConnectorType;
import com.voltgrid.station.entity.StationStatus;
import com.voltgrid.station.exception.GridCapacityConflictException;
import com.voltgrid.station.exception.ResourceNotFoundException;
import com.voltgrid.station.repository.StationRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class StationService {

    private final StationRepository stationRepository;

    public StationService(StationRepository stationRepository) {
        this.stationRepository = stationRepository;
    }

    @Transactional
    public StationResponse createStation(StationRequest request) {
        ChargingStation station = new ChargingStation();
        station.setLocation(request.location().trim());
        station.setStatus(request.status() != null ? request.status() : StationStatus.AVAILABLE);
        station.setPowerCapacity(request.powerCapacity());
        station.setConnectorType(request.connectorType());
        station.setActiveLoad(0.0);
        station.setActiveSessions(0);

        return toResponse(stationRepository.save(station));
    }

    public List<StationResponse> getStations(StationStatus status, ConnectorType connectorType, String location) {
        List<ChargingStation> stations;
        if (status != null) {
            stations = stationRepository.findByStatus(status);
        } else if (connectorType != null) {
            stations = stationRepository.findByConnectorType(connectorType);
        } else if (location != null && !location.isBlank()) {
            stations = stationRepository.findByLocationContainingIgnoreCase(location.trim());
        } else {
            stations = stationRepository.findAll();
        }
        return stations.stream().map(this::toResponse).toList();
    }

    public List<StationResponse> getAvailableStations() {
        return stationRepository.findAll().stream()
                .filter(s -> s.getStatus() == StationStatus.AVAILABLE || (s.getStatus() == StationStatus.CHARGING && s.getAvailablePower() > 0))
                .map(this::toResponse)
                .toList();
    }

    public StationResponse getStationById(Long stationId) {
        return toResponse(findOrThrow(stationId));
    }

    @Transactional
    public StationResponse updateStation(Long stationId, StationRequest request) {
        ChargingStation station = findOrThrow(stationId);
        if (request.powerCapacity() < station.getActiveLoad()) {
            throw new GridCapacityConflictException(
                    "Cannot reduce powerCapacity below active load (" + station.getActiveLoad() + " kW)");
        }
        station.setLocation(request.location().trim());
        if (request.status() != null) {
            station.setStatus(request.status());
        }
        station.setPowerCapacity(request.powerCapacity());
        station.setConnectorType(request.connectorType());
        return toResponse(stationRepository.save(station));
    }

    @Transactional
    public StationResponse updateStatus(Long stationId, StationStatus status) {
        ChargingStation station = findOrThrow(stationId);
        if ((status == StationStatus.MAINTENANCE || status == StationStatus.OFFLINE) && station.getActiveSessions() > 0) {
            throw new GridCapacityConflictException("Cannot set station offline/maintenance while sessions are active");
        }
        station.setStatus(status);
        return toResponse(stationRepository.save(station));
    }

    @Transactional
    public void deleteStation(Long stationId) {
        ChargingStation station = findOrThrow(stationId);
        if (station.getActiveSessions() > 0) {
            throw new GridCapacityConflictException("Cannot delete station with active charging sessions");
        }
        stationRepository.delete(station);
    }

    @Transactional
    public StationResponse allocateLoad(Long stationId, LoadAllocationRequest request) {
        ChargingStation station = findOrThrow(stationId);
        if (station.getStatus() == StationStatus.MAINTENANCE || station.getStatus() == StationStatus.OFFLINE) {
            throw new GridCapacityConflictException("Station " + stationId + " is currently " + station.getStatus());
        }

        double projectedLoad = station.getActiveLoad() + request.powerKw();
        if (projectedLoad > station.getPowerCapacity()) {
            throw new GridCapacityConflictException(String.format(
                    "Insufficient station capacity: requested %.2f kW, available %.2f kW",
                    request.powerKw(), station.getAvailablePower()));
        }

        station.setActiveLoad(projectedLoad);
        station.setActiveSessions(station.getActiveSessions() + 1);
        station.setStatus(StationStatus.CHARGING);
        return toResponse(stationRepository.save(station));
    }

    @Transactional
    public StationResponse releaseLoad(Long stationId, LoadAllocationRequest request) {
        ChargingStation station = findOrThrow(stationId);
        double updatedLoad = Math.max(0.0, station.getActiveLoad() - request.powerKw());
        int updatedSessions = Math.max(0, station.getActiveSessions() - 1);

        station.setActiveLoad(updatedLoad);
        station.setActiveSessions(updatedSessions);
        if (updatedSessions == 0 && station.getStatus() == StationStatus.CHARGING) {
            station.setStatus(StationStatus.AVAILABLE);
        }
        return toResponse(stationRepository.save(station));
    }

    public GridLoadSummaryResponse getGridLoadSummary() {
        List<ChargingStation> all = stationRepository.findAll();
        long availableCount = all.stream()
                .filter(s -> s.getStatus() == StationStatus.AVAILABLE)
                .count();
        double totalCapacity = all.stream()
                .filter(s -> s.getStatus() != StationStatus.OFFLINE && s.getStatus() != StationStatus.MAINTENANCE)
                .mapToDouble(ChargingStation::getPowerCapacity)
                .sum();
        double totalActiveLoad = all.stream()
                .mapToDouble(ChargingStation::getActiveLoad)
                .sum();

        double utilization = totalCapacity > 0 ? Math.round((totalActiveLoad / totalCapacity) * 10000.0) / 100.0 : 0.0;
        String stability = utilization >= 85.0 ? "CRITICAL" : (utilization >= 65.0 ? "HIGH_LOAD" : "STABLE");

        return new GridLoadSummaryResponse(
                all.size(),
                availableCount,
                totalCapacity,
                totalActiveLoad,
                utilization,
                stability
        );
    }

    private ChargingStation findOrThrow(Long stationId) {
        return stationRepository.findById(stationId)
                .orElseThrow(() -> new ResourceNotFoundException("Charging station not found with id: " + stationId));
    }

    private StationResponse toResponse(ChargingStation station) {
        return new StationResponse(
                station.getStationId(),
                station.getLocation(),
                station.getStatus(),
                station.getPowerCapacity(),
                station.getActiveLoad(),
                station.getAvailablePower(),
                station.getActiveSessions(),
                station.getConnectorType()
        );
    }
}

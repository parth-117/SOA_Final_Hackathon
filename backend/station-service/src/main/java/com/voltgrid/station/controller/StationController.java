package com.voltgrid.station.controller;

import com.voltgrid.station.dto.GridLoadSummaryResponse;
import com.voltgrid.station.dto.LoadAllocationRequest;
import com.voltgrid.station.dto.StationRequest;
import com.voltgrid.station.dto.StationResponse;
import com.voltgrid.station.dto.StationStatusUpdateRequest;
import com.voltgrid.station.entity.ConnectorType;
import com.voltgrid.station.entity.StationStatus;
import com.voltgrid.station.service.StationService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/stations")
public class StationController {

    private final StationService stationService;

    public StationController(StationService stationService) {
        this.stationService = stationService;
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'OPERATOR')")
    public ResponseEntity<StationResponse> createStation(@Valid @RequestBody StationRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(stationService.createStation(request));
    }

    @GetMapping
    public ResponseEntity<List<StationResponse>> getStations(
            @RequestParam(required = false) StationStatus status,
            @RequestParam(required = false) ConnectorType connectorType,
            @RequestParam(required = false) String location) {
        return ResponseEntity.ok(stationService.getStations(status, connectorType, location));
    }

    @GetMapping("/available")
    public ResponseEntity<List<StationResponse>> getAvailableStations() {
        return ResponseEntity.ok(stationService.getAvailableStations());
    }

    @GetMapping("/grid-load")
    public ResponseEntity<GridLoadSummaryResponse> getGridLoadSummary() {
        return ResponseEntity.ok(stationService.getGridLoadSummary());
    }

    @GetMapping("/{stationId}")
    public ResponseEntity<StationResponse> getStationById(@PathVariable Long stationId) {
        return ResponseEntity.ok(stationService.getStationById(stationId));
    }

    @PutMapping("/{stationId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'OPERATOR')")
    public ResponseEntity<StationResponse> updateStation(
            @PathVariable Long stationId,
            @Valid @RequestBody StationRequest request) {
        return ResponseEntity.ok(stationService.updateStation(stationId, request));
    }

    @PatchMapping("/{stationId}/status")
    @PreAuthorize("hasAnyRole('ADMIN', 'OPERATOR')")
    public ResponseEntity<StationResponse> updateStatus(
            @PathVariable Long stationId,
            @Valid @RequestBody StationStatusUpdateRequest request) {
        return ResponseEntity.ok(stationService.updateStatus(stationId, request.status()));
    }

    @DeleteMapping("/{stationId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'OPERATOR')")
    public ResponseEntity<Void> deleteStation(@PathVariable Long stationId) {
        stationService.deleteStation(stationId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{stationId}/allocate-load")
    public ResponseEntity<StationResponse> allocateLoad(
            @PathVariable Long stationId,
            @Valid @RequestBody LoadAllocationRequest request) {
        return ResponseEntity.ok(stationService.allocateLoad(stationId, request));
    }

    @PostMapping("/{stationId}/release-load")
    public ResponseEntity<StationResponse> releaseLoad(
            @PathVariable Long stationId,
            @Valid @RequestBody LoadAllocationRequest request) {
        return ResponseEntity.ok(stationService.releaseLoad(stationId, request));
    }
}

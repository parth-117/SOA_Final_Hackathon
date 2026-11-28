package com.voltgrid.session.client;

import com.voltgrid.session.dto.GridLoadSummaryResponse;
import com.voltgrid.session.dto.LoadAllocationRequest;
import com.voltgrid.session.dto.StationDetailsResponse;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;

@FeignClient(name = "station-service")
public interface StationClient {

    @GetMapping("/api/stations/{stationId}")
    StationDetailsResponse getStationById(@PathVariable("stationId") Long stationId);

    @GetMapping("/api/stations/grid-load")
    GridLoadSummaryResponse getGridLoadSummary();

    @PostMapping("/api/stations/{stationId}/allocate-load")
    StationDetailsResponse allocateLoad(
            @PathVariable("stationId") Long stationId,
            @RequestBody LoadAllocationRequest request);

    @PostMapping("/api/stations/{stationId}/release-load")
    StationDetailsResponse releaseLoad(
            @PathVariable("stationId") Long stationId,
            @RequestBody LoadAllocationRequest request);
}

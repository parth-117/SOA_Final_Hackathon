package com.voltgrid.station.dto;

public record GridLoadSummaryResponse(
        long totalStations,
        long availableStations,
        double totalCapacityKw,
        double totalActiveLoadKw,
        double utilizationPercent,
        String gridStabilityStatus
) {
}

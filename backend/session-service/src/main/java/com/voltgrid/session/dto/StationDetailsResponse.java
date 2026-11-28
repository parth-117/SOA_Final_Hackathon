package com.voltgrid.session.dto;

public record StationDetailsResponse(
        Long stationId,
        String location,
        String status,
        Double powerCapacity,
        Double activeLoad,
        Double availablePower,
        Integer activeSessions,
        String connectorType
) {
}

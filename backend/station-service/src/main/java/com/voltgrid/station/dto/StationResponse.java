package com.voltgrid.station.dto;

import com.voltgrid.station.entity.ConnectorType;
import com.voltgrid.station.entity.StationStatus;

public record StationResponse(
        Long stationId,
        String location,
        StationStatus status,
        Double powerCapacity,
        Double activeLoad,
        Double availablePower,
        Integer activeSessions,
        ConnectorType connectorType
) {
}

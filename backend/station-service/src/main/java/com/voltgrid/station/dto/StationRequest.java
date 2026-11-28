package com.voltgrid.station.dto;

import com.voltgrid.station.entity.ConnectorType;
import com.voltgrid.station.entity.StationStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record StationRequest(
        @NotBlank(message = "Location is required")
        String location,

        StationStatus status,

        @NotNull(message = "Power capacity is required")
        @Positive(message = "Power capacity must be greater than 0 kW")
        Double powerCapacity,

        @NotNull(message = "Connector type is required")
        ConnectorType connectorType
) {
}

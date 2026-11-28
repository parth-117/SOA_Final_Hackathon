package com.voltgrid.session.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record PlugInRequest(
        Long userId,

        @NotNull(message = "Station ID is required")
        @Positive(message = "Station ID must be positive")
        Long stationId,

        @Positive(message = "Requested power kW must be positive")
        Double requestedPowerKw
) {
}

package com.voltgrid.station.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record LoadAllocationRequest(
        @NotNull(message = "Power kW is required")
        @Positive(message = "Power kW must be positive")
        Double powerKw
) {
}

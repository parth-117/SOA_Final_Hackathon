package com.voltgrid.session.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record EnergyUpdateRequest(
        @NotNull(message = "Energy added (kWh) is required")
        @Positive(message = "Energy added (kWh) must be positive")
        Double energyAddedKwh
) {
}

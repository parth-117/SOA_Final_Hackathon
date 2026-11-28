package com.voltgrid.billing.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

public record SessionCompletedEvent(
        @NotNull(message = "Session ID is required")
        Long sessionId,

        @NotNull(message = "User ID is required")
        Long userId,

        @NotNull(message = "Station ID is required")
        Long stationId,

        @NotNull(message = "Energy consumed is required")
        @PositiveOrZero(message = "Energy consumed cannot be negative")
        Double energyConsumed,

        Double gridUtilizationPercent
) {
}

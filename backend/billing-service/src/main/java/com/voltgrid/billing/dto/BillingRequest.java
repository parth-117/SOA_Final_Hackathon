package com.voltgrid.billing.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

public record BillingRequest(
        @NotNull(message = "Session ID is required")
        Long sessionId,

        Long userId,
        Long stationId,

        @NotNull(message = "Energy consumed is required")
        @PositiveOrZero(message = "Energy consumed cannot be negative")
        Double energyConsumed,

        @PositiveOrZero(message = "Grid utilization percent cannot be negative")
        Double gridUtilizationPercent
) {
}

package com.voltgrid.station.dto;

import com.voltgrid.station.entity.StationStatus;
import jakarta.validation.constraints.NotNull;

public record StationStatusUpdateRequest(
        @NotNull(message = "Status is required")
        StationStatus status
) {
}

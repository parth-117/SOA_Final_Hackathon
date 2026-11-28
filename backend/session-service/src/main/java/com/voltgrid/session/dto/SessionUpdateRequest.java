package com.voltgrid.session.dto;

import com.voltgrid.session.entity.SessionStatus;
import jakarta.validation.constraints.PositiveOrZero;

public record SessionUpdateRequest(
        @PositiveOrZero(message = "Energy consumed cannot be negative")
        Double energyConsumed,

        SessionStatus sessionStatus
) {
}

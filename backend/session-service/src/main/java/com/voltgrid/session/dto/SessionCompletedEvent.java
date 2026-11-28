package com.voltgrid.session.dto;

public record SessionCompletedEvent(
        Long sessionId,
        Long userId,
        Long stationId,
        Double energyConsumed,
        Double gridUtilizationPercent
) {
}

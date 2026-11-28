package com.voltgrid.session.dto;

import com.voltgrid.session.entity.SessionStatus;

import java.time.LocalDateTime;

public record SessionResponse(
        Long sessionId,
        Long userId,
        Long stationId,
        Double energyConsumed,
        Double powerAllocatedKw,
        SessionStatus sessionStatus,
        LocalDateTime createdAt,
        LocalDateTime updatedAt,
        LocalDateTime completedAt
) {
}

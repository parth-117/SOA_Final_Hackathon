package com.voltgrid.session.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record BillingResponse(
        Long billingId,
        Long sessionId,
        Long userId,
        Long stationId,
        Double energyConsumed,
        BigDecimal ratePerKwh,
        BigDecimal peakMultiplier,
        BigDecimal totalCost,
        String paymentStatus,
        LocalDateTime timestamp
) {
}

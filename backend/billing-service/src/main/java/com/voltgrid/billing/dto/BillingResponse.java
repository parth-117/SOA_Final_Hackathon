package com.voltgrid.billing.dto;

import com.voltgrid.billing.entity.PaymentStatus;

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
        PaymentStatus paymentStatus,
        LocalDateTime timestamp
) {
}

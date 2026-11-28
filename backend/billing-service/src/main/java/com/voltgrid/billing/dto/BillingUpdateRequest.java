package com.voltgrid.billing.dto;

import com.voltgrid.billing.entity.PaymentStatus;
import jakarta.validation.constraints.PositiveOrZero;

import java.math.BigDecimal;

public record BillingUpdateRequest(
        @PositiveOrZero(message = "Total cost cannot be negative")
        BigDecimal totalCost,

        PaymentStatus paymentStatus
) {
}

package com.voltgrid.billing.service;

import com.voltgrid.billing.dto.BillingRequest;
import com.voltgrid.billing.dto.BillingResponse;
import com.voltgrid.billing.dto.SessionCompletedEvent;
import com.voltgrid.billing.entity.Billing;
import com.voltgrid.billing.entity.PaymentStatus;
import com.voltgrid.billing.exception.DuplicateBillingException;
import com.voltgrid.billing.repository.BillingRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class BillingServiceTest {

    @Mock
    private BillingRepository repository;

    private BillingService billingService;

    @BeforeEach
    void setUp() {
        billingService = new BillingService(repository, BigDecimal.valueOf(0.32));
    }

    @Test
    void shouldApplyPeakMultiplierWhenGridUtilizationIsHigh() {
        when(repository.findBySessionId(101L)).thenReturn(Optional.empty());
        when(repository.save(any(Billing.class))).thenAnswer(inv -> {
            Billing b = inv.getArgument(0);
            b.setBillingId(1L);
            return b;
        });

        BillingResponse response = billingService.processSessionCompleted(
                new SessionCompletedEvent(101L, 10L, 5L, 25.0, 90.0));

        assertThat(response.peakMultiplier()).isEqualByComparingTo("1.50");
        assertThat(response.totalCost()).isEqualByComparingTo("12.00");
        assertThat(response.paymentStatus()).isEqualTo(PaymentStatus.PENDING);
    }

    @Test
    void shouldReturnExistingBillingWhenSessionCompletedEventIsReplayed() {
        Billing existing = new Billing();
        existing.setBillingId(5L);
        existing.setSessionId(202L);
        existing.setTotalCost(BigDecimal.valueOf(8.00));
        existing.setPaymentStatus(PaymentStatus.PENDING);

        when(repository.findBySessionId(202L)).thenReturn(Optional.of(existing));

        BillingResponse response = billingService.processSessionCompleted(
                new SessionCompletedEvent(202L, 10L, 5L, 25.0, 40.0));

        assertThat(response.billingId()).isEqualTo(5L);
        assertThat(response.totalCost()).isEqualByComparingTo("8.00");
    }

    @Test
    void shouldRejectDuplicateManualBillingCreation() {
        when(repository.findBySessionId(303L)).thenReturn(Optional.of(new Billing()));

        assertThatThrownBy(() -> billingService.createBilling(
                new BillingRequest(303L, 1L, 2L, 15.0, 30.0)))
                .isInstanceOf(DuplicateBillingException.class);
    }

    @Test
    void shouldMarkBillingAsPaid() {
        Billing pending = new Billing();
        pending.setBillingId(9L);
        pending.setSessionId(404L);
        pending.setUserId(1L);
        pending.setTotalCost(BigDecimal.valueOf(10.00));
        pending.setPaymentStatus(PaymentStatus.PENDING);

        when(repository.findById(9L)).thenReturn(Optional.of(pending));
        when(repository.save(any(Billing.class))).thenAnswer(inv -> inv.getArgument(0));

        BillingResponse paid = billingService.payBilling(9L);

        assertThat(paid.paymentStatus()).isEqualTo(PaymentStatus.PAID);
        verify(repository).save(pending);
    }
}

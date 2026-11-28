package com.voltgrid.billing.service;

import com.voltgrid.billing.dto.BillingRequest;
import com.voltgrid.billing.dto.BillingResponse;
import com.voltgrid.billing.dto.BillingUpdateRequest;
import com.voltgrid.billing.dto.SessionCompletedEvent;
import com.voltgrid.billing.entity.Billing;
import com.voltgrid.billing.entity.PaymentStatus;
import com.voltgrid.billing.exception.DuplicateBillingException;
import com.voltgrid.billing.exception.ResourceNotFoundException;
import com.voltgrid.billing.repository.BillingRepository;
import com.voltgrid.billing.security.AuthenticatedUser;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.List;

@Service
public class BillingService {

    private final BillingRepository repository;
    private final BigDecimal baseRatePerKwh;

    public BillingService(
            BillingRepository repository,
            @Value("${voltgrid.pricing.base-rate-per-kwh:0.32}") BigDecimal baseRatePerKwh) {
        this.repository = repository;
        this.baseRatePerKwh = baseRatePerKwh;
    }

    @Transactional
    public BillingResponse createBilling(BillingRequest request) {
        if (repository.findBySessionId(request.sessionId()).isPresent()) {
            throw new DuplicateBillingException("Billing record already exists for session " + request.sessionId());
        }
        Billing created = buildEntity(
                request.sessionId(),
                request.userId(),
                request.stationId(),
                request.energyConsumed(),
                request.gridUtilizationPercent()
        );
        return toDto(repository.save(created));
    }

    @Transactional
    public BillingResponse processSessionCompleted(SessionCompletedEvent event) {
        return repository.findBySessionId(event.sessionId())
                .map(this::toDto)
                .orElseGet(() -> {
                    Billing created = buildEntity(
                            event.sessionId(),
                            event.userId(),
                            event.stationId(),
                            event.energyConsumed(),
                            event.gridUtilizationPercent()
                    );
                    return toDto(repository.save(created));
                });
    }

    public List<BillingResponse> getAllBillings() {
        return repository.findAll().stream().map(this::toDto).toList();
    }

    public BillingResponse getBillingById(Long billingId) {
        return toDto(findOrFail(billingId));
    }

    public BillingResponse getBillingById(Long billingId, AuthenticatedUser currentUser) {
        Billing billing = findOrFail(billingId);
        ensureOwnerOrStaff(billing.getUserId(), currentUser);
        return toDto(billing);
    }

    public BillingResponse getBillingBySessionId(Long sessionId) {
        Billing billing = repository.findBySessionId(sessionId)
                .orElseThrow(() -> new ResourceNotFoundException("Billing not found for session " + sessionId));
        return toDto(billing);
    }

    public BillingResponse getBillingBySessionId(Long sessionId, AuthenticatedUser currentUser) {
        Billing billing = repository.findBySessionId(sessionId)
                .orElseThrow(() -> new ResourceNotFoundException("Billing not found for session " + sessionId));
        ensureOwnerOrStaff(billing.getUserId(), currentUser);
        return toDto(billing);
    }

    public List<BillingResponse> getBillingsByUserId(Long userId) {
        return repository.findByUserId(userId).stream().map(this::toDto).toList();
    }

    public List<BillingResponse> getBillingsByUserId(Long userId, AuthenticatedUser currentUser) {
        ensureOwnerOrStaff(userId, currentUser);
        return repository.findByUserId(userId).stream().map(this::toDto).toList();
    }

    @Transactional
    public BillingResponse payBilling(Long billingId) {
        Billing billing = findOrFail(billingId);
        if (billing.getPaymentStatus() == PaymentStatus.PAID) {
            throw new IllegalStateException("Billing " + billingId + " is already paid");
        }
        billing.setPaymentStatus(PaymentStatus.PAID);
        billing.setTimestamp(LocalDateTime.now());
        return toDto(repository.save(billing));
    }

    @Transactional
    public BillingResponse payBilling(Long billingId, AuthenticatedUser currentUser) {
        Billing billing = findOrFail(billingId);
        ensureOwnerOrStaff(billing.getUserId(), currentUser);
        if (billing.getPaymentStatus() == PaymentStatus.PAID) {
            throw new IllegalStateException("Billing " + billingId + " is already paid");
        }
        billing.setPaymentStatus(PaymentStatus.PAID);
        billing.setTimestamp(LocalDateTime.now());
        return toDto(repository.save(billing));
    }

    @Transactional
    public BillingResponse updateBilling(Long billingId, BillingUpdateRequest request) {
        Billing billing = findOrFail(billingId);
        if (request.totalCost() != null) {
            billing.setTotalCost(request.totalCost().setScale(2, RoundingMode.HALF_UP));
        }
        if (request.paymentStatus() != null) {
            billing.setPaymentStatus(request.paymentStatus());
        }
        return toDto(repository.save(billing));
    }

    @Transactional
    public void deleteBilling(Long billingId) {
        repository.delete(findOrFail(billingId));
    }

    private Billing buildEntity(Long sessionId, Long userId, Long stationId,
                                Double energyConsumed, Double gridUtilizationPercent) {
        BigDecimal multiplier = resolvePeakMultiplier(gridUtilizationPercent);
        BigDecimal kwh = BigDecimal.valueOf(energyConsumed != null ? energyConsumed : 0.0);
        BigDecimal cost = kwh.multiply(baseRatePerKwh).multiply(multiplier).setScale(2, RoundingMode.HALF_UP);

        Billing billing = new Billing();
        billing.setSessionId(sessionId);
        billing.setUserId(userId);
        billing.setStationId(stationId);
        billing.setEnergyConsumed(energyConsumed);
        billing.setRatePerKwh(baseRatePerKwh);
        billing.setPeakMultiplier(multiplier);
        billing.setTotalCost(cost);
        billing.setPaymentStatus(PaymentStatus.PENDING);
        billing.setTimestamp(LocalDateTime.now());
        return billing;
    }

    private BigDecimal resolvePeakMultiplier(Double utilization) {
        if (utilization == null) {
            return BigDecimal.valueOf(1.00);
        }
        if (utilization >= 85.0) {
            return BigDecimal.valueOf(1.50);
        }
        if (utilization >= 65.0) {
            return BigDecimal.valueOf(1.25);
        }
        return BigDecimal.valueOf(1.00);
    }

    private void ensureOwnerOrStaff(Long targetUserId, AuthenticatedUser currentUser) {
        if (currentUser == null) {
            throw new AccessDeniedException("Missing authenticated user");
        }
        if ("ADMIN".equals(currentUser.role()) || "OPERATOR".equals(currentUser.role())) {
            return;
        }
        if (targetUserId == null || !targetUserId.equals(currentUser.userId())) {
            throw new AccessDeniedException("You are not authorized to access or pay this billing record");
        }
    }

    private Billing findOrFail(Long billingId) {
        return repository.findById(billingId)
                .orElseThrow(() -> new ResourceNotFoundException("Billing not found with id " + billingId));
    }

    private BillingResponse toDto(Billing b) {
        return new BillingResponse(
                b.getBillingId(),
                b.getSessionId(),
                b.getUserId(),
                b.getStationId(),
                b.getEnergyConsumed(),
                b.getRatePerKwh(),
                b.getPeakMultiplier(),
                b.getTotalCost(),
                b.getPaymentStatus(),
                b.getTimestamp()
        );
    }
}

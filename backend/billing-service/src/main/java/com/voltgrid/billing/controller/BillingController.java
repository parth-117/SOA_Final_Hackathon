package com.voltgrid.billing.controller;

import com.voltgrid.billing.dto.BillingRequest;
import com.voltgrid.billing.dto.BillingResponse;
import com.voltgrid.billing.dto.BillingUpdateRequest;
import com.voltgrid.billing.dto.PaymentRequest;
import com.voltgrid.billing.dto.SessionCompletedEvent;
import com.voltgrid.billing.security.AuthenticatedUser;
import com.voltgrid.billing.service.BillingService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/billings")
public class BillingController {

    private final BillingService billingService;

    public BillingController(BillingService billingService) {
        this.billingService = billingService;
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'OPERATOR')")
    public ResponseEntity<BillingResponse> createBilling(@Valid @RequestBody BillingRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(billingService.createBilling(request));
    }

    @PostMapping("/session-completed")
    public ResponseEntity<BillingResponse> processSessionCompleted(
            @Valid @RequestBody SessionCompletedEvent event,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        if (currentUser != null
                && !"ADMIN".equals(currentUser.role())
                && !"OPERATOR".equals(currentUser.role())
                && !event.userId().equals(currentUser.userId())) {
            throw new AccessDeniedException("Cannot generate billing for another user's session");
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(billingService.processSessionCompleted(event));
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'OPERATOR')")
    public ResponseEntity<List<BillingResponse>> getAllBillings() {
        return ResponseEntity.ok(billingService.getAllBillings());
    }

    @GetMapping("/{billingId}")
    public ResponseEntity<BillingResponse> getBillingById(
            @PathVariable Long billingId,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResponseEntity.ok(billingService.getBillingById(billingId, currentUser));
    }

    @GetMapping("/session/{sessionId}")
    public ResponseEntity<BillingResponse> getBillingBySessionId(
            @PathVariable Long sessionId,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResponseEntity.ok(billingService.getBillingBySessionId(sessionId, currentUser));
    }

    @GetMapping("/user/{userId}")
    public ResponseEntity<List<BillingResponse>> getBillingsByUserId(
            @PathVariable Long userId,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResponseEntity.ok(billingService.getBillingsByUserId(userId, currentUser));
    }

    @PostMapping("/{billingId}/pay")
    public ResponseEntity<BillingResponse> payBilling(
            @PathVariable Long billingId,
            @RequestBody(required = false) PaymentRequest paymentRequest,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResponseEntity.ok(billingService.payBilling(billingId, currentUser));
    }

    @PutMapping("/{billingId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'OPERATOR')")
    public ResponseEntity<BillingResponse> updateBilling(
            @PathVariable Long billingId,
            @Valid @RequestBody BillingUpdateRequest request) {
        return ResponseEntity.ok(billingService.updateBilling(billingId, request));
    }

    @DeleteMapping("/{billingId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'OPERATOR')")
    public ResponseEntity<Void> deleteBilling(@PathVariable Long billingId) {
        billingService.deleteBilling(billingId);
        return ResponseEntity.noContent().build();
    }
}

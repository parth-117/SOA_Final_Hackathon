package com.voltgrid.billing.repository;

import com.voltgrid.billing.entity.Billing;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface BillingRepository extends JpaRepository<Billing, Long> {
    Optional<Billing> findBySessionId(Long sessionId);
    List<Billing> findByUserId(Long userId);
}

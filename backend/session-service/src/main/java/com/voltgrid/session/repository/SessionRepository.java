package com.voltgrid.session.repository;

import com.voltgrid.session.entity.ChargingSession;
import com.voltgrid.session.entity.SessionStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface SessionRepository extends JpaRepository<ChargingSession, Long> {
    List<ChargingSession> findByUserId(Long userId);
    List<ChargingSession> findByStationId(Long stationId);
    List<ChargingSession> findBySessionStatus(SessionStatus sessionStatus);
}

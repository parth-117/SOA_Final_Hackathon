package com.voltgrid.station.repository;

import com.voltgrid.station.entity.ChargingStation;
import com.voltgrid.station.entity.ConnectorType;
import com.voltgrid.station.entity.StationStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface StationRepository extends JpaRepository<ChargingStation, Long> {
    List<ChargingStation> findByStatus(StationStatus status);
    List<ChargingStation> findByConnectorType(ConnectorType connectorType);
    List<ChargingStation> findByLocationContainingIgnoreCase(String location);
}

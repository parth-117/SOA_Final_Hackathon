package com.voltgrid.station.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

@Entity
@Table(name = "stations")
public class ChargingStation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "station_id")
    private Long stationId;

    @Column(name = "location", nullable = false, length = 200)
    private String location;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private StationStatus status;

    @Column(name = "power_capacity", nullable = false)
    private Double powerCapacity;

    @Enumerated(EnumType.STRING)
    @Column(name = "connector_type", nullable = false, length = 20)
    private ConnectorType connectorType;

    @Column(name = "active_load", nullable = false)
    private Double activeLoad = 0.0;

    @Column(name = "active_sessions", nullable = false)
    private Integer activeSessions = 0;

    @Version
    private Long version;

    public ChargingStation() {
    }

    public ChargingStation(Long stationId, String location, StationStatus status, Double powerCapacity,
                           ConnectorType connectorType, Double activeLoad, Integer activeSessions) {
        this.stationId = stationId;
        this.location = location;
        this.status = status;
        this.powerCapacity = powerCapacity;
        this.connectorType = connectorType;
        this.activeLoad = activeLoad != null ? activeLoad : 0.0;
        this.activeSessions = activeSessions != null ? activeSessions : 0;
    }

    public Long getStationId() {
        return stationId;
    }

    public void setStationId(Long stationId) {
        this.stationId = stationId;
    }

    public String getLocation() {
        return location;
    }

    public void setLocation(String location) {
        this.location = location;
    }

    public StationStatus getStatus() {
        return status;
    }

    public void setStatus(StationStatus status) {
        this.status = status;
    }

    public Double getPowerCapacity() {
        return powerCapacity;
    }

    public void setPowerCapacity(Double powerCapacity) {
        this.powerCapacity = powerCapacity;
    }

    public ConnectorType getConnectorType() {
        return connectorType;
    }

    public void setConnectorType(ConnectorType connectorType) {
        this.connectorType = connectorType;
    }

    public Double getActiveLoad() {
        return activeLoad;
    }

    public void setActiveLoad(Double activeLoad) {
        this.activeLoad = activeLoad;
    }

    public Integer getActiveSessions() {
        return activeSessions;
    }

    public void setActiveSessions(Integer activeSessions) {
        this.activeSessions = activeSessions;
    }

    public double getAvailablePower() {
        return Math.max(0.0, powerCapacity - activeLoad);
    }
}

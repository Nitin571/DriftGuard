package com.driftguard.domain;

import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.Map;

@Entity
@Table(name = "evidence_samples")
public class EvidenceSampleEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "finding_id", nullable = false)
    private FindingEntity finding;

    @Column(name = "observed_path")
    private String observedPath;

    @Column(name = "observed_status")
    private Integer observedStatus;

    @Column(name = "captured_at")
    private Instant capturedAt;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "redacted_request", columnDefinition = "jsonb")
    private Map<String, Object> redactedRequest;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "redacted_response", columnDefinition = "jsonb")
    private Map<String, Object> redactedResponse;

    @Column(name = "created_at")
    private Instant createdAt = Instant.now();

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public FindingEntity getFinding() { return finding; }
    public void setFinding(FindingEntity finding) { this.finding = finding; }
    public String getObservedPath() { return observedPath; }
    public void setObservedPath(String observedPath) { this.observedPath = observedPath; }
    public Integer getObservedStatus() { return observedStatus; }
    public void setObservedStatus(Integer observedStatus) { this.observedStatus = observedStatus; }
    public Instant getCapturedAt() { return capturedAt; }
    public void setCapturedAt(Instant capturedAt) { this.capturedAt = capturedAt; }
    public Map<String, Object> getRedactedRequest() { return redactedRequest; }
    public void setRedactedRequest(Map<String, Object> redactedRequest) { this.redactedRequest = redactedRequest; }
    public Map<String, Object> getRedactedResponse() { return redactedResponse; }
    public void setRedactedResponse(Map<String, Object> redactedResponse) { this.redactedResponse = redactedResponse; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}

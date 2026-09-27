package com.driftguard.domain;

import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Entity
@Table(name = "reports")
public class ReportEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String name;

    @Column(name = "spec_filename")
    private String specFilename;

    @Column(name = "har_filename")
    private String harFilename;

    @Column(name = "total_operations")
    private Integer totalOperations;

    @Column(name = "total_entries")
    private Integer totalEntries;

    @Column(name = "matched_entries")
    private Integer matchedEntries;

    @Column(name = "unmatched_entries")
    private Integer unmatchedEntries;

    @Column(name = "bodies_unavailable")
    private Integer bodiesUnavailable;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private Map<String, Object> summary;

    @Column(name = "created_at")
    private Instant createdAt = Instant.now();

    @OneToMany(mappedBy = "report", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<FindingEntity> findings = new ArrayList<>();

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getSpecFilename() { return specFilename; }
    public void setSpecFilename(String specFilename) { this.specFilename = specFilename; }
    public String getHarFilename() { return harFilename; }
    public void setHarFilename(String harFilename) { this.harFilename = harFilename; }
    public Integer getTotalOperations() { return totalOperations; }
    public void setTotalOperations(Integer totalOperations) { this.totalOperations = totalOperations; }
    public Integer getTotalEntries() { return totalEntries; }
    public void setTotalEntries(Integer totalEntries) { this.totalEntries = totalEntries; }
    public Integer getMatchedEntries() { return matchedEntries; }
    public void setMatchedEntries(Integer matchedEntries) { this.matchedEntries = matchedEntries; }
    public Integer getUnmatchedEntries() { return unmatchedEntries; }
    public void setUnmatchedEntries(Integer unmatchedEntries) { this.unmatchedEntries = unmatchedEntries; }
    public Integer getBodiesUnavailable() { return bodiesUnavailable; }
    public void setBodiesUnavailable(Integer bodiesUnavailable) { this.bodiesUnavailable = bodiesUnavailable; }
    public Map<String, Object> getSummary() { return summary; }
    public void setSummary(Map<String, Object> summary) { this.summary = summary; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public List<FindingEntity> getFindings() { return findings; }
    public void setFindings(List<FindingEntity> findings) { this.findings = findings; }
}

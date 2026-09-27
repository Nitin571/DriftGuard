package com.driftguard.domain.repository;

import com.driftguard.domain.FindingEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface FindingRepository extends JpaRepository<FindingEntity, Long> {
    // Severity is sorted in the service layer (HIGH > MEDIUM > LOW > INFO is not
    // alphabetical, so a derived-query ORDER BY on the raw column would be wrong).
    List<FindingEntity> findByReportId(Long reportId);
}

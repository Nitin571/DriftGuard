package com.driftguard.service;

import com.driftguard.api.dto.*;
import com.driftguard.domain.EvidenceSampleEntity;
import com.driftguard.domain.FindingEntity;
import com.driftguard.domain.ReportEntity;
import com.driftguard.domain.repository.ReportRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;

@Service
public class ReportService {

    private static final Map<String, Integer> SEVERITY_RANK = Map.of("HIGH", 0, "MEDIUM", 1, "LOW", 2, "INFO", 3);

    private final ReportRepository reportRepository;

    public ReportService(ReportRepository reportRepository) {
        this.reportRepository = reportRepository;
    }

    @Transactional(readOnly = true)
    public List<ReportListItemDto> listReports() {
        return reportRepository.findAll().stream()
                .sorted(Comparator.comparing(ReportEntity::getCreatedAt).reversed())
                .map(r -> new ReportListItemDto(r.getId(), r.getName(), r.getSpecFilename(), r.getHarFilename(),
                        r.getTotalOperations(), r.getTotalEntries(), r.getMatchedEntries(), r.getUnmatchedEntries(),
                        r.getBodiesUnavailable(), r.getSummary(), r.getCreatedAt()))
                .toList();
    }

    @Transactional(readOnly = true)
    public ReportDetailDto getReport(Long id) {
        ReportEntity r = reportRepository.findById(id).orElseThrow(() -> new NoSuchElementException("Report not found: " + id));
        List<FindingDto> findings = r.getFindings().stream()
                .sorted(Comparator.comparing((FindingEntity f) -> SEVERITY_RANK.getOrDefault(f.getSeverity(), 9))
                        .thenComparing(Comparator.comparing(FindingEntity::getCount).reversed()))
                .map(this::toFindingDto)
                .toList();
        return new ReportDetailDto(r.getId(), r.getName(), r.getSpecFilename(), r.getHarFilename(),
                r.getTotalOperations(), r.getTotalEntries(), r.getMatchedEntries(), r.getUnmatchedEntries(),
                r.getBodiesUnavailable(), r.getSummary(), r.getCreatedAt(), findings);
    }

    @Transactional
    public void deleteReport(Long id) {
        reportRepository.deleteById(id);
    }

    private FindingDto toFindingDto(FindingEntity f) {
        List<EvidenceDto> evidence = f.getEvidenceSamples().stream()
                .map(this::toEvidenceDto)
                .toList();
        return new FindingDto(f.getId(), f.getCategory(), f.getType(), f.getSeverity(), f.getMethod(), f.getPathTemplate(),
                f.getStatusCode(), f.getParamName(), f.getJsonPath(), f.getExpected(), f.getActual(), f.getCount(),
                f.getFirstSeen(), f.getLastSeen(), evidence);
    }

    private EvidenceDto toEvidenceDto(EvidenceSampleEntity e) {
        return new EvidenceDto(e.getId(), e.getObservedPath(), e.getObservedStatus(), e.getCapturedAt(),
                e.getRedactedRequest(), e.getRedactedResponse());
    }
}

package com.driftguard.service;

import com.driftguard.api.dto.AnalyzeRequest;
import com.driftguard.api.dto.AnalyzeResponse;
import com.driftguard.domain.EvidenceSampleEntity;
import com.driftguard.domain.FindingEntity;
import com.driftguard.domain.ReportEntity;
import com.driftguard.domain.repository.ReportRepository;
import com.driftguard.engine.AnalysisPipeline;
import com.driftguard.engine.model.AnalysisResult;
import com.driftguard.engine.model.EngineFinding;
import com.driftguard.engine.model.EvidenceSnapshot;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Map;

/** Orchestrates: run the pure engine pipeline, then persist the aggregated, redacted result. */
@Service
public class AnalysisService {

    private final ReportRepository reportRepository;
    private final ObjectMapper objectMapper;

    public AnalysisService(ReportRepository reportRepository, ObjectMapper objectMapper) {
        this.reportRepository = reportRepository;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public AnalyzeResponse analyze(AnalyzeRequest request) {
        AnalysisResult result = AnalysisPipeline.run(
                request.specText(), request.specFilename(), request.harText(), request.harFilename());

        ReportEntity report = new ReportEntity();
        report.setName(request.reportName() != null && !request.reportName().isBlank()
                ? request.reportName() : "Report — " + Instant.now());
        report.setSpecFilename(request.specFilename());
        report.setHarFilename(request.harFilename());
        report.setTotalOperations(result.summary().totalOperations());
        report.setTotalEntries(result.summary().totalEntries());
        report.setMatchedEntries(result.summary().matchedEntries());
        report.setUnmatchedEntries(result.summary().unmatchedEntries());
        report.setBodiesUnavailable(result.summary().bodiesUnavailable());
        report.setSummary(objectMapper.convertValue(result.summary(), Map.class));

        for (EngineFinding f : result.findings()) {
            FindingEntity fe = new FindingEntity();
            fe.setReport(report);
            fe.setCategory(f.category());
            fe.setType(f.type());
            fe.setSeverity(f.severity());
            fe.setMethod(f.method());
            fe.setPathTemplate(f.pathTemplate());
            fe.setStatusCode(f.statusCode());
            fe.setParamName(f.paramName());
            fe.setJsonPath(f.jsonPath());
            fe.setExpected(f.expected());
            fe.setActual(f.actual());
            fe.setCount(f.count());
            fe.setFirstSeen(parseInstant(f.firstSeen()));
            fe.setLastSeen(parseInstant(f.lastSeen()));

            for (EvidenceSnapshot ev : f.evidence()) {
                EvidenceSampleEntity ese = new EvidenceSampleEntity();
                ese.setFinding(fe);
                ese.setObservedPath(ev.observedPath());
                ese.setObservedStatus(ev.observedStatus());
                ese.setCapturedAt(parseInstant(ev.capturedAt()));
                ese.setRedactedRequest(objectMapper.convertValue(ev.request(), Map.class));
                ese.setRedactedResponse(objectMapper.convertValue(ev.response(), Map.class));
                fe.getEvidenceSamples().add(ese);
            }
            report.getFindings().add(fe);
        }

        ReportEntity saved = reportRepository.save(report);
        return new AnalyzeResponse(saved.getId(), result.summary());
    }

    private static Instant parseInstant(String iso) {
        if (iso == null) return null;
        try {
            return Instant.parse(iso);
        } catch (Exception e) {
            return null;
        }
    }
}

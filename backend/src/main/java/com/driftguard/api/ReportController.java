package com.driftguard.api;

import com.driftguard.api.dto.ReportDetailDto;
import com.driftguard.api.dto.ReportListItemDto;
import com.driftguard.service.ReportService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/reports")
@CrossOrigin(origins = "*")
public class ReportController {

    private final ReportService reportService;

    public ReportController(ReportService reportService) {
        this.reportService = reportService;
    }

    @GetMapping
    public List<ReportListItemDto> list() {
        return reportService.listReports();
    }

    @GetMapping("/{id}")
    public ReportDetailDto get(@PathVariable Long id) {
        return reportService.getReport(id);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        reportService.deleteReport(id);
        return ResponseEntity.noContent().build();
    }
}

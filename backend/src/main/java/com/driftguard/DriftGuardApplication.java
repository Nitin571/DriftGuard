package com.driftguard;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * DriftGuard — API Contract Drift Detector.
 *
 * Single-user, local-first MVP (see backend/README.md "Limitations" before any
 * public deployment: there is no authentication or per-user ownership yet).
 */
@SpringBootApplication
public class DriftGuardApplication {
    public static void main(String[] args) {
        SpringApplication.run(DriftGuardApplication.class, args);
    }
}

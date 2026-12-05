package patient_service.controller;

import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import patient_service.entity.Concern;
import patient_service.service.ConcernService;

@RestController
@RequestMapping("/patients/{patientId}/concerns")
public class ConcernController {

    private final ConcernService concernService;

    public ConcernController(ConcernService concernService) {
        this.concernService = concernService;
    }

    /**
     * CAREGIVER or GUARDIAN may report a concern.
     * Body: { "type": "MOOD_CHANGE", "note": "optional text" }
     */
    @PostMapping
    public ResponseEntity<?> reportConcern(@PathVariable String patientId,
                                           @RequestBody Map<String, String> body,
                                           Authentication authentication) {

        String type       = body.get("type");
        String note       = body.getOrDefault("note", "");
        String reportedBy = authentication.getName();

        if (type == null || type.isBlank()) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body("type is required");
        }

        Optional<Concern> saved = concernService.reportConcern(patientId, type, note, reportedBy);
        if (saved.isEmpty()) {
            // Either invalid type or patient not found
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                                 .body("Invalid type or patient not found");
        }

        return ResponseEntity.status(HttpStatus.CREATED).body(saved.get());
    }

    /** CAREGIVER or GUARDIAN may list concerns for a patient. */
    @GetMapping
    public List<Concern> getConcerns(@PathVariable String patientId) {
        return concernService.getConcerns(patientId);
    }

    /**
     * GUARDIAN only. Marks one concern as REVIEWED.
     * Clears the patient's hasActiveConcern flag when no OPEN concerns remain.
     */
    @PutMapping("/{id}/review")
    public ResponseEntity<?> reviewConcern(@PathVariable String patientId,
                                           @PathVariable Long id,
                                           Authentication authentication) {

        boolean isGuardian = authentication.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_GUARDIAN"));

        if (!isGuardian) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                                 .body("Only a GUARDIAN can mark concerns as reviewed");
        }

        Optional<Concern> reviewed = concernService.reviewConcern(id, patientId);
        if (reviewed.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body("Concern not found");
        }

        return ResponseEntity.ok(reviewed.get());
    }
}

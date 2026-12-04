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

import patient_service.entity.Patient;
import patient_service.service.PatientService;

@RestController
@RequestMapping("/patients")
public class PatientController {

    private final PatientService patientService;

    public PatientController(PatientService patientService) {
        this.patientService = patientService;
    }

    /**
     * GUARDIAN  → all patients.
     * CAREGIVER → only patients assigned to them.
     */
    @GetMapping
    public List<Patient> getAllPatients(Authentication authentication) {
        String role  = getRole(authentication);
        String email = authentication.getName();
        return patientService.getAllPatients(role, email);
    }

    /**
     * GUARDIAN  → any patient.
     * CAREGIVER → only if assigned to them; otherwise 404.
     */
    @GetMapping("/{patientId}")
    public ResponseEntity<?> getPatient(@PathVariable String patientId,
                                        Authentication authentication) {
        String role  = getRole(authentication);
        String email = authentication.getName();
        Optional<Patient> patient = patientService.getPatientByPatientId(patientId, role, email);
        if (patient.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body("Patient not found");
        }
        return ResponseEntity.ok(patient.get());
    }

    /**
     * GUARDIAN only. Returns 403 for CAREGIVER, 409 on duplicate patientId.
     */
    @PostMapping
    public ResponseEntity<?> addPatient(@RequestBody Patient patient,
                                        Authentication authentication) {
        if (!isGuardian(authentication)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                                 .body("Only a GUARDIAN can add patients");
        }
        Optional<Patient> saved = patientService.addPatient(patient);
        if (saved.isEmpty()) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                                 .body("A patient with that ID already exists");
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(saved.get());
    }

    /**
     * GUARDIAN only. Assigns (or reassigns) a caregiver to a patient.
     * Body: { "email": "caregiver@example.com" }
     */
    @PutMapping("/{patientId}/caregiver")
    public ResponseEntity<?> updateCaregiver(@PathVariable String patientId,
                                             @RequestBody Map<String, String> body,
                                             Authentication authentication) {
        if (!isGuardian(authentication)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                                 .body("Only a GUARDIAN can assign caregivers");
        }

        String caregiverEmail = body.get("email");
        if (caregiverEmail == null || caregiverEmail.isBlank()) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                                 .body("email is required");
        }

        Optional<Patient> updated = patientService.updateCaregiver(patientId, caregiverEmail);
        if (updated.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body("Patient not found");
        }
        return ResponseEntity.ok(updated.get());
    }

    // ── helpers ──────────────────────────────────────────────────────────────

    private boolean isGuardian(Authentication auth) {
        return auth.getAuthorities().stream()
                   .anyMatch(a -> a.getAuthority().equals("ROLE_GUARDIAN"));
    }

    /** Returns "GUARDIAN" or "CAREGIVER" from the authority list. */
    private String getRole(Authentication auth) {
        return isGuardian(auth) ? "GUARDIAN" : "CAREGIVER";
    }
}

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
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import patient_service.entity.Medicine;
import patient_service.service.MedicineService;

@RestController
@RequestMapping("/patients/{patientId}/medicines")
public class MedicineController {

    private final MedicineService medicineService;

    public MedicineController(MedicineService medicineService) {
        this.medicineService = medicineService;
    }

    /** CAREGIVER or GUARDIAN — list all medicines with takenToday flag. */
    @GetMapping
    public List<Medicine> getMedicines(@PathVariable String patientId) {
        return medicineService.getMedicines(patientId);
    }

    /**
     * GUARDIAN only — add a medicine.
     * Body: { "name": "Aspirin", "dosage": "100mg", "timeOfDay": "MORNING" }
     */
    @PostMapping
    public ResponseEntity<?> addMedicine(@PathVariable String patientId,
                                         @RequestBody Map<String, String> body,
                                         Authentication authentication) {
        if (!isGuardian(authentication)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                                 .body("Only a GUARDIAN can add medicines");
        }

        String name      = body.get("name");
        String dosage    = body.getOrDefault("dosage", "");
        String timeOfDay = body.get("timeOfDay");

        if (name == null || name.isBlank() || timeOfDay == null || timeOfDay.isBlank()) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                                 .body("name and timeOfDay are required");
        }

        Optional<Medicine> saved = medicineService.addMedicine(patientId, name, dosage, timeOfDay);
        if (saved.isEmpty()) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                                 .body("Invalid timeOfDay or patient not found");
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(saved.get());
    }

    /**
     * CAREGIVER or GUARDIAN — mark a medicine as taken today.
     * No request body needed.
     */
    @PostMapping("/{id}/taken")
    public ResponseEntity<?> markTaken(@PathVariable String patientId,
                                       @PathVariable Long id) {
        Optional<Medicine> updated = medicineService.markTaken(id);
        if (updated.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body("Medicine not found");
        }
        return ResponseEntity.ok(updated.get());
    }

    // ── helper ────────────────────────────────────────────────────────────────

    private boolean isGuardian(Authentication auth) {
        return auth.getAuthorities().stream()
                   .anyMatch(a -> a.getAuthority().equals("ROLE_GUARDIAN"));
    }
}

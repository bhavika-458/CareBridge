package patient_service.controller;

import java.time.LocalDateTime;
import java.time.format.DateTimeParseException;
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

import patient_service.entity.Appointment;
import patient_service.service.AppointmentService;

@RestController
@RequestMapping("/patients/{patientId}/appointments")
public class AppointmentController {

    private final AppointmentService appointmentService;

    public AppointmentController(AppointmentService appointmentService) {
        this.appointmentService = appointmentService;
    }

    /** CAREGIVER or GUARDIAN — upcoming appointments, soonest first. */
    @GetMapping
    public List<Appointment> getAppointments(@PathVariable String patientId) {
        return appointmentService.getUpcoming(patientId);
    }

    /**
     * GUARDIAN only — add an appointment.
     * Body: { "doctorName": "Dr. X", "dateTime": "2026-12-20T10:30:00", "notes": "..." }
     */
    @PostMapping
    public ResponseEntity<?> addAppointment(@PathVariable String patientId,
                                            @RequestBody Map<String, String> body,
                                            Authentication authentication) {
        if (!isGuardian(authentication)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                                 .body("Only a GUARDIAN can add appointments");
        }

        String rawDateTime = body.get("dateTime");
        if (rawDateTime == null || rawDateTime.isBlank()) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                                 .body("dateTime is required (ISO-8601, e.g. 2026-12-20T10:30:00)");
        }

        LocalDateTime dateTime;
        try {
            dateTime = LocalDateTime.parse(rawDateTime);
        } catch (DateTimeParseException e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                                 .body("dateTime must be ISO-8601, e.g. 2026-12-20T10:30:00");
        }

        String doctorName = body.getOrDefault("doctorName", "");
        String notes      = body.getOrDefault("notes", "");

        Optional<Appointment> saved =
                appointmentService.addAppointment(patientId, doctorName, dateTime, notes);

        if (saved.isEmpty()) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                                 .body("Patient not found");
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(saved.get());
    }

    // ── helper ────────────────────────────────────────────────────────────────

    private boolean isGuardian(Authentication auth) {
        return auth.getAuthorities().stream()
                   .anyMatch(a -> a.getAuthority().equals("ROLE_GUARDIAN"));
    }
}

package patient_service.service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import org.springframework.stereotype.Service;

import patient_service.entity.Concern;
import patient_service.entity.Patient;
import patient_service.repository.ConcernRepository;
import patient_service.repository.PatientRepository;

@Service
public class ConcernService {

    private static final Set<String> VALID_TYPES = Set.of(
        "MOOD_CHANGE", "CONFUSION", "MISSED_MEDICINE",
        "TROUBLE_SLEEPING", "NOT_EATING_DRINKING", "FALL_INJURY", "OTHER"
    );

    private final ConcernRepository concernRepository;
    private final PatientRepository patientRepository;

    public ConcernService(ConcernRepository concernRepository,
                          PatientRepository patientRepository) {
        this.concernRepository = concernRepository;
        this.patientRepository = patientRepository;
    }

    /**
     * Saves a new OPEN concern and flips the patient's hasActiveConcern to true.
     * Returns empty if the patientId does not exist or the type is invalid.
     */
    public Optional<Concern> reportConcern(String patientId,
                                           String type,
                                           String note,
                                           String reportedBy) {

        if (!VALID_TYPES.contains(type)) {
            return Optional.empty();
        }

        Optional<Patient> patientOpt = patientRepository.findByPatientId(patientId);
        if (patientOpt.isEmpty()) {
            return Optional.empty();
        }

        // Save the concern
        Concern concern = new Concern();
        concern.setPatientId(patientId);
        concern.setType(type);
        concern.setNote(note == null ? "" : note.trim());
        concern.setReportedBy(reportedBy);
        concern.setCreatedAt(LocalDateTime.now());
        concern.setStatus("OPEN");
        Concern saved = concernRepository.save(concern);

        // Flag the patient
        Patient patient = patientOpt.get();
        patient.setHasActiveConcern(true);
        patientRepository.save(patient);

        return Optional.of(saved);
    }

    /** Returns all concerns for a patient, newest first. */
    public List<Concern> getConcerns(String patientId) {
        return concernRepository.findByPatientIdOrderByCreatedAtDesc(patientId);
    }

    /**
     * Marks a concern as REVIEWED (GUARDIAN only — enforced in controller).
     * If no OPEN concerns remain, sets the patient's hasActiveConcern to false.
     * Returns empty if the concern id does not exist.
     */
    public Optional<Concern> reviewConcern(Long concernId, String patientId) {

        Optional<Concern> opt = concernRepository.findById(concernId);
        if (opt.isEmpty()) {
            return Optional.empty();
        }

        Concern concern = opt.get();
        concern.setStatus("REVIEWED");
        concernRepository.save(concern);

        // Clear the patient flag only when no OPEN concerns remain
        boolean stillOpen = concernRepository
                .existsByPatientIdAndStatus(patientId, "OPEN");

        if (!stillOpen) {
            patientRepository.findByPatientId(patientId).ifPresent(p -> {
                p.setHasActiveConcern(false);
                patientRepository.save(p);
            });
        }

        return Optional.of(concern);
    }
}

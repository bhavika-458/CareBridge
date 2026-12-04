package patient_service.service;

import java.util.List;
import java.util.Optional;

import org.springframework.stereotype.Service;

import patient_service.entity.Patient;
import patient_service.repository.PatientRepository;

@Service
public class PatientService {

    private final PatientRepository patientRepository;

    public PatientService(PatientRepository patientRepository) {
        this.patientRepository = patientRepository;
    }

    /**
     * GUARDIAN  → all patients.
     * CAREGIVER → only patients assigned to their email.
     */
    public List<Patient> getAllPatients(String role, String email) {
        if ("GUARDIAN".equals(role)) {
            return patientRepository.findAll();
        }
        return patientRepository.findAllByAssignedCaregiverEmail(email);
    }

    /**
     * GUARDIAN  → any patient by patientId.
     * CAREGIVER → only if the patient is assigned to their email; otherwise empty (→ 404).
     */
    public Optional<Patient> getPatientByPatientId(String patientId, String role, String email) {
        if ("GUARDIAN".equals(role)) {
            return patientRepository.findByPatientId(patientId);
        }
        return patientRepository.findByPatientIdAndAssignedCaregiverEmail(patientId, email);
    }

    /**
     * Saves a new patient.
     * Returns empty when the patientId already exists (caller returns 409).
     */
    public Optional<Patient> addPatient(Patient patient) {
        if (patientRepository.existsByPatientId(patient.getPatientId())) {
            return Optional.empty();
        }
        return Optional.of(patientRepository.save(patient));
    }

    /**
     * Sets the assignedCaregiverEmail on an existing patient.
     * Returns empty when the patientId does not exist (caller returns 404).
     */
    public Optional<Patient> updateCaregiver(String patientId, String caregiverEmail) {
        Optional<Patient> found = patientRepository.findByPatientId(patientId);
        if (found.isEmpty()) {
            return Optional.empty();
        }
        Patient patient = found.get();
        patient.setAssignedCaregiverEmail(caregiverEmail);
        return Optional.of(patientRepository.save(patient));
    }
}

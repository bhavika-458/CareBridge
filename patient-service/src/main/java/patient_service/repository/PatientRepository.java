package patient_service.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import patient_service.entity.Patient;

import java.util.List;
import java.util.Optional;

public interface PatientRepository extends JpaRepository<Patient, Long> {

    // Used by GET /patients for GUARDIAN (all) and CAREGIVER (filtered)
    List<Patient> findAllByAssignedCaregiverEmail(String email);

    // Used by GET /patients/{patientId}
    Optional<Patient> findByPatientId(String patientId);

    // Used by GET /patients/{patientId} for CAREGIVER — only if assigned to them
    Optional<Patient> findByPatientIdAndAssignedCaregiverEmail(String patientId, String email);

    boolean existsByPatientId(String patientId);
}

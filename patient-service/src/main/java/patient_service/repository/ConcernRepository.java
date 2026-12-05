package patient_service.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import patient_service.entity.Concern;

import java.util.List;

public interface ConcernRepository extends JpaRepository<Concern, Long> {

    /** All concerns for a patient, newest first. */
    List<Concern> findByPatientIdOrderByCreatedAtDesc(String patientId);

    /** Used to decide whether any OPEN concerns remain after a review. */
    boolean existsByPatientIdAndStatus(String patientId, String status);
}

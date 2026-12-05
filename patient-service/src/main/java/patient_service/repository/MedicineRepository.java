package patient_service.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import patient_service.entity.Medicine;

import java.util.List;

public interface MedicineRepository extends JpaRepository<Medicine, Long> {

    /** All medicines for a patient, ordered by time of day. */
    List<Medicine> findByPatientIdOrderByTimeOfDay(String patientId);
}

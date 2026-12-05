package patient_service.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import patient_service.entity.Appointment;

import java.time.LocalDateTime;
import java.util.List;

public interface AppointmentRepository extends JpaRepository<Appointment, Long> {

    /**
     * Returns all appointments for a patient whose dateTime is on or after
     * the given cutoff, ordered soonest first.
     */
    List<Appointment> findByPatientIdAndDateTimeGreaterThanEqualOrderByDateTimeAsc(
            String patientId, LocalDateTime from);
}

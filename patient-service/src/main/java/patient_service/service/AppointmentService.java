package patient_service.service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import org.springframework.stereotype.Service;

import patient_service.entity.Appointment;
import patient_service.repository.AppointmentRepository;
import patient_service.repository.PatientRepository;

@Service
public class AppointmentService {

    private final AppointmentRepository appointmentRepository;
    private final PatientRepository     patientRepository;

    public AppointmentService(AppointmentRepository appointmentRepository,
                              PatientRepository patientRepository) {
        this.appointmentRepository = appointmentRepository;
        this.patientRepository     = patientRepository;
    }

    /**
     * Returns upcoming appointments for the patient (dateTime >= now),
     * soonest first.
     */
    public List<Appointment> getUpcoming(String patientId) {
        return appointmentRepository
                .findByPatientIdAndDateTimeGreaterThanEqualOrderByDateTimeAsc(
                        patientId, LocalDateTime.now());
    }

    /**
     * Saves a new appointment.
     * Returns empty when the patient does not exist or dateTime is null.
     */
    public Optional<Appointment> addAppointment(String patientId,
                                                String doctorName,
                                                LocalDateTime dateTime,
                                                String notes) {
        if (dateTime == null) {
            return Optional.empty();
        }
        if (!patientRepository.existsByPatientId(patientId)) {
            return Optional.empty();
        }

        Appointment appt = new Appointment();
        appt.setPatientId(patientId);
        appt.setDoctorName(doctorName == null ? "" : doctorName.trim());
        appt.setDateTime(dateTime);
        appt.setNotes(notes == null ? "" : notes.trim());
        return Optional.of(appointmentRepository.save(appt));
    }
}

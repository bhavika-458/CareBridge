package patient_service.service;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import org.springframework.stereotype.Service;

import patient_service.entity.Medicine;
import patient_service.repository.MedicineRepository;
import patient_service.repository.PatientRepository;

@Service
public class MedicineService {

    private static final Set<String> VALID_TIMES = Set.of("MORNING", "AFTERNOON", "EVENING");

    private final MedicineRepository medicineRepository;
    private final PatientRepository  patientRepository;

    public MedicineService(MedicineRepository medicineRepository,
                           PatientRepository patientRepository) {
        this.medicineRepository = medicineRepository;
        this.patientRepository  = patientRepository;
    }

    /**
     * Returns all medicines for the patient.
     * Sets the transient takenToday flag on each medicine before returning.
     */
    public List<Medicine> getMedicines(String patientId) {
        List<Medicine> medicines = medicineRepository.findByPatientIdOrderByTimeOfDay(patientId);
        LocalDate today = LocalDate.now();
        medicines.forEach(m -> m.setTakenToday(today.equals(m.getLastTakenDate())));
        return medicines;
    }

    /**
     * Adds a new medicine for a patient.
     * Returns empty when the patient does not exist or timeOfDay is invalid.
     */
    public Optional<Medicine> addMedicine(String patientId,
                                          String name,
                                          String dosage,
                                          String timeOfDay) {

        if (!VALID_TIMES.contains(timeOfDay)) {
            return Optional.empty();
        }
        if (!patientRepository.existsByPatientId(patientId)) {
            return Optional.empty();
        }

        Medicine medicine = new Medicine();
        medicine.setPatientId(patientId);
        medicine.setName(name);
        medicine.setDosage(dosage == null ? "" : dosage.trim());
        medicine.setTimeOfDay(timeOfDay);
        medicine.setLastTakenDate(null);
        return Optional.of(medicineRepository.save(medicine));
    }

    /**
     * Sets lastTakenDate to today for the given medicine id.
     * Returns empty when the medicine does not exist.
     */
    public Optional<Medicine> markTaken(Long medicineId) {
        Optional<Medicine> opt = medicineRepository.findById(medicineId);
        if (opt.isEmpty()) {
            return Optional.empty();
        }
        Medicine medicine = opt.get();
        medicine.setLastTakenDate(LocalDate.now());
        Medicine saved = medicineRepository.save(medicine);
        saved.setTakenToday(true);
        return Optional.of(saved);
    }
}

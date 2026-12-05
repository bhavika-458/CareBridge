package patient_service.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Transient;

import java.time.LocalDate;

@Entity
@Table(name = "medicines")
public class Medicine {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** String patient ID, e.g. SC1026 */
    private String patientId;

    private String name;
    private String dosage;

    /** MORNING, AFTERNOON, or EVENING */
    private String timeOfDay;

    /** Date the medicine was last marked as taken; null if never taken. */
    private LocalDate lastTakenDate;

    /**
     * Not persisted — computed by the service.
     * True when lastTakenDate equals today's date.
     */
    @Transient
    private boolean takenToday;

    public Medicine() {}

    // ── getters & setters ─────────────────────────────────────────────────────

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getPatientId() { return patientId; }
    public void setPatientId(String patientId) { this.patientId = patientId; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getDosage() { return dosage; }
    public void setDosage(String dosage) { this.dosage = dosage; }

    public String getTimeOfDay() { return timeOfDay; }
    public void setTimeOfDay(String timeOfDay) { this.timeOfDay = timeOfDay; }

    public LocalDate getLastTakenDate() { return lastTakenDate; }
    public void setLastTakenDate(LocalDate lastTakenDate) { this.lastTakenDate = lastTakenDate; }

    public boolean isTakenToday() { return takenToday; }
    public void setTakenToday(boolean takenToday) { this.takenToday = takenToday; }
}

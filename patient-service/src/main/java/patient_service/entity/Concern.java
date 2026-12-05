package patient_service.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.LocalDateTime;

@Entity
@Table(name = "concerns")
public class Concern {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** The string patientId (e.g. SC1026), not the database PK. */
    private String patientId;

    /**
     * One of: MOOD_CHANGE, CONFUSION, MISSED_MEDICINE, TROUBLE_SLEEPING,
     *         NOT_EATING_DRINKING, FALL_INJURY, OTHER
     */
    private String type;

    @Column(length = 1000)
    private String note;

    /** Email of the user who filed this concern (taken from the JWT). */
    private String reportedBy;

    private LocalDateTime createdAt;

    /** OPEN or REVIEWED */
    private String status;

    public Concern() {
    }

    // ── getters & setters ─────────────────────────────────────────────────────

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getPatientId() { return patientId; }
    public void setPatientId(String patientId) { this.patientId = patientId; }

    public String getType() { return type; }
    public void setType(String type) { this.type = type; }

    public String getNote() { return note; }
    public void setNote(String note) { this.note = note; }

    public String getReportedBy() { return reportedBy; }
    public void setReportedBy(String reportedBy) { this.reportedBy = reportedBy; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
}

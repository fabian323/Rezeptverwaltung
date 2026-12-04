package at.htl.rezeptverwaltung.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

/** Revisions-/Audit-Protokoll: wer hat wann was geändert. */
@Entity
public class AuditEntry {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    public LocalDateTime createdAt = LocalDateTime.now();
    /** null = systemweit */
    public Long tenantId;
    public String tenantName;
    public String actor;
    @Column(length = 1000)
    public String action;
}

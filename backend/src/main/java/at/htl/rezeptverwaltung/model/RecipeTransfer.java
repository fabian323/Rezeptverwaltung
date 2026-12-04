package at.htl.rezeptverwaltung.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

/** Rezept, das ein Benutzer an einen anderen schickt. Der Inhalt wird erst mit dem Sicherheitscode freigegeben. */
@Entity
public class RecipeTransfer {
    public enum Status { PENDING, ACCEPTED, DECLINED, REVOKED, LOCKED }

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    public LocalDateTime createdAt = LocalDateTime.now();
    public LocalDateTime expiresAt;
    public Long senderId;
    public String senderName;
    public String senderTenant;
    public Long recipientId;
    public String recipientName;
    /** BCrypt-Hash des Sicherheitscodes (der Klartext wird nie gespeichert) */
    public String codeHash;
    public int attempts = 0;
    @Enumerated(EnumType.STRING)
    public Status status = Status.PENDING;
    public String title;
    @Column(length = 1000)
    public String summary;
    /** Vollständiges Rezept als JSON (ExportRecipe inkl. Bilder) */
    @Lob @Column(length = 30_000_000)
    public String payload;
}

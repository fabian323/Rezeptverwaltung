package at.htl.rezeptverwaltung.model;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalDateTime;

/** Mandant = getrennter Kochraum (Familie/Privat oder Gastronomie). */
@Entity
public class Tenant {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    @Column(unique = true, nullable = false)
    public String name;
    public boolean active = true;
    public LocalDateTime createdAt = LocalDateTime.now();
    /** FREE | GASTRO_STARTER | GASTRO_PRO */
    public String plan = "FREE";
    /** PRIVATE | GASTRO */
    @Column(name = "tenant_type")
    public String type = "PRIVATE";
    public int maxUsers = 10;
    @Column(columnDefinition = "int default 100 not null")
    public int maxRecipes = 100;
    @Column(columnDefinition = "int default 100 not null")
    public int maxStorageMb = 100;
    public LocalDate licenseUntil;
    public String street;
    public String zip;
    public String city;
    public String contactEmail;

    // ---- Richtlinien ----
    @Column(columnDefinition = "boolean default true not null")
    public boolean allowImportExport = true;
    @Column(columnDefinition = "boolean default true not null")
    public boolean allowOcr = true;
    /** Master-Override: Mitglieder dürfen fremde (freigegebene) Rezepte bearbeiten */
    @Column(columnDefinition = "boolean default true not null")
    public boolean collaborativeEditing = true;
    /** Neue Rezepte sind standardmäßig für das Team zur Bearbeitung freigegeben */
    @Column(columnDefinition = "boolean default true not null")
    public boolean defaultShare = true;
    /** Löschschutz: nur Mandantenadministratoren dürfen Rezepte löschen */
    @Column(columnDefinition = "boolean default false not null")
    public boolean deleteProtection = false;
    /** Gäste/Aushilfen (Benutzer ohne Bearbeitungsrecht) dürfen nur ansehen, rechnen und kochen */
    @Column(columnDefinition = "boolean default true not null")
    public boolean guestRestriction = true;
    /** Änderungshistorie: Rezeptänderungen werden im Audit-Log festgehalten */
    @Column(columnDefinition = "boolean default true not null")
    public boolean versioning = true;
}

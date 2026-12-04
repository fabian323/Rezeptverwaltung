package at.htl.rezeptverwaltung.model;

import jakarta.persistence.*;

/** Einkaufsliste: Eintrag je Benutzer (wird auf allen Geräten des Benutzers synchron gehalten). */
@Entity
public class ShoppingEntry {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    @ManyToOne(optional = false)
    public Tenant tenant;
    /** Besitzer der persönlichen Liste bzw. Ersteller des gemeinsamen Eintrags (kann nach Löschen des Benutzers leer sein) */
    @ManyToOne
    public AppUser user;
    /** true = gemeinsame Liste des Mandanten, sichtbar für alle Mitglieder */
    @Column(name = "shared", columnDefinition = "boolean default false not null")
    public boolean shared;
    @Column(nullable = false)
    public String name;
    public Double amount;
    public String unit;
    /** Status: false = offen, true = erledigt */
    public boolean checked;
    /** z. B. "80 g Tagliatelle + 60 g Risotto" wenn Mengen zusammengefasst wurden */
    @Column(length = 500)
    public String note;
    /** Rezepttitel, aus denen die Zutat stammt (getrennt durch |) */
    @Column(length = 1000)
    public String sources;
}

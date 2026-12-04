package at.htl.rezeptverwaltung.model;

import jakarta.persistence.*;

@Entity
public class AppUser {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    @Column(unique = true, nullable = false)
    public String email;
    @Column(nullable = false)
    public String passwordHash;
    public String name;
    @Enumerated(EnumType.STRING)
    public Role role = Role.USER;
    @ManyToOne(fetch = FetchType.EAGER)
    public Tenant tenant;
    public boolean active = true;
    public String language = "de";
    public String theme = "light";
    /** Freitext-Funktion im Mandanten, z. B. "Chef de Partie", "Gast / Nur-Lesen" */
    public String roleTitle;
    /** Darf Rezepte anlegen/bearbeiten (false = Gast: nur ansehen und kochen, sofern Gästebeschränkung aktiv) */
    @Column(columnDefinition = "boolean default true not null")
    public boolean canEdit = true;
    /** Eigene neue Rezepte standardmäßig für das Team freigeben */
    @Column(columnDefinition = "boolean default true not null")
    public boolean defaultShare = true;
    /** metric | imperial */
    @Column(columnDefinition = "varchar(16) default 'metric'")
    public String units = "metric";
    /** green | terracotta | blue */
    @Column(columnDefinition = "varchar(16) default 'green'")
    public String accent = "green";
    /** normal | large */
    @Column(columnDefinition = "varchar(16) default 'normal'")
    public String fontSize = "normal";

    /** Eindeutiger Alias (Benutzername) zum Empfangen von Rezepten, nur a-z 0-9 . _ - */
    @Column(unique = true, length = 30)
    public String alias;
    /** 3-stelliger Empfangscode: nur wer Alias und Code kennt, kann dem Benutzer Rezepte senden */
    @Column(length = 3)
    public String receiveCode;

    /** Zeitpunkt (Epoch-Sekunden) der letzten Passwortänderung; ältere Tokens werden abgewiesen */
    public Long passwordChangedAt;

    private static final java.security.SecureRandom RND = new java.security.SecureRandom();

    public static String newCode() { return String.format("%03d", RND.nextInt(1000)); }

    public static String sanitizeAlias(String s) {
        String a = s == null ? "" : s.toLowerCase().replaceAll("[^a-z0-9._-]", "");
        return a.length() > 24 ? a.substring(0, 24) : a;
    }

    @PrePersist
    void initShareData() {
        if (receiveCode == null) receiveCode = newCode();
        if (alias == null) {
            String base = sanitizeAlias(email == null ? "user" : email.split("@")[0]);
            if (base.length() < 3) base = "user";
            alias = base + "-" + (1000 + RND.nextInt(9000));
        }
    }
}

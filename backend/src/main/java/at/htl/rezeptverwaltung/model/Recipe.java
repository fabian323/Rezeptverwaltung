package at.htl.rezeptverwaltung.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

@Entity
public class Recipe {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    @ManyToOne(optional = false)
    public Tenant tenant;
    @ManyToOne
    public AppUser owner;
    @Column(nullable = false)
    public String title;
    @Column(length = 4000)
    public String description;
    public int prepMinutes;
    public int servings = 4;
    public String language;
    public LocalDateTime createdAt = LocalDateTime.now();
    public LocalDateTime updatedAt = LocalDateTime.now();
    /** Team darf dieses Rezept bearbeiten (wirkt nur bei aktivem kollaborativem Bearbeiten im Mandanten) */
    @Column(columnDefinition = "boolean default true not null")
    public boolean teamEditable = true;

    /** Rezept_Kategorie (n:m) */
    @ManyToMany(fetch = FetchType.EAGER)
    public Set<Category> categories = new LinkedHashSet<>();

    /** Rezept_Bild: Bildreferenz (Data-URL), Reihenfolge = Listenposition */
    @ElementCollection(fetch = FetchType.LAZY)
    @OrderColumn(name = "image_order")
    @Lob @Column(length = 8_000_000)
    public List<String> images = new ArrayList<>();

    /** Schlagwörter (z. B. "vegetarisch", "schnell") */
    @ElementCollection(fetch = FetchType.EAGER)
    @OrderColumn(name = "tag_order")
    @Column(length = 40)
    public List<String> tags = new ArrayList<>();

    /** Zutat */
    @ElementCollection(fetch = FetchType.EAGER)
    @OrderColumn
    public List<Ingredient> ingredients = new ArrayList<>();

    /** Zubereitungsschritt (Schrittnummer = Listenposition + 1) */
    @ElementCollection(fetch = FetchType.EAGER)
    @OrderColumn(name = "step_number")
    @Column(length = 2000)
    public List<String> steps = new ArrayList<>();
}

package at.htl.rezeptverwaltung.model;

import jakarta.persistence.*;

/** Sternebewertung (1–5) eines Benutzers für ein Rezept. */
@Entity
@Table(uniqueConstraints = @UniqueConstraint(columnNames = {"recipe_id", "user_id"}))
public class RecipeRating {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    @Column(name = "recipe_id", nullable = false)
    public Long recipeId;
    @Column(name = "user_id", nullable = false)
    public Long userId;
    public int stars;
}

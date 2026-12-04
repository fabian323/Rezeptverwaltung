package at.htl.rezeptverwaltung.model;

import jakarta.persistence.*;

/** Private Notiz eines Benutzers zu einem Rezept (für andere unsichtbar). */
@Entity
@Table(uniqueConstraints = @UniqueConstraint(columnNames = {"recipe_id", "user_id"}))
public class RecipeNote {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    @Column(name = "recipe_id", nullable = false)
    public Long recipeId;
    @Column(name = "user_id", nullable = false)
    public Long userId;
    @Column(length = 2000)
    public String text;
}

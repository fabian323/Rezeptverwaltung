package at.htl.rezeptverwaltung.recipe;

import at.htl.rezeptverwaltung.tenant.Tenant;
import at.htl.rezeptverwaltung.user.AppUser;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

/**
 * Rezept (data-model.md, recipe). Gehört einem Mandanten; Zutaten, Schritte und Bilder hängen daran.
 * Die Versionsnummer ist die optimistische Sperre: gleichzeitige Änderungen werden erkannt (409).
 */
@Entity
@Table(name = "recipe")
public class Recipe {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "tenant_id", nullable = false)
	private Tenant tenant;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "creator_id", nullable = false)
	private AppUser creator;

	@Column(name = "title", nullable = false, length = 150)
	private String title;

	@Column(name = "description", length = 2000)
	private String description;

	@Column(name = "prep_minutes", nullable = false)
	private int prepMinutes;

	@Column(name = "servings", nullable = false)
	private int servings;

	@Column(name = "language", length = 2)
	private String language;

	@Version
	@Column(name = "version", nullable = false)
	private int version;

	@Column(name = "created_at", nullable = false)
	private LocalDateTime createdAt;

	@Column(name = "updated_at", nullable = false)
	private LocalDateTime updatedAt;

	@OneToMany(mappedBy = "recipe", cascade = CascadeType.ALL, orphanRemoval = true)
	@OrderBy("position ASC")
	private List<Ingredient> ingredients = new ArrayList<>();

	@OneToMany(mappedBy = "recipe", cascade = CascadeType.ALL, orphanRemoval = true)
	@OrderBy("stepNo ASC")
	private List<RecipeStep> steps = new ArrayList<>();

	@OneToMany(mappedBy = "recipe", cascade = CascadeType.ALL, orphanRemoval = true)
	@OrderBy("position ASC")
	private List<RecipeImage> images = new ArrayList<>();

	@ManyToMany
	@JoinTable(name = "recipe_category",
			joinColumns = @JoinColumn(name = "recipe_id"),
			inverseJoinColumns = @JoinColumn(name = "category_id"))
	private Set<Category> categories = new LinkedHashSet<>();

	protected Recipe() {
		// für JPA
	}

	public Recipe(Tenant tenant, AppUser creator) {
		this.tenant = tenant;
		this.creator = creator;
		this.createdAt = LocalDateTime.now();
		this.updatedAt = this.createdAt;
	}

	public Long getId() {
		return id;
	}

	public Tenant getTenant() {
		return tenant;
	}

	public AppUser getCreator() {
		return creator;
	}

	public String getTitle() {
		return title;
	}

	public void setTitle(String title) {
		this.title = title;
	}

	public String getDescription() {
		return description;
	}

	public void setDescription(String description) {
		this.description = description;
	}

	public int getPrepMinutes() {
		return prepMinutes;
	}

	public void setPrepMinutes(int prepMinutes) {
		this.prepMinutes = prepMinutes;
	}

	public int getServings() {
		return servings;
	}

	public void setServings(int servings) {
		this.servings = servings;
	}

	public String getLanguage() {
		return language;
	}

	public void setLanguage(String language) {
		this.language = language;
	}

	public int getVersion() {
		return version;
	}

	public LocalDateTime getCreatedAt() {
		return createdAt;
	}

	public LocalDateTime getUpdatedAt() {
		return updatedAt;
	}

	public void touch() {
		this.updatedAt = LocalDateTime.now();
	}

	public List<Ingredient> getIngredients() {
		return ingredients;
	}

	public List<RecipeStep> getSteps() {
		return steps;
	}

	public List<RecipeImage> getImages() {
		return images;
	}

	public Set<Category> getCategories() {
		return categories;
	}
}

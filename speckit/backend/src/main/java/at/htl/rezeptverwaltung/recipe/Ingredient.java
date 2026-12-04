package at.htl.rezeptverwaltung.recipe;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import java.math.BigDecimal;

/** Zutat eines Rezepts (data-model.md, ingredient). Menge optional: leer = „nach Geschmack“. */
@Entity
@Table(name = "ingredient")
public class Ingredient {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "recipe_id", nullable = false)
	private Recipe recipe;

	@Column(name = "position", nullable = false)
	private int position;

	@Column(name = "name", nullable = false, length = 120)
	private String name;

	@Column(name = "amount", precision = 10, scale = 3)
	private BigDecimal amount;

	@Column(name = "amount_max", precision = 10, scale = 3)
	private BigDecimal amountMax;

	@Column(name = "unit", length = 20)
	private String unit;

	protected Ingredient() {
		// für JPA
	}

	public Ingredient(Recipe recipe, int position, String name, BigDecimal amount, BigDecimal amountMax, String unit) {
		this.recipe = recipe;
		this.position = position;
		this.name = name;
		this.amount = amount;
		this.amountMax = amountMax;
		this.unit = unit;
	}

	public Long getId() {
		return id;
	}

	public int getPosition() {
		return position;
	}

	public String getName() {
		return name;
	}

	public BigDecimal getAmount() {
		return amount;
	}

	public BigDecimal getAmountMax() {
		return amountMax;
	}

	public String getUnit() {
		return unit;
	}
}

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

/** Zubereitungsschritt eines Rezepts (data-model.md, recipe_step). Nummern lückenlos ab 1. */
@Entity
@Table(name = "recipe_step")
public class RecipeStep {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "recipe_id", nullable = false)
	private Recipe recipe;

	@Column(name = "step_no", nullable = false)
	private int stepNo;

	@Column(name = "text", nullable = false, length = 2000)
	private String text;

	protected RecipeStep() {
		// für JPA
	}

	public RecipeStep(Recipe recipe, int stepNo, String text) {
		this.recipe = recipe;
		this.stepNo = stepNo;
		this.text = text;
	}

	public Long getId() {
		return id;
	}

	public int getStepNo() {
		return stepNo;
	}

	public String getText() {
		return text;
	}
}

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

/**
 * Bild eines Rezepts (data-model.md, recipe_image). Die Dateien liegen unter DATA_DIR; die Datenbank
 * speichert nur die relativen Pfade. Position 0 ist das Titelbild.
 */
@Entity
@Table(name = "recipe_image")
public class RecipeImage {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "recipe_id", nullable = false)
	private Recipe recipe;

	@Column(name = "file_ref", nullable = false, length = 200)
	private String fileRef;

	@Column(name = "thumb_ref", nullable = false, length = 200)
	private String thumbRef;

	@Column(name = "content_type", nullable = false, length = 40)
	private String contentType;

	@Column(name = "position", nullable = false)
	private int position;

	protected RecipeImage() {
		// für JPA
	}

	public RecipeImage(Recipe recipe, int position, String fileRef, String thumbRef, String contentType) {
		this.recipe = recipe;
		this.position = position;
		this.fileRef = fileRef;
		this.thumbRef = thumbRef;
		this.contentType = contentType;
	}

	public Long getId() {
		return id;
	}

	public String getFileRef() {
		return fileRef;
	}

	public String getThumbRef() {
		return thumbRef;
	}

	public String getContentType() {
		return contentType;
	}

	public int getPosition() {
		return position;
	}

	public void setPosition(int position) {
		this.position = position;
	}
}

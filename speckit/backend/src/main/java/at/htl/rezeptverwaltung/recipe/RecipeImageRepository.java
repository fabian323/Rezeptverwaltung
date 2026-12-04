package at.htl.rezeptverwaltung.recipe;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

/** Bildzugriff für die Auslieferung: nur Bilder von Rezepten des angegebenen Mandanten. */
public interface RecipeImageRepository extends JpaRepository<RecipeImage, Long> {

	@Query("select i from RecipeImage i where i.id = :imageId and i.recipe.tenant.id = :tenantId")
	Optional<RecipeImage> findByIdAndTenantId(@Param("imageId") Long imageId, @Param("tenantId") Long tenantId);
}

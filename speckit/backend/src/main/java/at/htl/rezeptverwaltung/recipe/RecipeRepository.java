package at.htl.rezeptverwaltung.recipe;

import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

/**
 * Zugriff auf Rezepte. Jede Methode nimmt den Mandanten als Parameter entgegen (research.md R-05);
 * es gibt bewusst keine Methode ohne Mandantenfilter.
 */
public interface RecipeRepository extends JpaRepository<Recipe, Long> {

	Optional<Recipe> findByIdAndTenantId(Long id, Long tenantId);

	List<Recipe> findAllByTenantId(Long tenantId, Sort sort);

	/** Anzahl der Rezepte, denen eine Kategorie desselben Mandanten zugeordnet ist. */
	@Query("select count(r) from Recipe r join r.categories c where c.id = :categoryId and r.tenant.id = :tenantId")
	long countByCategoryIdAndTenantId(@Param("categoryId") Long categoryId, @Param("tenantId") Long tenantId);
}

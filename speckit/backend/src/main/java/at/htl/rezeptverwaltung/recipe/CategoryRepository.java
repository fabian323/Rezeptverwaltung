package at.htl.rezeptverwaltung.recipe;

import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

/** Kategorien. Alle Abfragen sind mandantengebunden (research.md R-05). */
public interface CategoryRepository extends JpaRepository<Category, Long> {

	Optional<Category> findByIdAndTenantId(Long id, Long tenantId);

	List<Category> findAllByTenantId(Long tenantId, Sort sort);

	List<Category> findByIdInAndTenantId(Collection<Long> ids, Long tenantId);

	boolean existsByNameIgnoreCaseAndTenantId(String name, Long tenantId);

	boolean existsByNameIgnoreCaseAndTenantIdAndIdNot(String name, Long tenantId, Long id);
}

package at.htl.rezeptverwaltung.repo;

import at.htl.rezeptverwaltung.model.*;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.*;

public interface CategoryRepository extends JpaRepository<Category, Long> {
    List<Category> findByTenantIdOrderByName(Long tenantId);
    Optional<Category> findByTenantIdAndNameIgnoreCase(Long tenantId, String name);
}

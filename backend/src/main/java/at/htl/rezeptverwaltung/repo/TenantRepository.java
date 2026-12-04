package at.htl.rezeptverwaltung.repo;

import at.htl.rezeptverwaltung.model.*;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.*;

public interface TenantRepository extends JpaRepository<Tenant, Long> {
    Optional<Tenant> findByNameIgnoreCase(String name);
}

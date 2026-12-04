package at.htl.rezeptverwaltung.repo;

import at.htl.rezeptverwaltung.model.*;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.*;

public interface AppUserRepository extends JpaRepository<AppUser, Long> {
    Optional<AppUser> findByEmailIgnoreCase(String email);
    List<AppUser> findByTenantId(Long tenantId);
    long countByTenantId(Long tenantId);
    List<AppUser> findByRole(Role role);
    Optional<AppUser> findByAliasIgnoreCase(String alias);
}

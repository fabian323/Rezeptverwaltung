package at.htl.rezeptverwaltung.repo;

import at.htl.rezeptverwaltung.model.*;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import java.util.*;

public interface RecipeRepository extends JpaRepository<Recipe, Long> {
    List<Recipe> findByTenantIdOrderByTitle(Long tenantId);
    Optional<Recipe> findByIdAndTenantId(Long id, Long tenantId);
    void deleteByTenantId(Long tenantId);
    long countByTenantId(Long tenantId);
    long countByOwnerId(Long ownerId);
    @Query("select coalesce(sum(length(i)), 0) from Recipe r join r.images i where r.tenant.id = :tid")
    long imageChars(@Param("tid") Long tid);
    @Modifying @Query("update Recipe r set r.owner = null where r.owner.id = :uid")
    void clearOwner(@Param("uid") Long uid);
}

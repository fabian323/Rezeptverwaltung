package at.htl.rezeptverwaltung.repo;

import at.htl.rezeptverwaltung.model.ShoppingEntry;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface ShoppingEntryRepository extends JpaRepository<ShoppingEntry, Long> {
    List<ShoppingEntry> findByUserIdAndSharedFalseOrderById(Long userId);
    List<ShoppingEntry> findByTenantIdAndSharedTrueOrderById(Long tenantId);
    long countByUserIdAndSharedFalseAndCheckedFalse(Long userId);
    long countByTenantIdAndSharedTrueAndCheckedFalse(Long tenantId);
    @Modifying @Query("delete from ShoppingEntry e where e.user.id = ?1 and e.shared = false")
    void deletePersonal(Long userId);
    @Modifying @Query("delete from ShoppingEntry e where e.tenant.id = ?1 and e.shared = true")
    void deleteSharedByTenant(Long tenantId);
    /** Gemeinsame Einträge eines entfernten Benutzers bleiben bestehen, verlieren aber den Ersteller. */
    @Modifying @Query("update ShoppingEntry e set e.user = null where e.user.id = ?1")
    void detachUser(Long userId);
    void deleteByTenantId(Long tenantId);
}

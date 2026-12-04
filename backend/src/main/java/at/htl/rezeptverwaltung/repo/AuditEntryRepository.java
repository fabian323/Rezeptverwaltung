package at.htl.rezeptverwaltung.repo;

import at.htl.rezeptverwaltung.model.AuditEntry;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface AuditEntryRepository extends JpaRepository<AuditEntry, Long> {
    List<AuditEntry> findAllByOrderByIdDesc(Pageable p);
    List<AuditEntry> findByTenantIdOrderByIdDesc(Long tenantId, Pageable p);
    void deleteByTenantId(Long tenantId);
}

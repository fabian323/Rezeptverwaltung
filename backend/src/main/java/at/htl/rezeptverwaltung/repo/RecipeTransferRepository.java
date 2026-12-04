package at.htl.rezeptverwaltung.repo;

import at.htl.rezeptverwaltung.model.RecipeTransfer;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface RecipeTransferRepository extends JpaRepository<RecipeTransfer, Long> {
    List<RecipeTransfer> findByRecipientIdOrderByIdDesc(Long recipientId);
    List<RecipeTransfer> findBySenderIdOrderByIdDesc(Long senderId);
    long countBySenderIdAndStatus(Long senderId, RecipeTransfer.Status status);
}

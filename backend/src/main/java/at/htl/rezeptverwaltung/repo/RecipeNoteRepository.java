package at.htl.rezeptverwaltung.repo;

import at.htl.rezeptverwaltung.model.RecipeNote;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.util.Optional;

public interface RecipeNoteRepository extends JpaRepository<RecipeNote, Long> {
    Optional<RecipeNote> findByRecipeIdAndUserId(Long recipeId, Long userId);
    @Modifying @Query("delete from RecipeNote r where r.recipeId = ?1")
    void deleteByRecipeId(Long recipeId);
    @Modifying @Query("delete from RecipeNote r where r.userId = ?1")
    void deleteByUserId(Long userId);
}

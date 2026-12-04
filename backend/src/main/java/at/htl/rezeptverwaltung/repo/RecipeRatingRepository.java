package at.htl.rezeptverwaltung.repo;

import at.htl.rezeptverwaltung.model.RecipeRating;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface RecipeRatingRepository extends JpaRepository<RecipeRating, Long> {
    Optional<RecipeRating> findByRecipeIdAndUserId(Long recipeId, Long userId);
    List<RecipeRating> findByRecipeIdIn(List<Long> recipeIds);
    @Modifying @Query("delete from RecipeRating r where r.recipeId = ?1")
    void deleteByRecipeId(Long recipeId);
    @Modifying @Query("delete from RecipeRating r where r.userId = ?1")
    void deleteByUserId(Long userId);
}

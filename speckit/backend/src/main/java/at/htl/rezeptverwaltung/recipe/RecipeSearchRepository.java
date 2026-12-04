package at.htl.rezeptverwaltung.recipe;

import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

/**
 * Suche und Filter über die Rezepte eines Mandanten (research.md R-07). Jede Abfrage ist an den Mandanten
 * gebunden. Der Suchbegriff kommt als vorbereitetes LIKE-Muster ({@link #likePattern}) mit „!“ als Escape-Zeichen.
 */
public interface RecipeSearchRepository extends Repository<Recipe, Long> {

	/**
	 * Rezepte, deren Titel, Beschreibung, Zutatenbezeichnung oder Schritttext das Muster enthält (ohne
	 * Groß-/Kleinschreibung). Kategorien sind UND-verknüpft: das Rezept muss alle {@code categoryIds} haben;
	 * {@code categoryCount} ist die Anzahl verschiedener Kategorien, 0 bedeutet kein Kategoriefilter.
	 */
	@Query("""
			select distinct r from Recipe r
			left join r.ingredients i
			left join r.steps s
			where r.tenant.id = :tenantId
			and r.prepMinutes <= :maxMinutes
			and (LOWER(r.title) like :pattern escape '!'
				or LOWER(r.description) like :pattern escape '!'
				or LOWER(i.name) like :pattern escape '!'
				or LOWER(s.text) like :pattern escape '!')
			and (:categoryCount = 0 or r.id in (
				select r2.id from Recipe r2 join r2.categories c
				where c.id in :categoryIds
				group by r2.id
				having count(distinct c.id) = :categoryCount))
			""")
	List<Recipe> search(@Param("tenantId") long tenantId,
						@Param("pattern") String pattern,
						@Param("maxMinutes") int maxMinutes,
						@Param("categoryIds") Collection<Long> categoryIds,
						@Param("categoryCount") int categoryCount,
						Sort sort);

	/** Muster für LIKE: Teilwort, Sonderzeichen % und _ und ! werden wörtlich gesucht. */
	static String likePattern(String lowerCaseText) {
		String escaped = lowerCaseText
				.replace("!", "!!")
				.replace("%", "!%")
				.replace("_", "!_");
		return "%" + escaped + "%";
	}
}

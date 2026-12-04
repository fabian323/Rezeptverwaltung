package at.htl.rezeptverwaltung.web;

import at.htl.rezeptverwaltung.model.*;
import at.htl.rezeptverwaltung.repo.*;
import at.htl.rezeptverwaltung.security.Current;
import at.htl.rezeptverwaltung.web.Dto.CategoryDto;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/categories")
public class CategoryController {
    private final CategoryRepository categories;
    private final RecipeRepository recipes;

    public CategoryController(CategoryRepository categories, RecipeRepository recipes) {
        this.categories = categories; this.recipes = recipes;
    }

    private Long tenantId() {
        Tenant t = Current.user().tenant;
        if (t == null) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Kein Mandant zugeordnet");
        return t.id;
    }

    @GetMapping
    public List<CategoryDto> list() {
        return categories.findByTenantIdOrderByName(tenantId()).stream().map(c -> new CategoryDto(c.id, c.name)).toList();
    }

    @PostMapping
    public CategoryDto create(@Valid @RequestBody CategoryDto r) {
        Long tid = tenantId();
        var existing = categories.findByTenantIdAndNameIgnoreCase(tid, r.name().trim());
        if (existing.isPresent()) return new CategoryDto(existing.get().id, existing.get().name);
        Category c = new Category();
        c.tenant = Current.user().tenant;
        c.name = r.name().trim();
        categories.save(c);
        return new CategoryDto(c.id, c.name);
    }

    @DeleteMapping("/{id}")
    @Transactional
    public void delete(@PathVariable Long id) {
        Category c = categories.findById(id).filter(x -> x.tenant.id.equals(tenantId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Kategorie nicht gefunden"));
        if (Current.user().role == Role.USER) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Keine Berechtigung");
        for (Recipe r : recipes.findByTenantIdOrderByTitle(c.tenant.id)) r.categories.removeIf(x -> x.id.equals(c.id));
        categories.delete(c);
    }
}

package at.htl.rezeptverwaltung.service;

import at.htl.rezeptverwaltung.model.*;
import at.htl.rezeptverwaltung.repo.*;
import at.htl.rezeptverwaltung.web.Dto.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class TenantMapper {
    private final AppUserRepository users;
    private final RecipeRepository recipes;

    public TenantMapper(AppUserRepository users, RecipeRepository recipes) { this.users = users; this.recipes = recipes; }

    @Transactional(readOnly = true)
    public TenantInfo info(Tenant t) {
        List<AppUser> members = users.findByTenantId(t.id);
        AppUser admin = members.stream().filter(u -> u.role == Role.TENANT_ADMIN).findFirst().orElse(null);
        // Bilder sind Base64-Text: ca. 3/4 der Zeichen entsprechen den echten Bytes
        double mb = recipes.imageChars(t.id) * 0.75 / (1024.0 * 1024.0);
        return new TenantInfo(t.id, t.name, t.active, t.type, t.plan, t.maxUsers, t.maxRecipes, t.maxStorageMb, t.licenseUntil,
                t.street, t.zip, t.city, t.contactEmail, t.createdAt, members.size(), recipes.countByTenantId(t.id),
                Math.round(mb * 10) / 10.0, admin == null ? null : admin.name, admin == null ? null : admin.email, PolicyDto.of(t));
    }
}

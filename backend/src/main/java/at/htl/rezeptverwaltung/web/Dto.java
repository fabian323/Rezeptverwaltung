package at.htl.rezeptverwaltung.web;

import at.htl.rezeptverwaltung.model.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public final class Dto {
    private Dto() {}

    public record LoginRequest(@NotBlank String email, @NotBlank String password, Long tenantId) {}
    public record RegisterRequest(@NotBlank String name, @NotBlank @Email String email, @NotBlank @Size(min = 6) String password,
                                  @NotNull Long tenantId) {}

    public record UserInfo(Long id, String email, String name, Role role, String roleTitle, Long tenantId, String tenantName,
                           String language, String theme, String units, String accent, String fontSize, boolean defaultShare,
                           boolean canEdit, boolean canCreate, boolean allowImportExport, boolean allowOcr, boolean active, long recipeCount, String alias) {
        public static UserInfo of(AppUser u) { return of(u, 0); }
        public static UserInfo of(AppUser u, long recipeCount) {
            Tenant t = u.tenant;
            boolean restricted = t != null && t.guestRestriction && !u.canEdit && u.role == Role.USER;
            return new UserInfo(u.id, u.email, u.name, u.role, u.roleTitle, t == null ? null : t.id, t == null ? null : t.name,
                    u.language, u.theme, u.units, u.accent, u.fontSize, u.defaultShare, u.canEdit, u.role != Role.ADMIN && !restricted,
                    t == null || t.allowImportExport, t == null || t.allowOcr, u.active, recipeCount, u.alias);
        }
    }
    public record LoginResponse(String token, UserInfo user) {}
    public record SettingsRequest(String language, String theme, String units, String accent, String fontSize, Boolean defaultShare) {}

    public record TenantPublic(Long id, String name, String type, long members) {}
    public record PolicyDto(boolean collaborativeEditing, boolean defaultShare, boolean deleteProtection, boolean guestRestriction,
                            boolean versioning, boolean allowImportExport, boolean allowOcr) {
        public static PolicyDto of(Tenant t) {
            return new PolicyDto(t.collaborativeEditing, t.defaultShare, t.deleteProtection, t.guestRestriction, t.versioning,
                    t.allowImportExport, t.allowOcr);
        }
    }
    public record TenantInfo(Long id, String name, boolean active, String type, String plan, int maxUsers, int maxRecipes, int maxStorageMb,
                             LocalDate licenseUntil, String street, String zip, String city, String contactEmail, LocalDateTime createdAt,
                             long userCount, long recipeCount, double storageMb, String adminName, String adminEmail, PolicyDto policies) {}
    public record TenantRequest(@NotBlank String name, String type, Boolean active, String plan, LocalDate licenseUntil,
                                String street, String zip, String city, String contactEmail,
                                String adminEmail, String adminName, String adminPassword, Boolean seedStarter) {}
    public record TenantProfileRequest(String type, String street, String zip, String city, String contactEmail) {}
    public record TransferRequest(@NotNull Long userId) {}

    public record UserRequest(@NotBlank @Email String email, String name, Role role, String roleTitle, String password, Boolean active,
                              Boolean canEdit) {}

    public record CategoryDto(Long id, @NotBlank String name) {}

    public record IngredientDto(@NotBlank String name, Double amount, String unit) {}
    public record RecipeRequest(@NotBlank String title, String description, List<Long> categoryIds,
                                @Min(1) int prepMinutes, @Min(1) int servings, String language, List<String> images,
                                @NotEmpty List<@Valid IngredientDto> ingredients,
                                @NotEmpty List<@NotBlank String> steps, Boolean teamEditable, List<String> tags) {}
    public record RecipeDto(Long id, String title, String description, List<Long> categoryIds, List<String> categoryNames,
                            int prepMinutes, int servings, String language, List<String> images,
                            List<IngredientDto> ingredients, List<String> steps, String owner, Long ownerId, String ownerTitle,
                            boolean teamEditable, LocalDateTime createdAt, LocalDateTime updatedAt, String tenantName,
                            boolean canEdit, boolean canDelete, List<String> tags, double avgRating, int ratingCount, int myRating,
                            String myNote) {}
    public record RatingRequest(int stars) {}
    public record NoteRequest(String text) {}
    public record UrlRequest(@NotBlank String url) {}

    /** Standardisiertes Austauschformat (Recipe Schema); tags ist optional (ältere Dateien ohne Schlagwörter). */
    public record ExportRecipe(String title, String description, List<String> categories, int prepMinutes, int servings,
                               String language, List<String> images, List<IngredientDto> ingredients, List<String> steps,
                               List<String> tags) {}
    public record ExportFile(String schema, int version, List<ExportRecipe> recipes) {}

    public record IdList(List<Long> ids) {}
    public record PdfRequest(List<Long> ids, Boolean includeShopping) {}
    public record ShoppingItem(Long id, String name, Double amount, String unit, boolean checked, String note, String sources) {}
    public record CheckRequest(boolean checked) {}

    public record AuditDto(Long id, LocalDateTime at, String tenant, String actor, String action) {}
}

package at.htl.rezeptverwaltung.security;

import at.htl.rezeptverwaltung.model.AppUser;
import org.springframework.security.core.context.SecurityContextHolder;

public final class Current {
    private Current() {}
    public static AppUser user() {
        return (AppUser) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
    }
}

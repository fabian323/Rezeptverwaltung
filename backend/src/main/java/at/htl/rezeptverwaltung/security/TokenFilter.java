package at.htl.rezeptverwaltung.security;

import at.htl.rezeptverwaltung.model.AppUser;
import at.htl.rezeptverwaltung.repo.AppUserRepository;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

/** Liest das JWT aus dem Authorization-Header; Benutzer/Mandant müssen weiterhin aktiv sein. */
@Component
public class TokenFilter extends OncePerRequestFilter {
    private final JwtService jwt;
    private final AppUserRepository users;

    public TokenFilter(JwtService jwt, AppUserRepository users) { this.jwt = jwt; this.users = users; }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        String header = req.getHeader("Authorization");
        if (header != null && header.startsWith("Bearer ")) {
            JwtService.Claims c = jwt.verify(header.substring(7));
            AppUser u = c == null ? null : users.findById(c.userId()).orElse(null);
            // Tokens, die vor der letzten Passwortänderung ausgestellt wurden, sind ungültig
            boolean stale = u != null && u.passwordChangedAt != null && c.issuedAt() < u.passwordChangedAt;
            if (u != null && !stale && u.active && (u.tenant == null || u.tenant.active)) {
                SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(u, null,
                        List.of(new SimpleGrantedAuthority("ROLE_" + u.role.name()))));
            }
        }
        chain.doFilter(req, res);
    }
}

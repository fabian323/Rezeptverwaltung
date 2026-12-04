package at.htl.rezeptverwaltung.security;

import at.htl.rezeptverwaltung.security.JwtService.TokenClaims;
import at.htl.rezeptverwaltung.tenant.TenantRepository;
import at.htl.rezeptverwaltung.tenant.TenantStatus;
import at.htl.rezeptverwaltung.user.AppUser;
import at.htl.rezeptverwaltung.user.AppUserRepository;
import at.htl.rezeptverwaltung.user.UserStatus;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;
import java.util.Objects;
import java.util.Optional;

/**
 * Liest "Authorization: Bearer ..." und setzt den angemeldeten Benutzer. Abgelehnt werden:
 * ungültige oder abgelaufene Tokens, Tokens vor der letzten Passwortänderung (iatMs &lt; passwordChangedAt),
 * gesperrte Benutzer, deaktivierte Mandanten und Tokens, deren Rolle oder Mandant nicht mehr zur Datenbank passt.
 * Abgelehnte Tokens setzen keine Anmeldung; die Security-Konfiguration antwortet dann mit 401.
 *
 * Bewusst kein @Component: Der Filter hängt nur in der Security-Kette, nicht zusätzlich als Servlet-Filter.
 */
public class TokenFilter extends OncePerRequestFilter {

	private final JwtService jwtService;
	private final AppUserRepository users;
	private final TenantRepository tenants;

	public TokenFilter(JwtService jwtService, AppUserRepository users, TenantRepository tenants) {
		this.jwtService = jwtService;
		this.users = users;
		this.tenants = tenants;
	}

	@Override
	protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
			throws ServletException, IOException {
		String header = request.getHeader(HttpHeaders.AUTHORIZATION);
		if (header != null && header.startsWith("Bearer ")) {
			authenticate(header.substring(7).trim()).ifPresent(currentUser -> {
				var authentication = new UsernamePasswordAuthenticationToken(currentUser, null,
						List.of(new SimpleGrantedAuthority("ROLE_" + currentUser.role().name())));
				SecurityContextHolder.getContext().setAuthentication(authentication);
			});
		}
		chain.doFilter(request, response);
	}

	Optional<CurrentUser> authenticate(String token) {
		Optional<TokenClaims> claimsOpt = jwtService.verify(token);
		if (claimsOpt.isEmpty()) {
			return Optional.empty();
		}
		TokenClaims claims = claimsOpt.get();

		Optional<AppUser> userOpt = users.findById(claims.userId());
		if (userOpt.isEmpty()) {
			return Optional.empty();
		}
		AppUser user = userOpt.get();
		if (user.getStatus() != UserStatus.ACTIVE) {
			return Optional.empty();
		}
		if (user.getPasswordChangedAt() != null && claims.iatMs() < user.getPasswordChangedAt()) {
			return Optional.empty();
		}
		if (user.getRole() != claims.role() || !Objects.equals(user.getTenantId(), claims.tenantId())) {
			return Optional.empty();
		}
		if (claims.tenantId() != null) {
			boolean tenantActive = tenants.findById(claims.tenantId())
					.map(t -> t.getStatus() == TenantStatus.ACTIVE)
					.orElse(false);
			if (!tenantActive) {
				return Optional.empty();
			}
		}
		return Optional.of(new CurrentUser(user.getId(), claims.tenantId(), claims.role()));
	}
}

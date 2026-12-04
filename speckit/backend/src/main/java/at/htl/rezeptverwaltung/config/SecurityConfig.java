package at.htl.rezeptverwaltung.config;

import at.htl.rezeptverwaltung.common.ApiErrors;
import at.htl.rezeptverwaltung.security.JwtService;
import at.htl.rezeptverwaltung.security.TokenFilter;
import at.htl.rezeptverwaltung.tenant.TenantRepository;
import at.htl.rezeptverwaltung.user.AppUserRepository;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

/**
 * Zustandslose Sicherheit: Anmeldung per JWT, Passwörter als BCrypt-Hash (Stärke 10), Rollenprüfung
 * über @PreAuthorize. Offen sind nur Anmeldung, Registrierung, Health-Check und das Frontend.
 */
@Configuration
@EnableMethodSecurity
public class SecurityConfig {

	@Bean
	PasswordEncoder passwordEncoder() {
		return new BCryptPasswordEncoder(10);
	}

	@Bean
	SecurityFilterChain securityFilterChain(HttpSecurity http, JwtService jwtService, AppUserRepository users,
											TenantRepository tenants, ApiErrors apiErrors) throws Exception {
		http
				.csrf(AbstractHttpConfigurer::disable)
				.sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
				.addFilterBefore(new TokenFilter(jwtService, users, tenants), UsernamePasswordAuthenticationFilter.class)
				.exceptionHandling(e -> e
						.authenticationEntryPoint((request, response, ex) ->
								apiErrors.write(request, response, HttpStatus.UNAUTHORIZED, "error.unauthorized"))
						.accessDeniedHandler((request, response, ex) ->
								apiErrors.write(request, response, HttpStatus.FORBIDDEN, "error.forbidden")))
				.authorizeHttpRequests(a -> a
						.requestMatchers("/api/auth/login", "/api/auth/register", "/api/health").permitAll()
						.requestMatchers("/api/**").authenticated()
						.anyRequest().permitAll());
		return http.build();
	}
}

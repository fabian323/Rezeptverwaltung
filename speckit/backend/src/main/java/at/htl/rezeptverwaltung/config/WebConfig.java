package at.htl.rezeptverwaltung.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.Resource;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import org.springframework.web.servlet.resource.PathResourceResolver;

import java.io.IOException;

/**
 * Liefert das gebaute Angular-Frontend aus classpath:/static. Unbekannte Nicht-API-Pfade
 * (z. B. /rezepte/12 nach einem Neuladen) bekommen index.html, damit das Angular-Routing greift.
 * Unbekannte /api-Pfade bleiben 404.
 */
@Configuration
public class WebConfig implements WebMvcConfigurer {

	@Override
	public void addResourceHandlers(ResourceHandlerRegistry registry) {
		registry.addResourceHandler("/**")
				.addResourceLocations("classpath:/static/")
				.resourceChain(true)
				.addResolver(new SpaFallbackResolver());
	}

	static class SpaFallbackResolver extends PathResourceResolver {

		@Override
		protected Resource getResource(String resourcePath, Resource location) throws IOException {
			if (resourcePath.equals("api") || resourcePath.startsWith("api/")) {
				return null;
			}
			boolean directoryLike = resourcePath.isEmpty() || resourcePath.endsWith("/");
			if (!directoryLike) {
				Resource found = super.getResource(resourcePath, location);
				if (found != null && found.isReadable()) {
					return found;
				}
				String lastSegment = resourcePath.substring(resourcePath.lastIndexOf('/') + 1);
				if (lastSegment.contains(".")) {
					// Datei mit Endung, die es nicht gibt: 404 statt index.html
					return null;
				}
			}
			Resource index = location.createRelative("index.html");
			return index.exists() ? index : null;
		}
	}
}

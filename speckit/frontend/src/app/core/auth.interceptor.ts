import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { I18nService } from './i18n.service';

const TOKEN_KEY = 'rezept.token';

/** Speicher für das Anmeldetoken. Die Anmeldung selbst (AuthService) folgt in T029. */
export const tokenStore = {
	get(): string | null {
		try {
			return localStorage.getItem(TOKEN_KEY);
		} catch {
			return null;
		}
	},
	set(token: string): void {
		localStorage.setItem(TOKEN_KEY, token);
	},
	clear(): void {
		localStorage.removeItem(TOKEN_KEY);
	},
};

/**
 * Hängt an alle Anfragen an /api das Bearer-Token und die Sprache (Accept-Language) an,
 * damit Fehlermeldungen des Servers in der gewählten Sprache kommen.
 * Fremde Hosts bekommen nie ein Token.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
	const i18n = inject(I18nService);
	let headers = req.headers.set('Accept-Language', i18n.language());
	const token = tokenStore.get();
	if (token && req.url.startsWith('/api/')) {
		headers = headers.set('Authorization', `Bearer ${token}`);
	}
	return next(req.clone({ headers }));
};

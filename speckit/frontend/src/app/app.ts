import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { I18nService, Language } from './core/i18n.service';
import { TranslationKey } from './core/i18n/de';
import { ThemeMode, ThemeService } from './core/theme.service';

interface NavItem {
	readonly path: string;
	readonly labelKey: TranslationKey;
}

/** Kopfzeile, Navigation (Seitenleiste am Desktop, Leiste unten am Handy) und Routen-Ausgabe. */
@Component({
	selector: 'app-root',
	imports: [RouterLink, RouterLinkActive, RouterOutlet],
	templateUrl: './app.html',
	styleUrl: './app.css',
})
export class App {
	readonly i18n = inject(I18nService);
	readonly theme = inject(ThemeService);

	/** Mandant und Benutzer erscheinen nach der Anmeldung (T029). Bis dahin: "Nicht angemeldet". */
	readonly tenantName = signal<string | null>(null);
	readonly userName = signal<string | null>(null);

	readonly whoLabel = computed(() => {
		const tenant = this.tenantName();
		const user = this.userName();
		return tenant && user
			? this.i18n.t('header.tenantAndUser', { tenant, user })
			: this.i18n.t('app.noUser');
	});

	readonly navItems: readonly NavItem[] = [
		{ path: '/rezepte', labelKey: 'nav.recipes' },
		{ path: '/einkaufsliste', labelKey: 'nav.shopping' },
		{ path: '/import', labelKey: 'nav.import' },
		{ path: '/einstellungen', labelKey: 'nav.settings' },
	];

	readonly languageOptions: readonly { code: Language; labelKey: TranslationKey }[] = [
		{ code: 'de', labelKey: 'language.de' },
		{ code: 'en', labelKey: 'language.en' },
	];

	readonly themeOptions: readonly { mode: ThemeMode; labelKey: TranslationKey }[] = [
		{ mode: 'light', labelKey: 'theme.light' },
		{ mode: 'dark', labelKey: 'theme.dark' },
		{ mode: 'system', labelKey: 'theme.system' },
	];

	onThemeChange(event: Event): void {
		const value = (event.target as HTMLSelectElement).value as ThemeMode;
		this.theme.setMode(value);
	}
}

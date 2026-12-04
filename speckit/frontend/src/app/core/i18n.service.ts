import { Injectable, signal } from '@angular/core';
import { de, TranslationKey } from './i18n/de';
import { en } from './i18n/en';

export type Language = 'de' | 'en';

const DICTIONARIES: Record<Language, Record<TranslationKey, string>> = { de, en };
const STORAGE_KEY = 'rezept.language';

/**
 * Laufzeit-Umschaltung DE/EN ohne Neuladen (research.md R-12). Die aktuelle Sprache ist ein Signal,
 * Templates, die t() aufrufen, aktualisieren sich automatisch.
 */
@Injectable({ providedIn: 'root' })
export class I18nService {
	readonly languages: readonly Language[] = ['de', 'en'];

	readonly language = signal<Language>(readStoredLanguage());

	constructor() {
		document.documentElement.lang = this.language();
	}

	/** Übersetzt einen Schlüssel; {name}-Platzhalter werden aus params ersetzt. */
	t(key: TranslationKey, params?: Record<string, string | number>): string {
		let text = DICTIONARIES[this.language()][key];
		if (params) {
			for (const [name, value] of Object.entries(params)) {
				text = text.split(`{${name}}`).join(String(value));
			}
		}
		return text;
	}

	setLanguage(language: Language): void {
		this.language.set(language);
		document.documentElement.lang = language;
		try {
			localStorage.setItem(STORAGE_KEY, language);
		} catch {
			// Speicher nicht verfügbar (z. B. privates Fenster): Umschaltung gilt nur für diese Sitzung
		}
	}
}

function readStoredLanguage(): Language {
	try {
		const stored = localStorage.getItem(STORAGE_KEY);
		if (stored === 'de' || stored === 'en') {
			return stored;
		}
	} catch {
		// ignorieren, Standard verwenden
	}
	return 'de';
}

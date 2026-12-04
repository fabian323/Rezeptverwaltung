import { TestBed } from '@angular/core/testing';
import { I18nService } from './i18n.service';
import { de } from './i18n/de';
import { en } from './i18n/en';

describe('I18nService', () => {
	beforeEach(() => {
		localStorage.clear();
		TestBed.configureTestingModule({});
	});

	it('hat für jeden deutschen Schlüssel einen englischen Text', () => {
		expect(Object.keys(en).sort()).toEqual(Object.keys(de).sort());
		for (const value of Object.values(en)) {
			expect(value.trim().length).toBeGreaterThan(0);
		}
	});

	it('wechselt die Sprache, merkt sie sich und setzt das lang-Attribut', () => {
		const i18n = TestBed.inject(I18nService);

		i18n.setLanguage('en');
		expect(i18n.t('nav.recipes')).toBe('Recipes');
		expect(localStorage.getItem('rezept.language')).toBe('en');
		expect(document.documentElement.lang).toBe('en');

		i18n.setLanguage('de');
		expect(i18n.t('nav.recipes')).toBe('Rezepte');
	});

	it('ersetzt Platzhalter in {name}-Form', () => {
		const i18n = TestBed.inject(I18nService);
		expect(i18n.t('header.tenantAndUser', { tenant: 'Demo-Küche', user: 'Koch Demo' }))
			.toBe('Demo-Küche · Koch Demo');
	});
});

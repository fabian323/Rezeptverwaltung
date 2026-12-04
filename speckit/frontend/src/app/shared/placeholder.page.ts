import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { I18nService } from '../core/i18n.service';
import { TranslationKey } from '../core/i18n/de';

/**
 * Platzhalter für Seiten, die in späteren Aufgaben folgen. Der Titel kommt aus den Routen-Daten (titleKey).
 */
@Component({
	selector: 'app-placeholder-page',
	template: `
		<section class="placeholder">
			<h1>{{ title }}</h1>
			<p>{{ i18n.t('common.comingSoon') }}</p>
		</section>
	`,
	styles: `
		.placeholder {
			padding: 24px 0;
		}
	`,
})
export class PlaceholderPage {
	readonly i18n = inject(I18nService);
	private readonly titleKey: TranslationKey =
		(inject(ActivatedRoute).snapshot.data['titleKey'] as TranslationKey | undefined) ?? 'common.notFound';

	get title(): string {
		return this.i18n.t(this.titleKey);
	}
}

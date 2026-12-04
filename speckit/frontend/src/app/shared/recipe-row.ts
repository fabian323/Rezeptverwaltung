import { Component, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18nService } from '../core/i18n.service';
import { RecipeSummary } from '../core/recipe.models';
import { ProtectedImage } from './protected-image';

/** Listenzeile der Übersicht (US3, T054): Auswahl-Checkbox, kleines Vorschaubild (lazy), Titel und Eckdaten. */
@Component({
	selector: 'app-recipe-row',
	imports: [RouterLink, ProtectedImage],
	template: `
		<div class="row" data-testid="recipe-row" [class.selected]="selected()">
			<input type="checkbox" data-testid="select-recipe" [checked]="selected()"
				[attr.aria-label]="i18n.t('bulk.select', { title: recipe().title })" (change)="toggle.emit()" />
			<a class="thumb" tabindex="-1" aria-hidden="true" [routerLink]="['/rezepte', recipe().id]">
				@if (recipe().thumbUrl; as url) {
					<app-protected-image [src]="url" [alt]="recipe().title" [lazy]="true" />
				}
			</a>
			<div class="text">
				<a class="title" [routerLink]="['/rezepte', recipe().id]">{{ recipe().title }}</a>
				<p class="meta">
					{{ i18n.t('recipe.minutes', { count: recipe().prepMinutes }) }}
					· {{ i18n.t('recipe.servings') }}: {{ recipe().servings }}
					@if (recipe().categories.length > 0) {
						· {{ recipe().categories.length }} × {{ i18n.t('recipe.categories') }}
					}
				</p>
			</div>
		</div>
	`,
	styles: `
		:host {
			display: block;
		}
		.row {
			display: grid;
			grid-template-columns: auto 72px 1fr;
			align-items: center;
			gap: 12px;
			padding: 8px 12px;
			border-radius: var(--radius);
			border: 1px solid var(--color-border);
			background: var(--color-surface);
		}
		.row.selected {
			border-color: var(--color-primary);
			box-shadow: 0 0 0 2px var(--color-primary);
		}
		input {
			width: 20px;
			height: 20px;
			margin: 0;
		}
		.thumb {
			display: block;
			width: 72px;
			height: 54px;
			border-radius: 8px;
			overflow: hidden;
			background: var(--color-surface-alt);
		}
		.title {
			font-weight: 600;
			color: var(--color-text);
			text-decoration: none;
		}
		.meta {
			margin: 2px 0 0;
			color: var(--color-muted);
			font-size: 0.9rem;
		}
	`,
})
export class RecipeRow {
	readonly i18n = inject(I18nService);

	readonly recipe = input.required<RecipeSummary>();
	readonly selected = input(false);
	readonly toggle = output<void>();
}

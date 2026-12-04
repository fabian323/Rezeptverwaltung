import { Component, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18nService } from '../core/i18n.service';
import { RecipeSummary } from '../core/recipe.models';
import { ProtectedImage } from './protected-image';

/** Rezeptkachel der Übersicht (US3, T054): Auswahl-Checkbox, Vorschaubild (lazy), Titel und Eckdaten. */
@Component({
	selector: 'app-recipe-card',
	imports: [RouterLink, ProtectedImage],
	template: `
		<article class="card" data-testid="recipe-card" [class.selected]="selected()">
			<label class="select">
				<input type="checkbox" data-testid="select-recipe" [checked]="selected()"
					[attr.aria-label]="i18n.t('bulk.select', { title: recipe().title })" (change)="toggle.emit()" />
			</label>
			<a class="media" tabindex="-1" aria-hidden="true" [routerLink]="['/rezepte', recipe().id]">
				@if (recipe().thumbUrl; as url) {
					<app-protected-image [src]="url" [alt]="recipe().title" [lazy]="true" />
				} @else {
					<span class="no-image">{{ i18n.t('recipes.noImage') }}</span>
				}
			</a>
			<div class="body">
				<a class="title" [routerLink]="['/rezepte', recipe().id]">{{ recipe().title }}</a>
				<p class="meta">
					{{ i18n.t('recipe.minutes', { count: recipe().prepMinutes }) }}
					· {{ i18n.t('recipe.servings') }}: {{ recipe().servings }}
				</p>
				@if (recipe().categories.length > 0) {
					<ul class="chips">
						@for (category of recipe().categories; track category.id) {
							<li>{{ category.name }}</li>
						}
					</ul>
				}
			</div>
		</article>
	`,
	styles: `
		:host {
			display: block;
			height: 100%;
		}
		.card {
			position: relative;
			display: flex;
			flex-direction: column;
			height: 100%;
			border-radius: var(--radius);
			border: 1px solid var(--color-border);
			background: var(--color-surface);
			overflow: hidden;
		}
		.card.selected {
			border-color: var(--color-primary);
			box-shadow: 0 0 0 2px var(--color-primary);
		}
		.select {
			position: absolute;
			top: 8px;
			left: 8px;
			z-index: 1;
			display: grid;
			place-items: center;
			width: var(--touch-target);
			height: var(--touch-target);
			border-radius: 8px;
			background: var(--color-surface);
		}
		.select input {
			width: 20px;
			height: 20px;
			margin: 0;
		}
		.media {
			display: block;
			aspect-ratio: 4 / 3;
			background: var(--color-surface-alt);
		}
		.no-image {
			display: grid;
			place-items: center;
			height: 100%;
			color: var(--color-muted);
		}
		.body {
			display: flex;
			flex-direction: column;
			gap: 6px;
			padding: 12px;
		}
		.title {
			font-weight: 600;
			font-size: 1.05rem;
			color: var(--color-text);
			text-decoration: none;
		}
		.meta {
			margin: 0;
			color: var(--color-muted);
			font-size: 0.9rem;
		}
		.chips {
			display: flex;
			flex-wrap: wrap;
			gap: 6px;
			margin: 0;
			padding: 0;
			list-style: none;
		}
		.chips li {
			padding: 2px 10px;
			border-radius: 999px;
			background: var(--color-surface-alt);
			font-size: 0.85rem;
		}
	`,
})
export class RecipeCard {
	readonly i18n = inject(I18nService);

	readonly recipe = input.required<RecipeSummary>();
	readonly selected = input(false);
	readonly toggle = output<void>();
}

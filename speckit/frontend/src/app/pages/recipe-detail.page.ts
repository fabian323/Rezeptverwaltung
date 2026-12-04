import { computed, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, map, of, switchMap, tap } from 'rxjs';
import { ApiService } from '../core/api.service';
import { formatIngredient } from '../core/recipe.format';
import { scaleIngredient } from '../core/scaling';
import { I18nService } from '../core/i18n.service';
import { RecipeDetail, RecipeIngredient } from '../core/recipe.models';
import { RecipeService } from '../core/recipe.service';
import { ConfirmDialog } from '../shared/confirm-dialog';
import { PdfExportDialog } from '../shared/pdf-export-dialog';
import { ProtectedImage } from '../shared/protected-image';
import { ServingsControl } from '../shared/servings-control';

/**
 * Detailansicht eines Rezepts (US2, FR-013/FR-014). Alle Angaben und Bilder; Bearbeiten und Löschen
 * nur, wenn der Server „canEdit“ meldet. Löschen erst nach Bestätigung im Dialog.
 */
@Component({
	selector: 'app-recipe-detail-page',
	imports: [RouterLink, ProtectedImage, ConfirmDialog, ServingsControl, PdfExportDialog],
	template: `
		@if (loading()) {
			<p class="status" role="status">{{ i18n.t('common.loading') }}</p>
		} @else if (error(); as message) {
			<div class="notice" role="alert">{{ message }}</div>
			<p><a routerLink="/rezepte">{{ i18n.t('common.backToStart') }}</a></p>
		} @else if (recipe(); as r) {
			<article class="recipe">
				<header class="head">
					<div>
						<a routerLink="/rezepte" class="back">{{ i18n.t('common.backToStart') }}</a>
						<h1>{{ r.title }}</h1>
					</div>
					@if (r.canEdit) {
						<div class="actions">
							<a class="button" data-testid="edit-link" [routerLink]="['/rezepte', r.id, 'bearbeiten']">
								{{ i18n.t('common.edit') }}
							</a>
							<button type="button" class="danger" data-testid="delete-button" (click)="confirmOpen.set(true)">
								{{ i18n.t('common.delete') }}
							</button>
						</div>
					}
				</header>

				@if (deleteError(); as message) {
					<div class="notice" role="alert">{{ message }}</div>
				}

				<p class="meta">
					{{ i18n.t('recipe.prepTime') }}: {{ i18n.t('recipe.minutes', { count: r.prepMinutes }) }}
					· {{ i18n.t('recipe.servings') }}: {{ r.servings }}
					· {{ i18n.t('recipe.creator', { name: r.creator.name }) }}
				</p>

				<div class="portion-tools">
					<app-servings-control [value]="servings()" (valueChange)="servings.set($event)" />
					<a class="button" data-testid="cook-link" [routerLink]="['/rezepte', r.id, 'kochen']"
						[queryParams]="{ portionen: servings() }">{{ i18n.t('recipe.cook') }}</a>
					<button type="button" data-testid="pdf-button" (click)="pdfOpen.set(true)">
						{{ i18n.t('recipe.pdf') }}
					</button>
				</div>
				@if (servings() !== r.servings) {
					<p class="muted" role="status">{{ i18n.t('servings.adjusted', { count: servings() }) }}</p>
				}

				@if (r.description) {
					<p class="description">{{ r.description }}</p>
				}

				@if (r.categories.length > 0) {
					<ul class="chips" [attr.aria-label]="i18n.t('recipe.categories')">
						@for (category of r.categories; track category.id) {
							<li>{{ category.name }}</li>
						}
					</ul>
				}

				<section>
					<h2>{{ i18n.t('recipe.ingredients') }}</h2>
					<ul class="ingredients">
						@for (ingredient of scaledIngredients(); track $index) {
							<li>{{ line(ingredient) }}</li>
						}
					</ul>
				</section>

				<section>
					<h2>{{ i18n.t('recipe.steps') }}</h2>
					<ol class="steps">
						@for (step of r.steps; track $index) {
							<li>{{ step }}</li>
						}
					</ol>
				</section>

				<section>
					<h2>{{ i18n.t('recipe.images') }}</h2>
					@if (r.images.length === 0) {
						<p class="muted">{{ i18n.t('recipe.noImages') }}</p>
					} @else {
						<div class="gallery">
							@for (image of r.images; track image.id) {
								<figure>
									<app-protected-image [src]="image.url" [alt]="r.title" />
								</figure>
							}
						</div>
					}
				</section>
			</article>
		}

		@if (pdfOpen() && recipe(); as r) {
			<app-pdf-export-dialog [recipeIds]="[r.id]" [servings]="pdfServings()" (closed)="pdfOpen.set(false)" />
		}

		<app-confirm-dialog
			[open]="confirmOpen()"
			[title]="i18n.t('recipe.deleteTitle')"
			[message]="deleteMessage()"
			[confirmLabel]="i18n.t('common.delete')"
			(confirmed)="onDeleteConfirmed()"
			(cancelled)="confirmOpen.set(false)" />
	`,
	styles: `
		.head {
			display: flex;
			flex-wrap: wrap;
			justify-content: space-between;
			align-items: flex-start;
			gap: 12px;
		}
		h1 {
			margin: 4px 0 0;
			font-size: 1.8rem;
		}
		h2 {
			font-size: 1.2rem;
			margin: 24px 0 8px;
		}
		.back {
			font-size: 0.95rem;
		}
		.actions {
			display: flex;
			gap: 8px;
			flex-wrap: wrap;
		}
		.button,
		button {
			display: inline-flex;
			align-items: center;
			min-height: var(--touch-target);
			padding: 0 16px;
			border-radius: 8px;
			border: 1px solid var(--color-border);
			background: var(--color-primary);
			color: var(--color-primary-text);
			font: inherit;
			text-decoration: none;
			cursor: pointer;
		}
		button.danger {
			background: var(--color-danger);
			color: var(--color-primary-text);
			border-color: var(--color-danger);
		}
		.meta,
		.muted {
			color: var(--color-muted);
		}
		.portion-tools {
			display: flex;
			flex-wrap: wrap;
			align-items: center;
			gap: 12px;
			margin: 12px 0 4px;
		}
		.chips {
			display: flex;
			flex-wrap: wrap;
			gap: 8px;
			list-style: none;
			padding: 0;
		}
		.chips li {
			padding: 4px 12px;
			border-radius: 999px;
			background: var(--color-surface-alt);
		}
		.ingredients,
		.steps {
			padding-left: 1.2em;
		}
		.gallery {
			display: grid;
			grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
			gap: 12px;
		}
		figure {
			margin: 0;
			aspect-ratio: 4 / 3;
			border-radius: var(--radius);
			overflow: hidden;
			border: 1px solid var(--color-border);
		}
		.notice {
			padding: 12px;
			border-radius: 8px;
			background: var(--color-surface-alt);
			color: var(--color-danger);
		}
		.status {
			color: var(--color-muted);
		}
	`,
})
export class RecipeDetailPage {
	readonly i18n = inject(I18nService);
	private readonly api = inject(ApiService);
	private readonly recipeService = inject(RecipeService);
	private readonly router = inject(Router);
	private readonly route = inject(ActivatedRoute);

	readonly recipe = signal<RecipeDetail | null>(null);
	readonly loading = signal(true);
	readonly error = signal<string | null>(null);
	readonly confirmOpen = signal(false);
	readonly pdfOpen = signal(false);
	readonly deleteError = signal<string | null>(null);
	/** Gewählte Portionszahl; gilt nur für die Anzeige, das Rezept bleibt unverändert (FR-030). */
	readonly servings = signal(0);
	readonly scaledIngredients = computed(() => {
		const r = this.recipe();
		if (!r) {
			return [];
		}
		return r.ingredients.map((ingredient) => scaleIngredient(ingredient, r.servings, this.servings()));
	});

	constructor() {
		this.route.paramMap
			.pipe(
				map((params) => Number(params.get('id'))),
				tap(() => {
					this.loading.set(true);
					this.error.set(null);
				}),
				switchMap((id) =>
					this.recipeService.getRecipe(id).pipe(
						catchError((failure: unknown) => {
							this.error.set(this.api.errorMessage(failure));
							return of(null);
						}),
					),
				),
				takeUntilDestroyed(),
			)
			.subscribe((detail) => {
				this.recipe.set(detail);
				if (detail) {
					this.servings.set(detail.servings);
				}
				this.loading.set(false);
			});
	}

	/** Portionszahl für den PDF-Export: dieselbe Zahl, die die Anzeige nutzt. */
	readonly pdfServings = computed(() => {
		const r = this.recipe();
		return r ? { [r.id]: this.servings() } : null;
	});

	line(ingredient: RecipeIngredient): string {
		return formatIngredient(ingredient, this.i18n.language());
	}

	deleteMessage(): string {
		const title = this.recipe()?.title ?? '';
		return this.i18n.t('recipe.deleteMessage', { title });
	}

	/** Wird erst nach Klick auf „Löschen“ im Dialog ausgeführt (FR-014). */
	onDeleteConfirmed(): void {
		const detail = this.recipe();
		this.confirmOpen.set(false);
		if (!detail || !detail.canEdit) {
			return;
		}
		this.deleteError.set(null);
		this.recipeService.deleteRecipe(detail.id).subscribe({
			next: () => {
				void this.router.navigateByUrl('/rezepte');
			},
			error: (failure: unknown) => {
				this.deleteError.set(this.api.errorMessage(failure));
			},
		});
	}
}

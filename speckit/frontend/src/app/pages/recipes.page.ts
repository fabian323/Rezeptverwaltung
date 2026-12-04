import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { BehaviorSubject, catchError, map, of, switchMap, tap } from 'rxjs';
import { ApiService } from '../core/api.service';
import { I18nService } from '../core/i18n.service';
import {
	BulkDeleteResult,
	Category,
	DEFAULT_RECIPE_FILTERS,
	hasActiveFilters,
	RecipeFilters,
	RecipeSummary,
} from '../core/recipe.models';
import { RecipeService } from '../core/recipe.service';
import { ConfirmDialog } from '../shared/confirm-dialog';
import { FilterBar } from '../shared/filter-bar';
import { PdfExportDialog } from '../shared/pdf-export-dialog';
import { RecipeCard } from '../shared/recipe-card';
import { RecipeRow } from '../shared/recipe-row';

type ViewMode = 'grid' | 'list';
const VIEW_STORAGE_KEY = 'rezept.recipeView';

type SearchResult = { readonly ok: true; readonly list: RecipeSummary[] } | { readonly ok: false; readonly message: string };

/**
 * Rezeptübersicht (US3, FR-015, T056): Kacheln oder Liste, Suche und Filter, Mehrfachauswahl mit Löschen
 * nach Bestätigung sowie PDF-Export der Auswahl (US6). Die Einkaufsliste folgt mit US5.
 * Auswahl bleibt nur für Rezepte erhalten, die in der aktuellen Trefferliste stehen.
 */
@Component({
	selector: 'app-recipes-page',
	imports: [RouterLink, FilterBar, RecipeCard, RecipeRow, ConfirmDialog, PdfExportDialog],
	template: `
		<section class="overview">
			<header class="head">
				<h1>{{ i18n.t('nav.recipes') }}</h1>
				<a class="button" data-testid="new-recipe" routerLink="/rezepte/neu">{{ i18n.t('recipe.new') }}</a>
			</header>

			<app-filter-bar [filters]="filters()" [categories]="categories()" (filtersChange)="onFiltersChange($event)" />

			<div class="toolbar">
				@if (!loading() && !error()) {
					<p class="count" role="status">{{ i18n.t('recipes.hits', { count: recipes().length }) }}</p>
				}
				<div class="views" role="group" [attr.aria-label]="i18n.t('recipes.view')">
					<button type="button" data-testid="view-grid" [attr.aria-pressed]="view() === 'grid'"
						(click)="setView('grid')">{{ i18n.t('recipes.viewGrid') }}</button>
					<button type="button" data-testid="view-list" [attr.aria-pressed]="view() === 'list'"
						(click)="setView('list')">{{ i18n.t('recipes.viewList') }}</button>
				</div>
			</div>

			@if (notice(); as message) {
				<div class="notice" role="status">{{ message }}</div>
			}

			@if (error(); as message) {
				<div class="notice" role="alert">{{ message }}</div>
				<p><button type="button" (click)="reload()">{{ i18n.t('recipes.retry') }}</button></p>
			} @else if (loading() && recipes().length === 0) {
				<p class="status" role="status">{{ i18n.t('common.loading') }}</p>
			} @else if (recipes().length === 0) {
				<div class="empty">
					@if (hasFilters()) {
						<h2>{{ i18n.t('recipes.noResults') }}</h2>
						<p>{{ i18n.t('recipes.noResultsHint') }}</p>
						<button type="button" data-testid="reset-filters" (click)="resetFilters()">
							{{ i18n.t('filter.reset') }}
						</button>
					} @else {
						<h2>{{ i18n.t('recipes.empty') }}</h2>
						<a routerLink="/rezepte/neu">{{ i18n.t('recipe.new') }}</a>
					}
				</div>
			} @else if (view() === 'grid') {
				<ul class="grid">
					@for (recipe of recipes(); track recipe.id) {
						<li>
							<app-recipe-card [recipe]="recipe" [selected]="isSelected(recipe.id)"
								(toggle)="toggleSelect(recipe.id)" />
						</li>
					}
				</ul>
			} @else {
				<ul class="list">
					@for (recipe of recipes(); track recipe.id) {
						<li>
							<app-recipe-row [recipe]="recipe" [selected]="isSelected(recipe.id)"
								(toggle)="toggleSelect(recipe.id)" />
						</li>
					}
				</ul>
			}

			@if (selectionCount() > 0) {
				<div class="bulk-bar" role="region" [attr.aria-label]="i18n.t('bulk.selected', { count: selectionCount() })">
					<span data-testid="selection-count">{{ i18n.t('bulk.selected', { count: selectionCount() }) }}</span>
					<button type="button" class="danger" data-testid="bulk-delete" [disabled]="busy()"
						(click)="confirmOpen.set(true)">{{ i18n.t('common.delete') }}</button>
					<button type="button" data-testid="bulk-pdf" [disabled]="busy()"
						(click)="pdfOpen.set(true)">{{ i18n.t('bulk.pdf') }}</button>
					<button type="button" data-testid="bulk-shopping" disabled
						[attr.title]="i18n.t('bulk.comingSoon')">{{ i18n.t('nav.shopping') }}</button>
					<button type="button" data-testid="bulk-clear" (click)="clearSelection()">
						{{ i18n.t('bulk.clear') }}
					</button>
				</div>
			}
		</section>

		@if (pdfOpen()) {
			<app-pdf-export-dialog [recipeIds]="selectedIds()" (closed)="pdfOpen.set(false)" />
		}

		<app-confirm-dialog
			[open]="confirmOpen()"
			[title]="i18n.t('bulk.deleteTitle')"
			[message]="bulkDeleteMessage()"
			[confirmLabel]="i18n.t('common.delete')"
			(confirmed)="confirmDelete()"
			(cancelled)="confirmOpen.set(false)" />
	`,
	styles: `
		.head {
			display: flex;
			flex-wrap: wrap;
			justify-content: space-between;
			align-items: center;
			gap: 12px;
			margin-bottom: 16px;
		}
		h1 {
			margin: 0;
			font-size: 1.8rem;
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
			border-color: var(--color-danger);
			color: var(--color-primary-text);
		}
		button:disabled {
			opacity: 0.5;
			cursor: default;
		}
		.toolbar {
			display: flex;
			flex-wrap: wrap;
			justify-content: space-between;
			align-items: center;
			gap: 12px;
			margin-bottom: 12px;
		}
		.count {
			margin: 0;
			color: var(--color-muted);
		}
		.views {
			display: inline-flex;
			gap: 6px;
		}
		.views button {
			background: var(--color-surface);
			color: var(--color-text);
		}
		.views button[aria-pressed='true'] {
			background: var(--color-primary);
			color: var(--color-primary-text);
		}
		.grid {
			display: grid;
			grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
			gap: 12px;
			margin: 0;
			padding: 0;
			list-style: none;
		}
		.list {
			display: grid;
			gap: 8px;
			margin: 0;
			padding: 0;
			list-style: none;
		}
		.notice {
			padding: 12px;
			margin-bottom: 12px;
			border-radius: 8px;
			background: var(--color-surface-alt);
		}
		.notice[role='alert'] {
			color: var(--color-danger);
		}
		.empty {
			padding: 32px 0;
			text-align: center;
			color: var(--color-muted);
		}
		.status {
			color: var(--color-muted);
		}
		.bulk-bar {
			position: sticky;
			bottom: 12px;
			display: flex;
			flex-wrap: wrap;
			align-items: center;
			gap: 8px;
			margin-top: 16px;
			padding: 12px;
			border-radius: var(--radius);
			background: var(--color-surface);
			border: 1px solid var(--color-border);
			box-shadow: 0 4px 16px rgb(0 0 0 / 0.12);
		}
		.bulk-bar span {
			margin-right: auto;
			font-weight: 600;
		}
	`,
})
export class RecipesPage {
	readonly i18n = inject(I18nService);
	private readonly api = inject(ApiService);
	private readonly recipeService = inject(RecipeService);

	readonly view = signal<ViewMode>(readStoredView());
	readonly categories = signal<readonly Category[]>([]);
	readonly filters = signal<RecipeFilters>(DEFAULT_RECIPE_FILTERS);
	readonly recipes = signal<readonly RecipeSummary[]>([]);
	readonly loading = signal(true);
	readonly error = signal<string | null>(null);
	readonly selected = signal<ReadonlySet<number>>(new Set());
	readonly selectionCount = computed(() => this.selected().size);
	readonly selectedIds = computed(() => [...this.selected()]);
	readonly pdfOpen = signal(false);
	readonly hasFilters = computed(() => hasActiveFilters(this.filters()));
	readonly confirmOpen = signal(false);
	readonly busy = signal(false);
	readonly notice = signal<string | null>(null);

	private readonly requests = new BehaviorSubject<RecipeFilters>(DEFAULT_RECIPE_FILTERS);

	constructor() {
		this.recipeService
			.getCategories()
			.pipe(catchError(() => of([] as Category[])), takeUntilDestroyed())
			.subscribe((list) => this.categories.set(list));

		this.requests
			.pipe(
				tap(() => {
					this.loading.set(true);
					this.error.set(null);
				}),
				switchMap((filters) =>
					this.recipeService.searchRecipes(filters).pipe(
						map((list): SearchResult => ({ ok: true, list })),
						catchError((failure: unknown) =>
							of<SearchResult>({ ok: false, message: this.api.errorMessage(failure) }),
						),
					),
				),
				takeUntilDestroyed(),
			)
			.subscribe((result) => {
				this.loading.set(false);
				if (!result.ok) {
					this.error.set(result.message);
					return;
				}
				this.recipes.set(result.list);
				const visible = new Set(result.list.map((recipe) => recipe.id));
				this.selected.update((current) => new Set([...current].filter((id) => visible.has(id))));
			});
	}

	onFiltersChange(next: RecipeFilters): void {
		this.filters.set(next);
		this.requests.next(next);
	}

	resetFilters(): void {
		this.onFiltersChange(DEFAULT_RECIPE_FILTERS);
	}

	reload(): void {
		this.requests.next(this.filters());
	}

	setView(mode: ViewMode): void {
		this.view.set(mode);
		try {
			localStorage.setItem(VIEW_STORAGE_KEY, mode);
		} catch {
			// Speicher nicht verfügbar: Ansicht gilt nur für diese Sitzung
		}
	}

	isSelected(id: number): boolean {
		return this.selected().has(id);
	}

	toggleSelect(id: number): void {
		this.selected.update((current) => {
			const next = new Set(current);
			if (next.has(id)) {
				next.delete(id);
			} else {
				next.add(id);
			}
			return next;
		});
	}

	clearSelection(): void {
		this.selected.set(new Set());
	}

	bulkDeleteMessage(): string {
		return this.i18n.t('bulk.deleteMessage', { count: this.selectionCount() });
	}

	/** Löscht erst nach Bestätigung; der Server entscheidet, welche Rezepte erlaubt sind. */
	confirmDelete(): void {
		const ids = [...this.selected()];
		this.confirmOpen.set(false);
		if (ids.length === 0) {
			return;
		}
		this.busy.set(true);
		this.notice.set(null);
		this.recipeService.bulkDelete(ids).subscribe({
			next: (result: BulkDeleteResult) => {
				this.busy.set(false);
				this.notice.set(
					result.skipped.length > 0
						? this.i18n.t('bulk.result', { deleted: result.deleted.length, skipped: result.skipped.length })
						: this.i18n.t('bulk.deleted', { count: result.deleted.length }),
				);
				this.clearSelection();
				this.reload();
			},
			error: (failure: unknown) => {
				this.busy.set(false);
				this.notice.set(this.api.errorMessage(failure));
			},
		});
	}
}

function readStoredView(): ViewMode {
	try {
		return localStorage.getItem(VIEW_STORAGE_KEY) === 'list' ? 'list' : 'grid';
	} catch {
		return 'grid';
	}
}

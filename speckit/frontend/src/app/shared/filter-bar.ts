import { Component, ElementRef, inject, input, output, Signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { debounceTime, filter, Subject } from 'rxjs';
import { I18nService } from '../core/i18n.service';
import { TranslationKey } from '../core/i18n/de';
import {
	Category,
	DEFAULT_RECIPE_FILTERS,
	hasActiveFilters,
	RecipeFilters,
	RecipeSort,
} from '../core/recipe.models';

/** Wartezeit der Suche während der Eingabe (research.md R-07). */
export const SEARCH_DEBOUNCE_MS = 250;

const MINUTE_OPTIONS = [15, 30, 45, 60, 90, 120] as const;
const SORT_OPTIONS: readonly { value: RecipeSort; labelKey: TranslationKey }[] = [
	{ value: 'title', labelKey: 'sort.title' },
	{ value: 'newest', labelKey: 'sort.newest' },
	{ value: 'time', labelKey: 'sort.time' },
];

/**
 * Filterleiste der Übersicht (US3, FR-021/FR-022, T055): Suchfeld mit 250 ms Verzögerung, Kategorie-Chips,
 * maximale Dauer, Sortierung und Zurücksetzen. Die Leiste meldet den neuen Zustand; die Seite lädt neu.
 */
@Component({
	selector: 'app-filter-bar',
	template: `
		<section class="filter-bar" [attr.aria-label]="i18n.t('filter.heading')">
			<label class="search">
				<span class="visually-hidden">{{ i18n.t('filter.search') }}</span>
				<input #searchInput type="search" data-testid="search-input" [value]="filters().q"
					[placeholder]="i18n.t('filter.searchPlaceholder')" (input)="onQueryInput(searchInput.value)" />
			</label>

			<div class="controls">
				<label>
					<span>{{ i18n.t('filter.maxTime') }}</span>
					<select data-testid="max-minutes" (change)="setMaxMinutes($event)">
						<option value="" [selected]="filters().maxMinutes === null">{{ i18n.t('filter.anyTime') }}</option>
						@for (minutes of minuteOptions; track minutes) {
							<option [value]="minutes" [selected]="filters().maxMinutes === minutes">
								{{ i18n.t('filter.upTo', { count: minutes }) }}
							</option>
						}
					</select>
				</label>
				<label>
					<span>{{ i18n.t('filter.sort') }}</span>
					<select data-testid="sort" (change)="setSort($event)">
						@for (option of sortOptions; track option.value) {
							<option [value]="option.value" [selected]="filters().sort === option.value">
								{{ i18n.t(option.labelKey) }}
							</option>
						}
					</select>
				</label>
				<button type="button" data-testid="filter-reset" [disabled]="!active()" (click)="reset()">
					{{ i18n.t('filter.reset') }}
				</button>
			</div>

			@if (categories().length > 0) {
				<div class="chips" role="group" [attr.aria-label]="i18n.t('recipe.categories')">
					@for (category of categories(); track category.id) {
						<button type="button" class="chip" data-testid="category-chip"
							[attr.aria-pressed]="isSelected(category)" (click)="toggleCategory(category)">
							{{ category.name }}
						</button>
					}
				</div>
			}
		</section>
	`,
	styles: `
		.filter-bar {
			display: grid;
			gap: 12px;
			margin-bottom: 16px;
		}
		.search input {
			width: 100%;
		}
		.controls {
			display: flex;
			flex-wrap: wrap;
			align-items: flex-end;
			gap: 12px;
		}
		.controls label {
			display: grid;
			gap: 4px;
			font-size: 0.9rem;
			color: var(--color-muted);
		}
		.controls button {
			align-self: flex-end;
		}
		.chips {
			display: flex;
			flex-wrap: wrap;
			gap: 8px;
		}
		.chip {
			min-height: var(--touch-target);
			padding: 0 14px;
			border-radius: 999px;
		}
		button:disabled {
			opacity: 0.5;
			cursor: default;
		}
	`,
})
export class FilterBar {
	readonly i18n = inject(I18nService);
	readonly minuteOptions = MINUTE_OPTIONS;
	readonly sortOptions = SORT_OPTIONS;

	readonly filters = input.required<RecipeFilters>();
	readonly categories = input<readonly Category[]>([]);
	readonly filtersChange = output<RecipeFilters>();

	private readonly searchInput: Signal<ElementRef<HTMLInputElement>> = viewChild.required<ElementRef<HTMLInputElement>>('searchInput');
	private readonly typed = new Subject<string>();

	constructor() {
		this.typed
			.pipe(
				debounceTime(SEARCH_DEBOUNCE_MS),
				filter((text) => text !== this.filters().q),
				takeUntilDestroyed(),
			)
			.subscribe((text) => this.filtersChange.emit({ ...this.filters(), q: text }));
	}

	active(): boolean {
		return hasActiveFilters(this.filters());
	}

	onQueryInput(text: string): void {
		this.typed.next(text);
	}

	isSelected(category: Category): boolean {
		return this.filters().categoryIds.includes(category.id);
	}

	toggleCategory(category: Category): void {
		const current = this.filters().categoryIds;
		const next = current.includes(category.id)
			? current.filter((id) => id !== category.id)
			: [...current, category.id];
		this.filtersChange.emit({ ...this.filters(), categoryIds: next });
	}

	setMaxMinutes(event: Event): void {
		const value = (event.target as HTMLSelectElement).value;
		this.filtersChange.emit({ ...this.filters(), maxMinutes: value === '' ? null : Number(value) });
	}

	setSort(event: Event): void {
		const value = (event.target as HTMLSelectElement).value as RecipeSort;
		this.filtersChange.emit({ ...this.filters(), sort: value });
	}

	/** Setzt alle Filter und den Suchtext zurück; eine noch ausstehende Eingabe darf nicht mehr greifen. */
	reset(): void {
		this.typed.next('');
		this.searchInput().nativeElement.value = '';
		this.filtersChange.emit(DEFAULT_RECIPE_FILTERS);
	}
}

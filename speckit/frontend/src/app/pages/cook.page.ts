import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, combineLatest, map, of, switchMap, tap } from 'rxjs';
import { ApiService } from '../core/api.service';
import { I18nService } from '../core/i18n.service';
import { formatIngredient } from '../core/recipe.format';
import { MAX_SERVINGS, MIN_SERVINGS, scaleIngredient } from '../core/scaling';
import { RecipeDetail, RecipeIngredient } from '../core/recipe.models';
import { RecipeService } from '../core/recipe.service';

/** Minimal benötigte Form der Screen Wake Lock API (nicht in allen Browsern vorhanden). */
interface WakeLockSentinelLike {
	released: boolean;
	release(): Promise<void>;
}
interface WakeLockLike {
	request(type: 'screen'): Promise<WakeLockSentinelLike>;
}

/** Portionszahl aus der Adresse; ungültige Werte ergeben null (dann gelten die Portionen des Rezepts). */
function parseServings(raw: string | null): number | null {
	if (raw === null) {
		return null;
	}
	const value = Number(raw);
	return Number.isInteger(value) && value >= MIN_SERVINGS && value <= MAX_SERVINGS ? value : null;
}

/**
 * Kochansicht (US4 AC4, T062): skalierte Zutaten, danach je ein Schritt groß mit Weiter und Zurück.
 * Der Bildschirm bleibt an, wenn das Gerät eine Wake Lock unterstützt; die Anforderung wird nach der
 * Rückkehr in die App erneuert und beim Verlassen der Seite freigegeben.
 */
@Component({
	selector: 'app-cook-page',
	imports: [RouterLink],
	template: `
		@if (loading()) {
			<p class="status" role="status">{{ i18n.t('common.loading') }}</p>
		} @else if (error(); as message) {
			<div class="notice" role="alert">{{ message }}</div>
			<p><a routerLink="/rezepte">{{ i18n.t('common.backToStart') }}</a></p>
		} @else if (recipe(); as r) {
			<article class="cook">
				<header>
					<a class="back" [routerLink]="['/rezepte', r.id]">{{ i18n.t('cook.backToRecipe') }}</a>
					<h1>{{ r.title }}</h1>
					<p class="meta">{{ i18n.t('cook.servingsFor', { count: servings() }) }}</p>
				</header>

				@if (position() === 0) {
					<section class="overview">
						<h2>{{ i18n.t('cook.ingredients') }}</h2>
						<ul>
							@for (ingredient of scaledIngredients(); track $index) {
								<li>{{ line(ingredient) }}</li>
							}
						</ul>
					</section>
				} @else {
					<p class="progress" aria-live="polite">
						{{ i18n.t('cook.stepOf', { no: position(), total: stepCount() }) }}
					</p>
					<p class="step" data-testid="cook-step">{{ currentStep() }}</p>
				}

				<nav class="controls" [attr.aria-label]="i18n.t('cook.controls')">
					<button type="button" class="secondary" data-testid="cook-prev" [disabled]="position() === 0"
						(click)="move(-1)">{{ i18n.t('cook.prev') }}</button>
					<button type="button" class="primary" data-testid="cook-next" [disabled]="position() >= stepCount()"
						(click)="move(1)">{{ i18n.t('cook.next') }}</button>
				</nav>

				@if (position() > 0 && position() === stepCount()) {
					<p class="done">{{ i18n.t('cook.done') }}</p>
				}
			</article>
		}
	`,
	styles: `
		h1 {
			margin: 4px 0;
			font-size: 1.6rem;
		}
		h2 {
			font-size: 1.2rem;
		}
		.back,
		.meta {
			color: var(--color-muted);
		}
		.overview ul {
			padding-left: 1.2em;
			font-size: 1.15rem;
			line-height: 1.7;
		}
		.progress {
			margin: 8px 0 0;
			color: var(--color-muted);
		}
		.step {
			min-height: 40vh;
			padding: 16px 0;
			font-size: 1.6rem;
			line-height: 1.5;
		}
		.controls {
			position: sticky;
			bottom: 0;
			display: grid;
			grid-template-columns: 1fr 1fr;
			gap: 12px;
			padding: 12px 0;
			background: var(--color-bg);
		}
		.controls button {
			min-height: 56px;
			font-size: 1.2rem;
			border-radius: var(--radius);
			border: 1px solid var(--color-border);
			cursor: pointer;
		}
		.controls .primary {
			background: var(--color-primary);
			color: var(--color-primary-text);
			border-color: var(--color-primary);
		}
		.controls .secondary {
			background: var(--color-surface);
			color: var(--color-text);
		}
		.controls button:disabled {
			opacity: 0.4;
			cursor: default;
		}
		.done {
			font-size: 1.2rem;
			font-weight: 600;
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
export class CookPage {
	readonly i18n = inject(I18nService);
	private readonly api = inject(ApiService);
	private readonly recipeService = inject(RecipeService);
	private readonly route = inject(ActivatedRoute);
	private readonly destroyRef = inject(DestroyRef);

	readonly recipe = signal<RecipeDetail | null>(null);
	readonly loading = signal(true);
	readonly error = signal<string | null>(null);
	readonly servings = signal(MIN_SERVINGS);
	/** 0 = Zutaten, 1 … n = Schritt Nummer (position). */
	readonly position = signal(0);

	readonly stepCount = computed(() => this.recipe()?.steps.length ?? 0);
	readonly currentStep = computed(() => this.recipe()?.steps[this.position() - 1] ?? '');
	readonly scaledIngredients = computed<readonly RecipeIngredient[]>(() => {
		const r = this.recipe();
		if (!r) {
			return [];
		}
		return r.ingredients.map((ingredient) => scaleIngredient(ingredient, r.servings, this.servings()));
	});

	private sentinel: WakeLockSentinelLike | null = null;

	constructor() {
		const onVisibilityChange = (): void => {
			if (document.visibilityState === 'visible') {
				void this.acquireWakeLock();
			}
		};
		document.addEventListener('visibilitychange', onVisibilityChange);
		this.destroyRef.onDestroy(() => {
			document.removeEventListener('visibilitychange', onVisibilityChange);
			void this.releaseWakeLock();
		});
		void this.acquireWakeLock();

		combineLatest([this.route.paramMap, this.route.queryParamMap])
			.pipe(
				map(([params, query]) => ({
					id: Number(params.get('id')),
					requested: parseServings(query.get('portionen')),
				})),
				tap(() => {
					this.loading.set(true);
					this.error.set(null);
					this.position.set(0);
				}),
				switchMap(({ id, requested }) =>
					this.recipeService.getRecipe(id).pipe(
						map((detail) => ({ detail, requested })),
						catchError((failure: unknown) => {
							this.error.set(this.api.errorMessage(failure));
							return of(null);
						}),
					),
				),
				takeUntilDestroyed(),
			)
			.subscribe((result) => {
				this.loading.set(false);
				if (!result) {
					return;
				}
				this.recipe.set(result.detail);
				this.servings.set(result.requested ?? result.detail.servings);
			});
	}

	line(ingredient: RecipeIngredient): string {
		return formatIngredient(ingredient, this.i18n.language());
	}

	move(delta: number): void {
		const next = this.position() + delta;
		if (next >= 0 && next <= this.stepCount()) {
			this.position.set(next);
		}
	}

	private async acquireWakeLock(): Promise<void> {
		const wakeLock = (navigator as Navigator & { wakeLock?: WakeLockLike }).wakeLock;
		if (!wakeLock || (this.sentinel && !this.sentinel.released)) {
			return;
		}
		try {
			this.sentinel = await wakeLock.request('screen');
		} catch {
			// nicht erlaubt oder nicht verfügbar: die Seite funktioniert trotzdem
			this.sentinel = null;
		}
	}

	private async releaseWakeLock(): Promise<void> {
		const current = this.sentinel;
		this.sentinel = null;
		if (current && !current.released) {
			try {
				await current.release();
			} catch {
				// bereits freigegeben
			}
		}
	}
}

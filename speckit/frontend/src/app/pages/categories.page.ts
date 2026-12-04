import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { I18nService } from '../core/i18n.service';
import { Category } from '../core/recipe.models';
import { RecipeService } from '../core/recipe.service';
import { ConfirmDialog } from '../shared/confirm-dialog';

/**
 * Kategorienverwaltung (FR-016, T049). Anlegen, umbenennen und löschen; Löschen entfernt nur die
 * Zuordnungen. Die Berechtigung prüft der Server (nur Mandantenadministratoren); Fehler zeigt die Seite an.
 */
@Component({
	selector: 'app-categories-page',
	imports: [FormsModule, RouterLink, ConfirmDialog],
	template: `
		<header class="head">
			<a routerLink="/rezepte" class="back">{{ i18n.t('common.backToStart') }}</a>
			<h1>{{ i18n.t('categories.heading') }}</h1>
		</header>

		@if (message(); as text) {
			<p class="notice" role="alert" data-testid="categories-error">{{ text }}</p>
		}

		<form class="add" (ngSubmit)="create()" novalidate>
			<label for="new-category">{{ i18n.t('categories.name') }}</label>
			<div class="row">
				<input id="new-category" name="newName" [(ngModel)]="newName" maxlength="60" required />
				<button type="submit" class="primary">{{ i18n.t('categories.add') }}</button>
			</div>
			@if (nameMissing()) {
				<p class="error" data-testid="name-error">{{ i18n.t('form.required') }}</p>
			}
		</form>

		@if (loading()) {
			<p class="status" role="status">{{ i18n.t('common.loading') }}</p>
		} @else if (categories().length === 0) {
			<p class="muted">{{ i18n.t('categories.empty') }}</p>
		} @else {
			<ul class="list">
				@for (category of categories(); track category.id) {
					<li>
						@if (editingId() === category.id) {
							<form class="row" (ngSubmit)="rename(category)" novalidate>
								<label class="visually-hidden" [for]="'rename-' + category.id">{{ i18n.t('categories.name') }}</label>
								<input [id]="'rename-' + category.id" name="editName" [(ngModel)]="editName" maxlength="60" required />
								<button type="submit" class="primary">{{ i18n.t('common.save') }}</button>
								<button type="button" class="secondary" (click)="editingId.set(null)">{{ i18n.t('common.cancel') }}</button>
							</form>
						} @else {
							<div class="row">
								<span class="name">{{ category.name }}</span>
								<span class="muted">{{ i18n.t('categories.count', { count: category.recipeCount }) }}</span>
								<span class="spacer"></span>
								<button type="button" class="secondary" (click)="startEdit(category)">{{ i18n.t('categories.rename') }}</button>
								<button type="button" class="danger" (click)="deleteTarget.set(category)">{{ i18n.t('common.delete') }}</button>
							</div>
						}
					</li>
				}
			</ul>
		}

		<app-confirm-dialog
			[open]="deleteTarget() !== null"
			[title]="i18n.t('categories.deleteTitle')"
			[message]="deleteMessage()"
			[confirmLabel]="i18n.t('common.delete')"
			(confirmed)="confirmDelete()"
			(cancelled)="deleteTarget.set(null)" />
	`,
	styles: `
		h1 {
			margin: 4px 0 16px;
			font-size: 1.6rem;
		}
		.back {
			font-size: 0.95rem;
		}
		.row {
			display: flex;
			flex-wrap: wrap;
			gap: 8px;
			align-items: center;
		}
		.spacer {
			flex: 1 1 auto;
		}
		input {
			flex: 1 1 200px;
			font: inherit;
			min-height: var(--touch-target);
			padding: 8px 10px;
			border-radius: 8px;
			border: 1px solid var(--color-border);
			background: var(--color-bg);
			color: var(--color-text);
		}
		label {
			display: block;
			margin-bottom: 4px;
		}
		.list {
			list-style: none;
			padding: 0;
		}
		.list li {
			padding: 10px 0;
			border-bottom: 1px solid var(--color-border);
		}
		.name {
			font-weight: 600;
		}
		.add {
			margin-bottom: 16px;
		}
		button {
			min-height: var(--touch-target);
			padding: 0 14px;
			border-radius: 8px;
			border: 1px solid var(--color-border);
			background: var(--color-surface-alt);
			color: var(--color-text);
			font: inherit;
			cursor: pointer;
		}
		button.primary {
			background: var(--color-primary);
			border-color: var(--color-primary);
			color: var(--color-primary-text);
		}
		button.danger {
			background: var(--color-danger);
			border-color: var(--color-danger);
			color: var(--color-primary-text);
		}
		.error {
			color: var(--color-danger);
			margin: 4px 0 0;
		}
		.notice {
			padding: 12px;
			border-radius: 8px;
			border: 1px solid var(--color-danger);
			color: var(--color-danger);
		}
		.muted,
		.status {
			color: var(--color-muted);
		}
		.visually-hidden {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip: rect(0 0 0 0);
		}
	`,
})
export class CategoriesPage {
	readonly i18n = inject(I18nService);
	private readonly api = inject(ApiService);
	private readonly recipes = inject(RecipeService);

	readonly categories = signal<Category[]>([]);
	readonly loading = signal(true);
	readonly message = signal<string | null>(null);
	readonly nameMissing = signal(false);
	readonly editingId = signal<number | null>(null);
	readonly deleteTarget = signal<Category | null>(null);

	newName = '';
	editName = '';

	constructor() {
		this.recipes.getCategories().subscribe({
			next: (list) => {
				this.categories.set(this.sorted(list));
				this.loading.set(false);
			},
			error: (failure: unknown) => {
				this.loading.set(false);
				this.message.set(this.api.errorMessage(failure));
			},
		});
	}

	deleteMessage(): string {
		return this.i18n.t('categories.deleteMessage', { name: this.deleteTarget()?.name ?? '' });
	}

	create(): void {
		const name = this.newName.trim();
		this.nameMissing.set(name === '');
		if (name === '') {
			return;
		}
		this.message.set(null);
		this.recipes.createCategory(name).subscribe({
			next: (created) => {
				this.categories.update((list) => this.sorted([...list, created]));
				this.newName = '';
			},
			error: (failure: unknown) => this.message.set(this.api.errorMessage(failure)),
		});
	}

	startEdit(category: Category): void {
		this.message.set(null);
		this.editName = category.name;
		this.editingId.set(category.id);
	}

	rename(category: Category): void {
		const name = this.editName.trim();
		if (name === '') {
			return;
		}
		this.recipes.renameCategory(category.id, name).subscribe({
			next: (updated) => {
				this.categories.update((list) =>
					this.sorted(list.map((item) => (item.id === updated.id ? { ...item, name: updated.name } : item))),
				);
				this.editingId.set(null);
			},
			error: (failure: unknown) => this.message.set(this.api.errorMessage(failure)),
		});
	}

	confirmDelete(): void {
		const target = this.deleteTarget();
		this.deleteTarget.set(null);
		if (!target) {
			return;
		}
		this.recipes.deleteCategory(target.id).subscribe({
			next: () => this.categories.update((list) => list.filter((item) => item.id !== target.id)),
			error: (failure: unknown) => this.message.set(this.api.errorMessage(failure)),
		});
	}

	private sorted(list: readonly Category[]): Category[] {
		return [...list].sort((a, b) => a.name.localeCompare(b.name, this.i18n.language()));
	}
}

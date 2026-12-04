import { Component, inject, signal, computed } from '@angular/core';
import {
	AbstractControl,
	FormArray,
	FormControl,
	FormGroup,
	ReactiveFormsModule,
	ValidationErrors,
	ValidatorFn,
	Validators,
	NonNullableFormBuilder,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, concat, of, switchMap, toArray, map, Observable } from 'rxjs';
import { ApiService } from '../core/api.service';
import { I18nService } from '../core/i18n.service';
import { Category, RecipeDetail, RecipeImage, RecipeInput } from '../core/recipe.models';
import { RecipeService, thumbUrl } from '../core/recipe.service';
import { ConfirmDialog } from '../shared/confirm-dialog';
import { ProtectedImage } from '../shared/protected-image';

export const MAX_IMAGES = 8;
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png'];

type IngredientGroup = FormGroup<{
	name: FormControl<string>;
	amount: FormControl<string>;
	amountMax: FormControl<string>;
	unit: FormControl<string>;
}>;

/** Zahl innerhalb eines Bereichs; leer ist erlaubt (Pflicht prüft Validators.required). */
function numberRange(min: number, max: number): ValidatorFn {
	return (control: AbstractControl): ValidationErrors | null => {
		const raw = String(control.value ?? '').trim();
		if (raw === '') {
			return null;
		}
		const value = Number(raw);
		if (!Number.isInteger(value)) {
			return { integer: true };
		}
		return value < min || value > max ? { range: { min, max } } : null;
	};
}

/** Menge mit optionalem Dezimalkomma; leer ist erlaubt („nach Geschmack“). */
const positiveAmount: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
	const raw = String(control.value ?? '').trim();
	if (raw === '') {
		return null;
	}
	const value = Number(raw.replace(',', '.'));
	return Number.isFinite(value) && value > 0 ? null : { amount: true };
};

const atLeastOne: ValidatorFn = (control: AbstractControl): ValidationErrors | null =>
	control instanceof FormArray && control.length > 0 ? null : { atLeastOne: true };

/** Zahl aus einem Eingabefeld; leer oder ungültig → null. */
function toNumber(raw: string): number | null {
	const text = raw.trim();
	if (text === '') {
		return null;
	}
	const value = Number(text.replace(',', '.'));
	return Number.isFinite(value) ? value : null;
}

/**
 * Rezept anlegen und bearbeiten (US2, FR-010–FR-012, FR-017). Pflichtfelder werden markiert; ohne
 * vollständige Angaben wird nichts gesendet. Bilder werden hochgeladen (bei Neuanlage nach dem Speichern).
 */
@Component({
	selector: 'app-recipe-editor-page',
	imports: [ReactiveFormsModule, RouterLink, ProtectedImage, ConfirmDialog],
	template: `
		<header class="head">
			<a routerLink="/rezepte" class="back">{{ i18n.t('common.backToStart') }}</a>
			<h1>{{ isEdit() ? i18n.t('recipe.edit') : i18n.t('recipe.new') }}</h1>
		</header>

		@if (loading()) {
			<p class="status" role="status">{{ i18n.t('common.loading') }}</p>
		} @else {
			<form [formGroup]="form" (ngSubmit)="submit()" novalidate>
				<p class="hint">{{ i18n.t('form.requiredHint') }}</p>

				@if (formMessage(); as message) {
					<div class="notice" role="alert" data-testid="form-message">
						<p>{{ message }}</p>
						@if (conflict()) {
							<p>{{ i18n.t('form.reloadHint') }}</p>
						}
						@if (fieldMessages().length > 0) {
							<ul>
								@for (item of fieldMessages(); track item) {
									<li>{{ item }}</li>
								}
							</ul>
						}
					</div>
				}

				<fieldset class="card">
					<legend>{{ i18n.t('form.basics') }}</legend>

					<div class="field">
						<label for="recipe-title">{{ i18n.t('form.title') }} <span aria-hidden="true">*</span></label>
						<input id="recipe-title" formControlName="title" required
							[attr.aria-invalid]="showError(form.controls.title)"
							aria-describedby="recipe-title-error" />
						<p id="recipe-title-error" class="error" data-testid="title-error">{{ error(form.controls.title) }}</p>
					</div>

					<div class="field">
						<label for="recipe-description">{{ i18n.t('form.description') }}</label>
						<textarea id="recipe-description" rows="3" formControlName="description"></textarea>
						<p class="error">{{ error(form.controls.description) }}</p>
					</div>

					<div class="row">
						<div class="field">
							<label for="recipe-prep">{{ i18n.t('form.prepMinutes') }} <span aria-hidden="true">*</span></label>
							<input id="recipe-prep" type="number" inputmode="numeric" min="1" max="1440" required
								formControlName="prepMinutes"
								[attr.aria-invalid]="showError(form.controls.prepMinutes)"
								aria-describedby="recipe-prep-error" />
							<p id="recipe-prep-error" class="error" data-testid="prep-error">{{ error(form.controls.prepMinutes) }}</p>
						</div>
						<div class="field">
							<label for="recipe-servings">{{ i18n.t('form.servings') }} <span aria-hidden="true">*</span></label>
							<input id="recipe-servings" type="number" inputmode="numeric" min="1" max="99" required
								formControlName="servings"
								[attr.aria-invalid]="showError(form.controls.servings)"
								aria-describedby="recipe-servings-error" />
							<p id="recipe-servings-error" class="error" data-testid="servings-error">{{ error(form.controls.servings) }}</p>
						</div>
						<div class="field">
							<label for="recipe-language">{{ i18n.t('form.language') }}</label>
							<select id="recipe-language" formControlName="language">
								<option value="">{{ i18n.t('recipe.languageNone') }}</option>
								<option value="de">{{ i18n.t('language.de') }}</option>
								<option value="en">{{ i18n.t('language.en') }}</option>
							</select>
						</div>
					</div>
				</fieldset>

				<fieldset class="card">
					<legend>{{ i18n.t('recipe.categories') }}</legend>
					@if (categories().length === 0) {
						<p class="muted">{{ i18n.t('recipe.noCategories') }}</p>
					}
					<div class="chips">
						@for (category of categories(); track category.id) {
							<button type="button" class="chip" [attr.aria-pressed]="isCategorySelected(category.id)"
								(click)="toggleCategory(category.id)">{{ category.name }}</button>
						}
					</div>
				</fieldset>

				<fieldset class="card" formArrayName="ingredients">
					<legend>{{ i18n.t('form.ingredients') }} <span aria-hidden="true">*</span></legend>
					<p class="error" data-testid="ingredients-error">{{ error(form.controls.ingredients) }}</p>
					@for (row of ingredients.controls; track $index; let i = $index) {
						<div class="row ingredient" [formGroupName]="i">
							<div class="field grow">
								<label [for]="'ing-name-' + i">{{ i18n.t('form.ingredientName') }} <span aria-hidden="true">*</span></label>
								<input [id]="'ing-name-' + i" formControlName="name" required
									[attr.aria-invalid]="showError(row.controls.name)" />
								<p class="error">{{ error(row.controls.name) }}</p>
							</div>
							<div class="field">
								<label [for]="'ing-amount-' + i">{{ i18n.t('form.amount') }}</label>
								<input [id]="'ing-amount-' + i" formControlName="amount" inputmode="decimal"
									[attr.aria-invalid]="showError(row.controls.amount)" />
								<p class="error">{{ error(row.controls.amount) }}</p>
							</div>
							<div class="field">
								<label [for]="'ing-max-' + i">{{ i18n.t('form.amountMax') }}</label>
								<input [id]="'ing-max-' + i" formControlName="amountMax" inputmode="decimal" />
							</div>
							<div class="field">
								<label [for]="'ing-unit-' + i">{{ i18n.t('form.unit') }}</label>
								<input [id]="'ing-unit-' + i" formControlName="unit" />
							</div>
							<button type="button" class="secondary" (click)="removeIngredient(i)">
								{{ i18n.t('form.removeRow') }}
							</button>
						</div>
					}
					<button type="button" class="secondary" (click)="addIngredient()">{{ i18n.t('form.addIngredient') }}</button>
				</fieldset>

				<fieldset class="card" formArrayName="steps">
					<legend>{{ i18n.t('form.steps') }} <span aria-hidden="true">*</span></legend>
					<p class="error" data-testid="steps-error">{{ error(form.controls.steps) }}</p>
					@for (step of steps.controls; track $index; let i = $index) {
						<div class="field">
							<label [for]="'step-' + i">{{ i18n.t('form.step', { no: i + 1 }) }} <span aria-hidden="true">*</span></label>
							<div class="row">
								<textarea [id]="'step-' + i" rows="2" [formControlName]="i" class="grow"
									[attr.aria-invalid]="showError(step)"></textarea>
								<button type="button" class="secondary" (click)="removeStep(i)">{{ i18n.t('form.removeRow') }}</button>
							</div>
							<p class="error">{{ error(step) }}</p>
						</div>
					}
					<button type="button" class="secondary" (click)="addStep()">{{ i18n.t('form.addStep') }}</button>
				</fieldset>

				<fieldset class="card">
					<legend>{{ i18n.t('recipe.images') }}</legend>
					<p class="hint">{{ i18n.t('form.imagesHint') }}</p>
					@if (imageError(); as message) {
						<p class="notice" role="alert" data-testid="image-error">{{ message }}</p>
					}

					<div class="gallery">
						@for (image of images(); track image.id; let i = $index) {
							<figure>
								<app-protected-image [src]="thumb(image)" [alt]="i18n.t('image.cover')" />
								<figcaption class="image-actions">
									<button type="button" class="secondary" [disabled]="i === 0"
										[attr.aria-label]="i18n.t('image.moveUp')" (click)="moveImage(i, -1)">▲</button>
									<button type="button" class="secondary" [disabled]="i === images().length - 1"
										[attr.aria-label]="i18n.t('image.moveDown')" (click)="moveImage(i, 1)">▼</button>
									<button type="button" class="secondary" [attr.aria-label]="i18n.t('image.remove')"
										(click)="imageToRemove.set(image)">✕</button>
								</figcaption>
							</figure>
						}
						@for (file of pendingFiles(); track $index; let i = $index) {
							<figure class="pending">
								<span class="placeholder">{{ file.name }}</span>
								<figcaption class="image-actions">
									<span class="muted">{{ i18n.t('form.uploadPending') }}</span>
									<button type="button" class="secondary" [attr.aria-label]="i18n.t('image.remove')"
										(click)="removePending(i)">✕</button>
								</figcaption>
							</figure>
						}
					</div>

					<label class="file-button">
						<span>{{ i18n.t('image.add') }}</span>
						<input type="file" accept="image/jpeg,image/png" multiple class="visually-hidden"
							data-testid="image-input" (change)="onFilesSelected($event)" [disabled]="uploading()" />
					</label>
					@if (uploading()) {
						<p class="muted" role="status">{{ i18n.t('form.uploading') }}</p>
					}
				</fieldset>

				<div class="actions">
					<button type="submit" class="primary" data-testid="save-button" [disabled]="saving()">
						{{ saving() ? i18n.t('form.saving') : i18n.t('form.save') }}
					</button>
					<a class="button secondary" [routerLink]="cancelLink()">{{ i18n.t('common.cancel') }}</a>
				</div>
			</form>
		}

		<app-confirm-dialog
			[open]="imageToRemove() !== null"
			[title]="i18n.t('image.remove')"
			[message]="i18n.t('image.removeConfirm')"
			[confirmLabel]="i18n.t('common.delete')"
			(confirmed)="confirmRemoveImage()"
			(cancelled)="imageToRemove.set(null)" />
	`,
	styles: `
		.head {
			margin-bottom: 8px;
		}
		h1 {
			margin: 4px 0 0;
			font-size: 1.6rem;
		}
		.back {
			font-size: 0.95rem;
		}
		.card {
			margin: 16px 0;
			padding: 16px;
			border: 1px solid var(--color-border);
			border-radius: var(--radius);
			background: var(--color-surface);
		}
		legend {
			padding: 0 6px;
			font-weight: 600;
		}
		.field {
			display: flex;
			flex-direction: column;
			gap: 4px;
			margin-bottom: 10px;
		}
		.row {
			display: flex;
			flex-wrap: wrap;
			gap: 12px;
			align-items: flex-end;
		}
		.grow {
			flex: 1 1 200px;
		}
		input,
		textarea,
		select {
			font: inherit;
			min-height: var(--touch-target);
			padding: 8px 10px;
			border-radius: 8px;
			border: 1px solid var(--color-border);
			background: var(--color-bg);
			color: var(--color-text);
		}
		textarea {
			min-height: 3em;
		}
		[aria-invalid='true'] {
			border-color: var(--color-danger);
		}
		.error {
			margin: 0;
			min-height: 1em;
			font-size: 0.85rem;
			color: var(--color-danger);
		}
		.hint,
		.muted,
		.status {
			color: var(--color-muted);
		}
		.notice {
			padding: 12px;
			border-radius: 8px;
			border: 1px solid var(--color-danger);
			color: var(--color-danger);
		}
		button,
		.button {
			display: inline-flex;
			align-items: center;
			justify-content: center;
			min-height: var(--touch-target);
			padding: 0 14px;
			border-radius: 8px;
			border: 1px solid var(--color-border);
			background: var(--color-surface-alt);
			color: var(--color-text);
			font: inherit;
			text-decoration: none;
			cursor: pointer;
		}
		button.primary {
			background: var(--color-primary);
			border-color: var(--color-primary);
			color: var(--color-primary-text);
		}
		button:disabled {
			opacity: 0.5;
			cursor: default;
		}
		.chips {
			display: flex;
			flex-wrap: wrap;
			gap: 8px;
		}
		.chip[aria-pressed='true'] {
			background: var(--color-primary);
			color: var(--color-primary-text);
			border-color: var(--color-primary);
		}
		.ingredient {
			align-items: flex-end;
			margin-bottom: 8px;
		}
		.gallery {
			display: grid;
			grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
			gap: 12px;
			margin-bottom: 12px;
		}
		figure {
			margin: 0;
			border: 1px solid var(--color-border);
			border-radius: var(--radius);
			overflow: hidden;
			aspect-ratio: 4 / 3;
			display: flex;
			flex-direction: column;
		}
		figure app-protected-image {
			flex: 1 1 auto;
			min-height: 0;
		}
		.placeholder {
			flex: 1 1 auto;
			display: grid;
			place-items: center;
			padding: 8px;
			text-align: center;
			background: var(--color-surface-alt);
			font-size: 0.85rem;
		}
		.image-actions {
			display: flex;
			gap: 4px;
			padding: 4px;
			justify-content: space-between;
			align-items: center;
		}
		.image-actions button {
			min-width: var(--touch-target);
			padding: 0 6px;
		}
		.file-button {
			display: inline-flex;
			align-items: center;
			min-height: var(--touch-target);
			padding: 0 14px;
			border-radius: 8px;
			border: 1px dashed var(--color-border);
			cursor: pointer;
		}
		.actions {
			display: flex;
			gap: 12px;
			flex-wrap: wrap;
			margin: 24px 0;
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
export class RecipeEditorPage {
	readonly i18n = inject(I18nService);
	private readonly api = inject(ApiService);
	private readonly recipeService = inject(RecipeService);
	private readonly router = inject(Router);
	private readonly route = inject(ActivatedRoute);
	private readonly fb = inject(NonNullableFormBuilder);

	/** Id des bearbeiteten Rezepts; null bei Neuanlage. */
	private readonly recipeId: number | null = (() => {
		const raw = this.route.snapshot.paramMap.get('id');
		return raw === null ? null : Number(raw);
	})();

	readonly isEdit = signal(this.recipeId !== null);
	readonly loading = signal(this.recipeId !== null);
	readonly saving = signal(false);
	readonly submitted = signal(false);
	readonly formMessage = signal<string | null>(null);
	readonly fieldMessages = signal<string[]>([]);
	readonly conflict = signal(false);
	readonly categories = signal<Category[]>([]);
	readonly selectedCategoryIds = signal<number[]>([]);
	readonly images = signal<RecipeImage[]>([]);
	readonly pendingFiles = signal<File[]>([]);
	readonly uploading = signal(false);
	readonly imageError = signal<string | null>(null);
	readonly imageToRemove = signal<RecipeImage | null>(null);
	private version = 0;

	readonly form = this.fb.group({
		title: this.fb.control('', [Validators.required, Validators.maxLength(150)]),
		description: this.fb.control('', [Validators.maxLength(2000)]),
		prepMinutes: this.fb.control('', [Validators.required, numberRange(1, 1440)]),
		servings: this.fb.control('', [Validators.required, numberRange(1, 99)]),
		language: this.fb.control(''),
		ingredients: new FormArray<IngredientGroup>([], atLeastOne),
		steps: new FormArray<FormControl<string>>([], atLeastOne),
	});

	readonly cancelLink = computed(() =>
		this.recipeId === null ? '/rezepte' : `/rezepte/${this.recipeId}`,
	);

	constructor() {
		this.categoriesRequest().subscribe();
		if (this.recipeId !== null) {
			this.loadRecipe(this.recipeId);
		} else {
			this.addIngredient();
			this.addStep();
		}
	}

	get ingredients(): FormArray<IngredientGroup> {
		return this.form.controls.ingredients;
	}

	get steps(): FormArray<FormControl<string>> {
		return this.form.controls.steps;
	}

	thumb(image: RecipeImage): string {
		return thumbUrl(image.url);
	}

	isCategorySelected(id: number): boolean {
		return this.selectedCategoryIds().includes(id);
	}

	toggleCategory(id: number): void {
		this.selectedCategoryIds.update((ids) =>
			ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id],
		);
	}

	addIngredient(): void {
		this.ingredients.push(this.newIngredient());
	}

	removeIngredient(index: number): void {
		this.ingredients.removeAt(index);
	}

	addStep(): void {
		this.steps.push(this.newStep(''));
	}

	removeStep(index: number): void {
		this.steps.removeAt(index);
	}

	/** Fehlertext eines Feldes, wenn es angefasst oder das Formular abgeschickt wurde. */
	error(control: AbstractControl | null): string {
		if (!control || !control.errors || !(control.touched || this.submitted())) {
			return '';
		}
		const errors = control.errors;
		if (errors['required']) {
			return this.i18n.t('form.required');
		}
		if (errors['maxlength']) {
			return this.i18n.t('form.tooLong');
		}
		if (errors['range']) {
			const range = errors['range'] as { min: number; max: number };
			return this.i18n.t('form.range', { min: range.min, max: range.max });
		}
		if (errors['integer']) {
			return this.i18n.t('form.integer');
		}
		if (errors['amount']) {
			return this.i18n.t('form.amountInvalid');
		}
		if (errors['atLeastOne']) {
			return this.i18n.t('form.needOne');
		}
		return this.i18n.t('form.invalid');
	}

	showError(control: AbstractControl | null): boolean {
		return !!control && control.invalid && (control.touched || this.submitted());
	}

	/** Speichert nur bei vollständigen Pflichtfeldern (US2 AC1). */
	submit(): void {
		this.submitted.set(true);
		this.formMessage.set(null);
		this.fieldMessages.set([]);
		this.conflict.set(false);
		this.form.markAllAsTouched();
		if (this.form.invalid) {
			this.formMessage.set(this.i18n.t('form.invalid'));
			return;
		}

		const input = this.buildInput();
		this.saving.set(true);
		if (this.recipeId === null) {
			this.createRecipe(input);
		} else {
			this.updateRecipe(this.recipeId, input);
		}
	}

	onFilesSelected(event: Event): void {
		const input = event.target as HTMLInputElement;
		const files = Array.from(input.files ?? []);
		input.value = '';
		for (const file of files) {
			const problem = this.fileProblem(file);
			if (problem) {
				this.imageError.set(problem);
				return;
			}
		}
		const total = this.images().length + this.pendingFiles().length;
		if (total + files.length > MAX_IMAGES) {
			this.imageError.set(this.i18n.t('image.limit'));
			return;
		}
		this.imageError.set(null);
		if (this.recipeId === null) {
			this.pendingFiles.update((current) => [...current, ...files]);
			return;
		}
		this.uploadNow(this.recipeId, files);
	}

	removePending(index: number): void {
		this.pendingFiles.update((current) => current.filter((_, position) => position !== index));
	}

	moveImage(index: number, delta: number): void {
		const target = index + delta;
		const list = [...this.images()];
		if (target < 0 || target >= list.length || this.recipeId === null) {
			return;
		}
		[list[index], list[target]] = [list[target], list[index]];
		const recipeId = this.recipeId;
		this.recipeService.reorderImages(recipeId, list.map((image) => image.id)).subscribe({
			next: () => this.images.set(list),
			error: (failure: unknown) => this.imageError.set(this.api.errorMessage(failure)),
		});
	}

	confirmRemoveImage(): void {
		const image = this.imageToRemove();
		this.imageToRemove.set(null);
		if (!image || this.recipeId === null) {
			return;
		}
		this.recipeService.deleteImage(this.recipeId, image.id).subscribe({
			next: () => this.images.update((list) => list.filter((item) => item.id !== image.id)),
			error: (failure: unknown) => this.imageError.set(this.api.errorMessage(failure)),
		});
	}

	private loadRecipe(id: number): void {
		this.recipeService.getRecipe(id).subscribe({
			next: (detail) => this.fillForm(detail),
			error: (failure: unknown) => {
				this.loading.set(false);
				this.formMessage.set(this.api.errorMessage(failure));
			},
		});
	}

	private fillForm(detail: RecipeDetail): void {
		if (!detail.canEdit) {
			void this.router.navigateByUrl(`/rezepte/${detail.id}`);
			return;
		}
		this.version = detail.version;
		this.form.patchValue({
			title: detail.title,
			description: detail.description ?? '',
			prepMinutes: String(detail.prepMinutes),
			servings: String(detail.servings),
			language: detail.language ?? '',
		});
		this.ingredients.clear();
		for (const ingredient of detail.ingredients) {
			this.ingredients.push(
				this.newIngredient({
					name: ingredient.name,
					amount: ingredient.amount === null ? '' : String(ingredient.amount),
					amountMax: ingredient.amountMax === null ? '' : String(ingredient.amountMax),
					unit: ingredient.unit ?? '',
				}),
			);
		}
		if (this.ingredients.length === 0) {
			this.addIngredient();
		}
		this.steps.clear();
		for (const step of detail.steps) {
			this.steps.push(this.newStep(step));
		}
		if (this.steps.length === 0) {
			this.addStep();
		}
		this.selectedCategoryIds.set([...detail.categoryIds]);
		this.images.set([...detail.images]);
		this.loading.set(false);
	}

	private categoriesRequest(): Observable<void> {
		return this.recipeService.getCategories().pipe(
			map((list) => this.categories.set(list)),
			catchError(() => {
				this.categories.set([]);
				return of(undefined);
			}),
		);
	}

	private createRecipe(input: RecipeInput): void {
		this.recipeService.createRecipe(input).pipe(
			switchMap((created) => {
				const files = this.pendingFiles();
				if (files.length === 0) {
					return of(created.id);
				}
				return concat(...files.map((file) => this.recipeService.uploadImage(created.id, file))).pipe(
					toArray(),
					catchError((failure: unknown) => {
						this.imageError.set(this.api.errorMessage(failure));
						return of(null);
					}),
					map(() => created.id),
				);
			}),
		).subscribe({
			next: (id) => {
				this.saving.set(false);
				void this.router.navigateByUrl(`/rezepte/${id}`);
			},
			error: (failure: unknown) => this.showSaveError(failure),
		});
	}

	private updateRecipe(id: number, input: RecipeInput): void {
		this.recipeService.updateRecipe(id, input).subscribe({
			next: () => {
				this.saving.set(false);
				void this.router.navigateByUrl(`/rezepte/${id}`);
			},
			error: (failure: unknown) => this.showSaveError(failure),
		});
	}

	private showSaveError(failure: unknown): void {
		this.saving.set(false);
		this.formMessage.set(this.api.errorMessage(failure));
		this.conflict.set(failure instanceof Object && 'status' in failure && failure.status === 409);
		const fields = this.api.fieldErrors(failure);
		this.fieldMessages.set(Object.values(fields));
	}

	private uploadNow(recipeId: number, files: File[]): void {
		this.uploading.set(true);
		concat(...files.map((file) => this.recipeService.uploadImage(recipeId, file))).pipe(toArray()).subscribe({
			next: (uploaded) => {
				this.images.update((list) => [...list, ...uploaded]);
				this.uploading.set(false);
			},
			error: (failure: unknown) => {
				this.uploading.set(false);
				this.imageError.set(this.api.errorMessage(failure));
			},
		});
	}

	private fileProblem(file: File): string | null {
		if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
			return this.i18n.t('image.wrongType');
		}
		if (file.size > MAX_IMAGE_BYTES) {
			return this.i18n.t('image.tooLarge');
		}
		return null;
	}

	private buildInput(): RecipeInput {
		const value = this.form.getRawValue();
		return {
			title: value.title.trim(),
			description: value.description.trim() || null,
			prepMinutes: Number(value.prepMinutes),
			servings: Number(value.servings),
			language: value.language || null,
			categoryIds: this.selectedCategoryIds(),
			ingredients: value.ingredients.map((ingredient) => ({
				name: ingredient.name.trim(),
				amount: toNumber(ingredient.amount),
				amountMax: toNumber(ingredient.amountMax),
				unit: ingredient.unit.trim() || null,
			})),
			steps: value.steps.map((step) => step.trim()),
			version: this.version,
		};
	}

	private newIngredient(value?: { name: string; amount: string; amountMax: string; unit: string }): IngredientGroup {
		return this.fb.group({
			name: this.fb.control(value?.name ?? '', [Validators.required, Validators.maxLength(120)]),
			amount: this.fb.control(value?.amount ?? '', [positiveAmount]),
			amountMax: this.fb.control(value?.amountMax ?? '', [positiveAmount]),
			unit: this.fb.control(value?.unit ?? '', [Validators.maxLength(20)]),
		});
	}

	private newStep(text: string): FormControl<string> {
		return this.fb.control(text, [Validators.required, Validators.maxLength(2000)]);
	}
}

import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import {
	BulkDeleteResult,
	Category,
	PdfExportRequest,
	RecipeDetail,
	RecipeFilters,
	RecipeImage,
	RecipeInput,
	RecipeSummary,
} from './recipe.models';

/** Rezepte, Bilder und Kategorien über die API (T044/T045). Alle Pfade sind relativ zu /api. */
@Injectable({ providedIn: 'root' })
export class RecipeService {
	private readonly api = inject(ApiService);

	/** Übersicht mit Suche und Filtern (US3); die Suche läuft auf dem Server. */
	searchRecipes(filters: RecipeFilters): Observable<RecipeSummary[]> {
		return this.api.get<RecipeSummary[]>('recipes', {
			q: filters.q.trim(),
			categoryId: filters.categoryIds,
			maxMinutes: filters.maxMinutes,
			sort: filters.sort,
		});
	}

	/** Mehrfachlöschen; die Antwort nennt gelöschte und übersprungene IDs. */
	bulkDelete(ids: readonly number[]): Observable<BulkDeleteResult> {
		return this.api.post<BulkDeleteResult>('recipes/bulk-delete', { ids });
	}

	/** PDF mit den gewählten Rezepten (FR-040); die Antwort ist die Datei, nicht JSON. */
	exportPdf(request: PdfExportRequest): Observable<Blob> {
		return this.api.postBlob('export/pdf', request);
	}

	getRecipe(id: number): Observable<RecipeDetail> {
		return this.api.get<RecipeDetail>(`recipes/${id}`);
	}

	createRecipe(input: RecipeInput): Observable<RecipeDetail> {
		return this.api.post<RecipeDetail>('recipes', input);
	}

	updateRecipe(id: number, input: RecipeInput): Observable<RecipeDetail> {
		return this.api.put<RecipeDetail>(`recipes/${id}`, input);
	}

	deleteRecipe(id: number): Observable<unknown> {
		return this.api.delete<unknown>(`recipes/${id}`);
	}

	uploadImage(recipeId: number, file: File): Observable<RecipeImage> {
		const form = new FormData();
		form.append('file', file, file.name);
		return this.api.upload<RecipeImage>(`recipes/${recipeId}/images`, form);
	}

	deleteImage(recipeId: number, imageId: number): Observable<unknown> {
		return this.api.delete<unknown>(`recipes/${recipeId}/images/${imageId}`);
	}

	reorderImages(recipeId: number, imageIds: readonly number[]): Observable<unknown> {
		return this.api.put<unknown>(`recipes/${recipeId}/images/order`, { imageIds });
	}

	getCategories(): Observable<Category[]> {
		return this.api.get<Category[]>('categories');
	}

	createCategory(name: string): Observable<Category> {
		return this.api.post<Category>('categories', { name });
	}

	renameCategory(id: number, name: string): Observable<Category> {
		return this.api.put<Category>(`categories/${id}`, { name });
	}

	deleteCategory(id: number): Observable<unknown> {
		return this.api.delete<unknown>(`categories/${id}`);
	}
}

/** Vorschaubild-Adresse zu einer Bild-URL des Servers (size=full → size=thumb). */
export function thumbUrl(url: string): string {
	return url.replace('size=full', 'size=thumb');
}

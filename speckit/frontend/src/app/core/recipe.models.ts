/** Datenformen der Rezept-API (contracts/rest-api.md, Rezepte und Kategorien). */

export interface NamedRef {
	readonly id: number;
	readonly name: string;
}

export interface RecipeIngredient {
	readonly name: string;
	readonly amount: number | null;
	readonly amountMax: number | null;
	readonly unit: string | null;
}

export interface RecipeImage {
	readonly id: number;
	readonly url: string;
	readonly position: number;
}

/** Eintrag der Übersicht. */
export interface RecipeSummary {
	readonly id: number;
	readonly title: string;
	readonly prepMinutes: number;
	readonly servings: number;
	readonly categories: readonly NamedRef[];
	readonly thumbUrl: string | null;
	readonly creatorName: string;
	readonly canEdit: boolean;
}

/** Vollansicht eines Rezepts. */
export interface RecipeDetail {
	readonly id: number;
	readonly title: string;
	readonly description: string | null;
	readonly prepMinutes: number;
	readonly servings: number;
	readonly language: string | null;
	readonly categoryIds: readonly number[];
	readonly categories: readonly NamedRef[];
	readonly ingredients: readonly RecipeIngredient[];
	readonly steps: readonly string[];
	readonly version: number;
	readonly creator: NamedRef;
	readonly images: readonly RecipeImage[];
	readonly canEdit: boolean;
	readonly createdAt: string;
	readonly updatedAt: string;
}

/** Eingabe für Anlegen und Ändern. */
export interface RecipeInput {
	readonly title: string;
	readonly description: string | null;
	readonly prepMinutes: number;
	readonly servings: number;
	readonly language: string | null;
	readonly categoryIds: readonly number[];
	readonly ingredients: readonly RecipeIngredient[];
	readonly steps: readonly string[];
	readonly version: number;
}

export interface Category {
	readonly id: number;
	readonly name: string;
	readonly recipeCount: number;
}

/** Sortierung der Übersicht (contracts/rest-api.md, GET /recipes). */
export type RecipeSort = 'title' | 'newest' | 'time';

/** Suche und Filter der Übersicht. Kategorien sind UND-verknüpft. */
export interface RecipeFilters {
	readonly q: string;
	readonly categoryIds: readonly number[];
	readonly maxMinutes: number | null;
	readonly sort: RecipeSort;
}

export const DEFAULT_RECIPE_FILTERS: RecipeFilters = { q: '', categoryIds: [], maxMinutes: null, sort: 'title' };

/** Ob Suchbegriff, Kategorie oder Dauer gesetzt sind (die Sortierung zählt nicht als Filter). */
export function hasActiveFilters(filters: RecipeFilters): boolean {
	return filters.q.trim() !== '' || filters.categoryIds.length > 0 || filters.maxMinutes !== null;
}

/** Ergebnis des Mehrfachlöschens: gelöschte und übersprungene IDs. */
export interface BulkDeleteResult {
	readonly deleted: readonly number[];
	readonly skipped: readonly number[];
}

/** Anfrage für den PDF-Export (POST /api/export/pdf). servings: gewünschte Portionszahl je Rezept-ID. */
export interface PdfExportRequest {
	readonly recipeIds: readonly number[];
	readonly includeShoppingList: boolean;
	readonly servings?: Readonly<Record<number, number>>;
}

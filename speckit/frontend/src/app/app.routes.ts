import { Routes } from '@angular/router';
import { CategoriesPage } from './pages/categories.page';
import { CookPage } from './pages/cook.page';
import { RecipeDetailPage } from './pages/recipe-detail.page';
import { RecipeEditorPage } from './pages/recipe-editor.page';
import { RecipesPage } from './pages/recipes.page';
import { PlaceholderPage } from './shared/placeholder.page';

/**
 * Routen der Anwendung. Seiten, die noch nicht umgesetzt sind, zeigen vorerst den Platzhalter;
 * die Aufgaben T028 ff. ersetzen die jeweilige Komponente.
 */
export const routes: Routes = [
	{ path: '', redirectTo: 'rezepte', pathMatch: 'full' },
	{ path: 'login', component: PlaceholderPage, data: { titleKey: 'app.name' } },
	{ path: 'registrieren', component: PlaceholderPage, data: { titleKey: 'app.name' } },
	{ path: 'rezepte', component: RecipesPage },
	{ path: 'rezepte/neu', component: RecipeEditorPage },
	{ path: 'rezepte/:id', component: RecipeDetailPage },
	{ path: 'rezepte/:id/bearbeiten', component: RecipeEditorPage },
	{ path: 'rezepte/:id/kochen', component: CookPage },
	{ path: 'einkaufsliste', component: PlaceholderPage, data: { titleKey: 'nav.shopping' } },
	{ path: 'import', component: PlaceholderPage, data: { titleKey: 'nav.import' } },
	{ path: 'einstellungen', component: PlaceholderPage, data: { titleKey: 'nav.settings' } },
	{ path: 'kategorien', component: CategoriesPage },
	{ path: 'team', component: PlaceholderPage, data: { titleKey: 'nav.team' } },
	{ path: 'admin/mandanten', component: PlaceholderPage, data: { titleKey: 'nav.tenants' } },
	{ path: '**', component: PlaceholderPage, data: { titleKey: 'common.notFound' } },
];

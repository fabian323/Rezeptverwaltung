import { Routes } from '@angular/router';
import { PlaceholderPage } from './shared/placeholder.page';

/**
 * Routen der Anwendung. Seiten, die noch nicht umgesetzt sind, zeigen vorerst den Platzhalter;
 * die Aufgaben T028 ff. ersetzen die jeweilige Komponente.
 */
export const routes: Routes = [
	{ path: '', redirectTo: 'rezepte', pathMatch: 'full' },
	{ path: 'login', component: PlaceholderPage, data: { titleKey: 'app.name' } },
	{ path: 'registrieren', component: PlaceholderPage, data: { titleKey: 'app.name' } },
	{ path: 'rezepte', component: PlaceholderPage, data: { titleKey: 'nav.recipes' } },
	{ path: 'rezepte/neu', component: PlaceholderPage, data: { titleKey: 'nav.recipes' } },
	{ path: 'rezepte/:id', component: PlaceholderPage, data: { titleKey: 'nav.recipes' } },
	{ path: 'rezepte/:id/bearbeiten', component: PlaceholderPage, data: { titleKey: 'nav.recipes' } },
	{ path: 'rezepte/:id/kochen', component: PlaceholderPage, data: { titleKey: 'nav.recipes' } },
	{ path: 'einkaufsliste', component: PlaceholderPage, data: { titleKey: 'nav.shopping' } },
	{ path: 'import', component: PlaceholderPage, data: { titleKey: 'nav.import' } },
	{ path: 'einstellungen', component: PlaceholderPage, data: { titleKey: 'nav.settings' } },
	{ path: 'kategorien', component: PlaceholderPage, data: { titleKey: 'nav.categories' } },
	{ path: 'team', component: PlaceholderPage, data: { titleKey: 'nav.team' } },
	{ path: 'admin/mandanten', component: PlaceholderPage, data: { titleKey: 'nav.tenants' } },
	{ path: '**', component: PlaceholderPage, data: { titleKey: 'common.notFound' } },
];

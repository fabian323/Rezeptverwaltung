import type { TranslationKey } from './de';

/** Oberflächentexte Englisch. Typ erzwingt, dass alle Schlüssel aus de.ts vorhanden sind. */
export const en: Record<TranslationKey, string> = {
  'app.name': 'Recipe Manager',
  'app.noUser': 'Not signed in',

  'nav.recipes': 'Recipes',
  'nav.shopping': 'Shopping list',
  'nav.import': 'Import',
  'nav.settings': 'Settings',
  'nav.categories': 'Categories',
  'nav.team': 'Team',
  'nav.tenants': 'Tenants',
  'nav.main': 'Main navigation',

  'header.language': 'Language',
  'header.theme': 'Appearance',
  'header.tenantAndUser': '{tenant} · {user}',

  'theme.light': 'Light',
  'theme.dark': 'Dark',
  'theme.system': 'System',

  'language.de': 'Deutsch',
  'language.en': 'English',

  'common.comingSoon': 'This page follows in a later task.',
  'common.notFound': 'Page not found',
  'common.backToStart': 'Back to recipes',

  'error.network': 'Server not reachable. Please check your connection and try again.',
  'error.unauthorized': 'Please sign in.',
  'error.generic': 'Unexpected error. Please try again.',
};

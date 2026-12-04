/** Oberflächentexte Deutsch (Standardsprache). Schlüssel müssen identisch zu en.ts sein. */
export const de = {
  'app.name': 'Rezeptverwaltung',
  'app.noUser': 'Nicht angemeldet',

  'nav.recipes': 'Rezepte',
  'nav.shopping': 'Einkaufsliste',
  'nav.import': 'Import',
  'nav.settings': 'Einstellungen',
  'nav.categories': 'Kategorien',
  'nav.team': 'Team',
  'nav.tenants': 'Mandanten',
  'nav.main': 'Hauptnavigation',

  'header.language': 'Sprache',
  'header.theme': 'Darstellung',
  'header.tenantAndUser': '{tenant} · {user}',

  'theme.light': 'Hell',
  'theme.dark': 'Dunkel',
  'theme.system': 'System',

  'language.de': 'Deutsch',
  'language.en': 'English',

  'common.comingSoon': 'Diese Seite folgt in einer späteren Aufgabe.',
  'common.notFound': 'Seite nicht gefunden',
  'common.backToStart': 'Zur Rezeptübersicht',

  'error.network': 'Server nicht erreichbar. Bitte Verbindung prüfen und erneut versuchen.',
  'error.unauthorized': 'Bitte melden Sie sich an.',
  'error.generic': 'Unerwarteter Fehler. Bitte erneut versuchen.',
} as const;

export type TranslationKey = keyof typeof de;

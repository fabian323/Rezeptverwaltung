import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { firstValueFrom, tap } from 'rxjs';
import { DICT, Lang } from './i18n';
import { Audit, Category, ShopScope, Transfer, Policies, PublicTenant, Recipe, ShoppingItem, SystemInfo, TenantInfo, UserInfo } from './types';

const TOKEN = 'gd.token';
type Params = Record<string, string | number>;

@Injectable({ providedIn: 'root' })
export class Api {
  private http = inject(HttpClient);
  private router = inject(Router);

  user = signal<UserInfo | null>(null);
  lang = signal<Lang>((localStorage.getItem('gd.lang') as Lang) || 'de');
  theme = signal<string>(localStorage.getItem('gd.theme') || 'light');
  accent = signal<string>(localStorage.getItem('gd.accent') || 'green');
  fontSize = signal<string>(localStorage.getItem('gd.font') || 'normal');
  units = signal<string>(localStorage.getItem('gd.units') || 'metric');
  selected = signal<number[]>([]);
  shoppingCount = signal(0);
  inboxCount = signal(0);
  isAdmin = computed(() => this.user()?.role === 'ADMIN');
  isTenantAdmin = computed(() => this.user()?.role === 'TENANT_ADMIN');

  t = (k: string) => DICT[this.lang()][k] ?? k;
  /** Kurzform für Texte mit deutscher und englischer Fassung */
  tr = (de: string, en: string) => (this.lang() === 'de' ? de : en);

  /** true, solange der Server nicht erreichbar ist oder nur gespeicherte Daten angezeigt werden */
  offline = signal(!navigator.onLine);

  constructor() {
    this.applyLook();
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => this.applyLook());
    window.addEventListener('offline', () => this.offline.set(true));
    window.addEventListener('online', () => { this.offline.set(false); this.flushQueue().then(() => this.refreshBadges()); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && this.user()) this.flushQueue(); });
  }

  /** Antworten des Service Workers aus dem Cache und Netzfehler merken (für den Offline-Hinweis). */
  noteResponse(fromCache: boolean) { this.offline.set(fromCache); }
  noteNetworkError() { this.offline.set(true); }

  private clearApiCache() { navigator.serviceWorker?.controller?.postMessage({ type: 'clear-api' }); }

  /** Lädt Rezeptliste, Details der ersten Rezepte und beide Einkaufslisten in den Offline-Cache (leise, höchstens alle 6 Stunden). */
  async prefetch(force = false) {
    const u = this.user(); if (!u || u.role === 'ADMIN' || this.offline()) return;
    const last = Number(localStorage.getItem('gd.prefetch') || 0);
    if (!force && Date.now() - last < 6 * 3600 * 1000) return;
    try {
      const list = await this.recipes('', null, null);
      await this.tags(); await this.categories();
      for (const r of list.slice(0, 40)) { if (this.offline()) return; await this.recipe(r.id!); }
      await this.shoppingList('personal'); if (u.tenantId) await this.shoppingList('shared');
      localStorage.setItem('gd.prefetch', String(Date.now()));
    } catch { /* ohne Verbindung einfach später */ }
  }

  // ---- Offline-Warteschlange für abgehakte Einkaufsartikel ----
  private readQueue(): { id: number; checked: boolean }[] { try { return JSON.parse(localStorage.getItem('gd.queue') || '[]'); } catch { return []; } }
  pendingChanges() { return this.readQueue().length; }
  /** Legt noch nicht gesendete Offline-Änderungen über eine geladene Einkaufsliste. */
  overlayQueue(list: ShoppingItem[]): ShoppingItem[] {
    const q = this.readQueue(); if (!q.length) return list;
    return list.map(i => { const c = q.find(x => x.id === i.id); return c ? { ...i, checked: c.checked } : i; });
  }
  async flushQueue() {
    let q = this.readQueue(); if (!q.length || !localStorage.getItem(TOKEN)) return;
    const rest: typeof q = [];
    for (const c of q) {
      try { await firstValueFrom(this.http.put('/api/shopping/' + c.id, { checked: c.checked })); }
      catch (e: any) { if (e?.status === 0 || e?.status >= 500) rest.push(c); /* 404/403: Eintrag existiert nicht mehr – verwerfen */ }
    }
    localStorage.setItem('gd.queue', JSON.stringify(rest));
    if (!rest.length) this.refreshBadges();
  }

  private applyLook() {
    const el = document.documentElement; const t = this.theme();
    el.setAttribute('data-theme', t === 'system' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : t);
    el.setAttribute('data-accent', this.accent()); el.setAttribute('data-font', this.fontSize()); el.lang = this.lang();
  }

  private adopt(u: UserInfo) {
    this.user.set(u);
    this.lang.set(u.language as Lang); this.theme.set(u.theme); this.accent.set(u.accent || 'green');
    this.fontSize.set(u.fontSize || 'normal'); this.units.set(u.units || 'metric');
    localStorage.setItem('gd.lang', u.language); localStorage.setItem('gd.theme', u.theme); localStorage.setItem('gd.accent', this.accent());
    localStorage.setItem('gd.font', this.fontSize()); localStorage.setItem('gd.units', this.units());
    this.applyLook();
    this.refreshBadges(); this.flushQueue(); setTimeout(() => this.prefetch(), 1500);
    clearInterval(this.badgeTimer);
    if (u.role !== 'ADMIN') this.badgeTimer = setInterval(() => this.refreshBadges(), 60000);
  }

  private badgeTimer: any;
  /** Zähler für Postfach (Kopfzeile) und Einkaufsliste (offene Artikel beider Listen) aktualisieren. */
  refreshBadges() {
    const u = this.user(); if (!u || u.role === 'ADMIN') return;
    this.incoming().then(l => this.inboxCount.set(l.length)).catch(() => {});
    firstValueFrom(this.http.get<{ personal: number; shared: number }>('/api/shopping/count'))
      .then(c => this.shoppingCount.set(c.personal + c.shared)).catch(() => {});
  }

  setLangLocal(l: Lang) { this.lang.set(l); localStorage.setItem('gd.lang', l); this.applyLook(); }

  async restore() {
    if (!localStorage.getItem(TOKEN)) return;
    // Nur bei ungültigem Token abmelden – ohne Verbindung bleibt die Anmeldung erhalten
    try { this.adopt(await firstValueFrom(this.http.get<UserInfo>('/api/auth/me'))); }
    catch (e: any) { if (e?.status === 401 || e?.status === 403) localStorage.removeItem(TOKEN); }
  }
  async login(email: string, password: string, tenantId: number | null) {
    this.clearApiCache(); localStorage.removeItem('gd.prefetch'); localStorage.removeItem('gd.queue');
    const r = await firstValueFrom(this.http.post<{ token: string; user: UserInfo }>('/api/auth/login', { email, password, tenantId }));
    localStorage.setItem(TOKEN, r.token); this.adopt(r.user);
  }
  async register(name: string, email: string, password: string, tenantId: number) {
    const r = await firstValueFrom(this.http.post<{ token: string; user: UserInfo }>('/api/auth/register', { name, email, password, tenantId }));
    localStorage.setItem(TOKEN, r.token); this.adopt(r.user);
  }
  async logout() {
    clearInterval(this.badgeTimer); this.clearApiCache(); localStorage.removeItem('gd.prefetch'); localStorage.removeItem('gd.queue');
    localStorage.removeItem(TOKEN); this.user.set(null); this.selected.set([]); this.shoppingCount.set(0); this.inboxCount.set(0);
    this.router.navigateByUrl('/login');
  }
  /** Speichert Profil-Einstellungen; Anzeige wird sofort übernommen. */
  async saveSettings(patch: Partial<{ language: string; theme: string; units: string; accent: string; fontSize: string; defaultShare: boolean }>) {
    const u = this.user();
    if (patch.language) this.lang.set(patch.language as Lang);
    if (patch.theme) this.theme.set(patch.theme);
    if (patch.accent) this.accent.set(patch.accent);
    if (patch.fontSize) this.fontSize.set(patch.fontSize);
    if (patch.units) this.units.set(patch.units);
    this.applyLook();
    if (!u) { if (patch.language) localStorage.setItem('gd.lang', patch.language); return; }
    this.adopt(await firstValueFrom(this.http.put<UserInfo>('/api/auth/me/settings', patch)));
  }
  async refreshMe() { this.adopt(await firstValueFrom(this.http.get<UserInfo>('/api/auth/me'))); }
  /** Passwort ändern; das bisherige Token wird ungültig, das neue wird gespeichert. */
  async changePassword(currentPassword: string, newPassword: string) {
    const r = await firstValueFrom(this.http.put<{ token: string; user: UserInfo }>('/api/auth/me/password', { currentPassword, newPassword }));
    localStorage.setItem(TOKEN, r.token); this.adopt(r.user);
  }

  // ---- Mandanten (öffentlich / eigener / Admin) ----
  publicTenants() { return firstValueFrom(this.http.get<PublicTenant[]>('/api/tenants/public')); }
  myTenant() { return firstValueFrom(this.http.get<TenantInfo>('/api/tenant')); }
  saveProfile(p: Record<string, unknown>) { return firstValueFrom(this.http.put<TenantInfo>('/api/tenant/profile', p)); }
  savePolicies(p: Policies, tenantId?: number) {
    return firstValueFrom(tenantId ? this.http.put<TenantInfo>(`/api/admin/tenants/${tenantId}/policies`, p) : this.http.put<TenantInfo>('/api/tenant/policies', p));
  }
  transferAdmin(userId: number) { return firstValueFrom(this.http.post<TenantInfo>('/api/tenant/transfer-admin', { userId })); }
  archiveTenant() { return firstValueFrom(this.http.post('/api/tenant/archive', {})); }
  tenantAudit(limit = 50) { return firstValueFrom(this.http.get<Audit[]>('/api/tenant/audit', { params: { limit } })); }

  tenants() { return firstValueFrom(this.http.get<TenantInfo[]>('/api/admin/tenants')); }
  tenant(id: number) { return firstValueFrom(this.http.get<TenantInfo>('/api/admin/tenants/' + id)); }
  saveTenant(t: Record<string, unknown>, id?: number) {
    return firstValueFrom(id ? this.http.put<TenantInfo>('/api/admin/tenants/' + id, t) : this.http.post<TenantInfo>('/api/admin/tenants', t));
  }
  deleteTenant(id: number) { return firstValueFrom(this.http.delete('/api/admin/tenants/' + id)); }
  audit(tenantId?: number, limit = 100) {
    const params: Params = { limit }; if (tenantId) params['tenantId'] = tenantId;
    return firstValueFrom(this.http.get<Audit[]>('/api/admin/audit', { params }));
  }
  system() { return firstValueFrom(this.http.get<SystemInfo>('/api/admin/system')); }
  backupNow() { return firstValueFrom(this.http.post<{ created: string }>('/api/admin/backup', {})); }

  // ---- Benutzer ----
  users(tenantId?: number) { return firstValueFrom(this.http.get<UserInfo[]>('/api/users', { params: this.tp(tenantId) })); }
  saveUser(u: Record<string, unknown>, id?: number, tenantId?: number) {
    const params = this.tp(tenantId);
    return firstValueFrom(id ? this.http.put<UserInfo>('/api/users/' + id, u, { params }) : this.http.post<UserInfo>('/api/users', u, { params }));
  }
  deleteUser(id: number, tenantId?: number) { return firstValueFrom(this.http.delete('/api/users/' + id, { params: this.tp(tenantId) })); }
  private tp(tenantId?: number): Params { return tenantId ? { tenantId } : {}; }

  // ---- Rezepte ----
  categories() { return firstValueFrom(this.http.get<Category[]>('/api/categories')); }
  addCategory(name: string) { return firstValueFrom(this.http.post<Category>('/api/categories', { name })); }
  deleteCategory(id: number) { return firstValueFrom(this.http.delete('/api/categories/' + id)); }

  recipes(q: string, categoryId: number | null, maxMinutes: number | null, tag: string | null = null, minRating: number | null = null) {
    const p: Params = {};
    if (q) p['q'] = q;
    if (categoryId) p['categoryId'] = categoryId;
    if (maxMinutes) p['maxMinutes'] = maxMinutes;
    if (tag) p['tag'] = tag;
    if (minRating) p['minRating'] = minRating;
    return firstValueFrom(this.http.get<Recipe[]>('/api/recipes', { params: p }));
  }
  tags() { return firstValueFrom(this.http.get<string[]>('/api/recipes/tags')); }
  rate(id: number, stars: number) { return firstValueFrom(this.http.put<Recipe>(`/api/recipes/${id}/rating`, { stars })); }
  saveNote(id: number, text: string) { return firstValueFrom(this.http.put<{ text: string }>(`/api/recipes/${id}/note`, { text })); }
  importUrl(url: string) { return firstValueFrom(this.http.post<Recipe>('/api/recipes/import-url', { url })); }
  recipe(id: number) { return firstValueFrom(this.http.get<Recipe>('/api/recipes/' + id)); }
  saveRecipe(r: Recipe) {
    return firstValueFrom(r.id ? this.http.put<Recipe>('/api/recipes/' + r.id, r) : this.http.post<Recipe>('/api/recipes', r));
  }
  deleteRecipe(id: number) { return firstValueFrom(this.http.delete('/api/recipes/' + id)); }
  bulkDelete(ids: number[]) { return firstValueFrom(this.http.post('/api/recipes/bulk-delete', { ids })); }
  pdf(ids: number[], includeShopping: boolean) { return firstValueFrom(this.http.post('/api/recipes/pdf', { ids, includeShopping }, { responseType: 'blob' })); }
  exportJson(ids: number[]) { return firstValueFrom(this.http.post<unknown>('/api/recipes/export', { ids })); }
  importJson(list: unknown) { return firstValueFrom(this.http.post<{ imported: number; errors: string[] }>('/api/recipes/import', list)); }
  ocr(file: File) { const f = new FormData(); f.append('file', file); return firstValueFrom(this.http.post<Recipe>('/api/recipes/ocr', f)); }

  importPdf(file: File) {
    const f = new FormData(); f.append('file', file);
    return firstValueFrom(this.http.post<{ imported: number; errors: string[]; draft: Recipe | null }>('/api/recipes/import-pdf', f));
  }

  // ---- Rezepte senden (mit Sicherheitscode) ----
  sendRecipe(recipeId: number, alias: string, code: string) {
    return firstValueFrom(this.http.post<{ id: number; recipient: string; expiresAt: string }>('/api/transfers', { recipeId, alias, code }));
  }
  myShare() { return firstValueFrom(this.http.get<{ alias: string; code: string }>('/api/auth/me/share')); }
  setAlias(alias: string) { return firstValueFrom(this.http.put<{ alias: string; code: string }>('/api/auth/me/alias', { alias })); }
  newShareCode() { return firstValueFrom(this.http.post<{ alias: string; code: string }>('/api/auth/me/share/regenerate', {})); }
  incoming() { return firstValueFrom(this.http.get<Transfer[]>('/api/transfers/incoming')); }
  outgoing() { return firstValueFrom(this.http.get<Transfer[]>('/api/transfers/outgoing')); }
  acceptTransfer(id: number) { return firstValueFrom(this.http.post<{ recipeId: number; title: string }>(`/api/transfers/${id}/accept`, {})); }
  declineTransfer(id: number) { return firstValueFrom(this.http.post(`/api/transfers/${id}/decline`, {})); }
  revokeTransfer(id: number) { return firstValueFrom(this.http.delete(`/api/transfers/${id}`)); }

  // ---- Einkaufsliste ----
  shoppingList(scope: ShopScope = 'personal') { return firstValueFrom(this.http.get<ShoppingItem[]>('/api/shopping', { params: { scope } })); }
  async generateShopping(ids: number[], scope: ShopScope = 'personal') {
    const l = await firstValueFrom(this.http.post<ShoppingItem[]>('/api/shopping/generate', { ids }, { params: { scope } })); this.refreshBadges(); return l;
  }
  async addShopping(name: string, amount: number | null, unit: string, scope: ShopScope) {
    const i = await firstValueFrom(this.http.post<ShoppingItem>('/api/shopping/add', { name, amount, unit }, { params: { scope } })); this.refreshBadges(); return i;
  }
  async checkShopping(id: number, checked: boolean) {
    try { const i = await firstValueFrom(this.http.put<ShoppingItem>('/api/shopping/' + id, { checked })); this.refreshBadges(); return i; }
    catch (e: any) {
      if (e?.status !== 0) throw e;
      // Offline: Änderung merken und später senden (letzte Änderung je Artikel gewinnt)
      const q = this.readQueue().filter(c => c.id !== id); q.push({ id, checked });
      localStorage.setItem('gd.queue', JSON.stringify(q));
      return { id, checked } as ShoppingItem;
    }
  }
  async removeShopping(id: number) { await firstValueFrom(this.http.delete('/api/shopping/' + id)); this.refreshBadges(); }
  async clearShopping(scope: ShopScope = 'personal') { await firstValueFrom(this.http.delete('/api/shopping', { params: { scope } })); this.refreshBadges(); }

  download(blob: Blob, filename: string) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click(); URL.revokeObjectURL(a.href);
  }
  errorText(e: any): string {
    if (e?.status === 0 || (e?.status === 503 && e?.error?.message === 'offline'))
      return this.tr('Server nicht erreichbar. Bist du im Heimnetz bzw. WLAN? Bereits geöffnete Rezepte und die Einkaufsliste kannst du weiter ansehen.',
        'Server not reachable. Are you on your home network / Wi-Fi? Recipes you opened before and the shopping list stay available.');
    if (e?.status >= 500) return this.tr('Serverfehler – bitte später erneut versuchen.', 'Server error – please try again later.');
    const m = e?.error?.message; const f = e?.error?.fields;
    return (m ?? 'Error') + (f ? ': ' + Object.keys(f).join(', ') : '');
  }
}

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const api = inject(Api);
  const tok = localStorage.getItem(TOKEN);
  return next(tok ? req.clone({ setHeaders: { Authorization: 'Bearer ' + tok } }) : req).pipe(
    tap({
      next: ev => { if (ev instanceof HttpResponse && req.url.startsWith('/api/')) api.noteResponse(ev.headers.get('X-From-Cache') === '1'); },
      error: (e: HttpErrorResponse) => { if (e.status === 0) api.noteNetworkError(); },
    }),
  );
};

/** Verkleinert ein Bild auf max. `max` px und liefert eine JPEG-Data-URL. */
export function imageToDataUrl(file: File, max = 1000): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image(); const url = URL.createObjectURL(file);
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); resolve(c.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = () => reject(new Error('image')); img.src = url;
  });
}

export function fmtAmount(n: number | null | undefined): string {
  if (n == null) return '';
  return String(Math.round(n * 100) / 100).replace('.', ',');
}

/** Rechnet Menge/Einheit bei Bedarf ins Imperiale System um (g→oz, kg→lb, ml→fl oz, l→qt). */
export function convertUnit(amount: number | null, unit: string | null, units: string): { amount: number | null; unit: string } {
  const u = (unit ?? '').trim();
  if (units !== 'imperial' || amount == null) return { amount, unit: u };
  switch (u.toLowerCase()) {
    case 'g': return { amount: amount / 28.3495, unit: 'oz' };
    case 'kg': return { amount: amount * 2.20462, unit: 'lb' };
    case 'ml': return { amount: amount / 29.5735, unit: 'fl oz' };
    case 'l': return { amount: amount * 1.05669, unit: 'qt' };
    default: return { amount, unit: u };
  }
}

export function timeAgo(iso: string, lang: string): string {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso + (iso.endsWith('Z') ? '' : '')).getTime()) / 60000));
  const de = lang === 'de';
  if (mins < 1) return de ? 'gerade eben' : 'just now';
  if (mins < 60) return de ? `vor ${mins} Min` : `${mins} min ago`;
  const h = Math.round(mins / 60);
  if (h < 24) return de ? `vor ${h} Std` : `${h} h ago`;
  const d = Math.round(h / 24);
  return de ? `vor ${d} Tg` : `${d} d ago`;
}

export function initials(name: string | null | undefined): string {
  return (name ?? '?').split(/\s+/).filter(Boolean).slice(0, 2).map(s => s[0].toUpperCase()).join('') || '?';
}

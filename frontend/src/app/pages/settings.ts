import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Api, initials } from '../api';
import { Policies } from '../types';
import { GdIcon } from '../icon';

@Component({
  selector: 'app-settings',
  imports: [GdIcon, FormsModule],
  template: `
    <div class="page stack narrow3">
      <div><h1>{{ api.t('settings') }}</h1>
        <div class="muted"><span class="dot"></span> {{ api.user()?.tenantName ?? 'System' }}</div></div>

      <section class="card pad row nowrap">
        <div class="avatar lg">{{ ini() }}</div>
        <div class="grow stack-s" style="gap:2px"><b class="serif" style="font-size:1.3rem">{{ api.user()?.name }}</b>
          <span class="muted">{{ api.user()?.email }}</span>
          <span class="chip soft" style="width:fit-content">{{ roleLabel() }}</span></div>
      </section>

      <section class="card pad stack">
        <h3><gd-icon name="palette"/> {{ api.tr('Design & Erscheinungsbild', 'Design & appearance') }}</h3>
        <div class="eyebrow">{{ api.tr('Farbmodus (sofortige Übernahme)', 'Colour mode (applies immediately)') }}</div>
        <div class="tabs">
          <button [class.on]="api.theme() === 'light'" (click)="save({ theme: 'light' })">☀ {{ api.t('light') }}</button>
          <button [class.on]="api.theme() === 'dark'" (click)="save({ theme: 'dark' })">☾ {{ api.t('dark') }}</button>
          <button [class.on]="api.theme() === 'system'" (click)="save({ theme: 'system' })">◐ {{ api.t('system') }}</button>
        </div>
        <div class="row between"><div><b>{{ api.tr('Akzentfarbe & Theming', 'Accent colour & theming') }}</b></div>
          <div class="row" style="gap:10px">
            @for (a of accents; track a.k) { <button class="sw" [style.background]="a.c" [class.on]="api.accent() === a.k" (click)="save({ accent: a.k })" [title]="a.k">{{ api.accent() === a.k ? '✓' : '' }}</button> }
          </div></div>
        <div class="eyebrow">{{ api.tr('Display-Schriftgröße', 'Display font size') }}</div>
        <div class="tabs"><button [class.on]="api.fontSize() === 'normal'" (click)="save({ fontSize: 'normal' })">Standard</button>
          <button [class.on]="api.fontSize() === 'large'" (click)="save({ fontSize: 'large' })">{{ api.tr('Groß (Tablet / Wand)', 'Large (tablet / wall)') }}</button></div>
      </section>

      <section class="card pad stack">
        <h3><gd-icon name="globe"/> {{ api.tr('Sprache & Lokalisierung', 'Language & localisation') }}</h3>
        <div class="eyebrow">{{ api.tr('Oberflächensprache', 'Interface language') }}</div>
        <div class="tabs"><button [class.on]="api.lang() === 'de'" (click)="save({ language: 'de' })">🇩🇪 Deutsch</button>
          <button [class.on]="api.lang() === 'en'" (click)="save({ language: 'en' })">🇬🇧 English</button></div>
        <div class="eyebrow">{{ api.tr('Rezept-Mengeneinheiten', 'Recipe units') }}</div>
        <div class="tabs"><button [class.on]="api.units() === 'metric'" (click)="save({ units: 'metric' })">{{ api.tr('Metrisch (g, ml, kg)', 'Metric (g, ml, kg)') }}</button>
          <button [class.on]="api.units() === 'imperial'" (click)="save({ units: 'imperial' })">{{ api.tr('Imperial (oz, lbs)', 'Imperial (oz, lbs)') }}</button></div>
      </section>

      @if (!standalone) {
        <section class="card pad stack">
          <h3><gd-icon name="phone"/> {{ api.tr('App auf dem Handy installieren', 'Install the app on your phone') }}</h3>
          <div class="muted small">{{ api.tr('GourmetDesk läuft wie eine App im Vollbild, startet vom Startbildschirm und zeigt zuletzt geöffnete Rezepte und die Einkaufsliste auch ohne Empfang.', 'GourmetDesk runs fullscreen like an app, starts from your home screen and shows recently opened recipes and the shopping list even without reception.') }}</div>
          @if (canInstall()) { <button class="btn primary block" (click)="install()"><gd-icon name="download"/> {{ api.tr('Jetzt installieren', 'Install now') }}</button> }
          <div class="note small"><span><b>Android (Chrome):</b> {{ api.tr('Menü ⋮ → „App installieren“ bzw. „Zum Startbildschirm hinzufügen“.', 'Menu ⋮ → “Install app” or “Add to home screen”.') }}<br>
            <b>iPhone (Safari):</b> {{ api.tr('Teilen-Symbol → „Zum Home-Bildschirm“.', 'Share icon → “Add to Home Screen”.') }}<br>
            {{ api.tr('Der Server steht auf dem NAS: Die App funktioniert im Heimnetz (oder per VPN). Unterwegs ohne Verbindung bleiben gespeicherte Rezepte und die Einkaufsliste lesbar.', 'The server runs on the NAS: the app works on your home network (or via VPN). Without a connection, saved recipes and the shopping list stay readable.') }}</span></div>
        </section>
      }

      <section class="card pad stack">
        <h3><gd-icon name="lock"/> {{ api.tr('Passwort ändern', 'Change password') }}</h3>
        @if (pwMsg()) { <div class="alert" [class.ok]="!pwErr()">{{ pwMsg() }}</div> }
        <label class="lbl">{{ api.tr('Aktuelles Passwort', 'Current password') }}
          <input [type]="pwShow() ? 'text' : 'password'" [(ngModel)]="pwOld" autocomplete="current-password"></label>
        <label class="lbl">{{ api.tr('Neues Passwort (mind. 6 Zeichen)', 'New password (min. 6 characters)') }}
          <input [type]="pwShow() ? 'text' : 'password'" [(ngModel)]="pwNew" autocomplete="new-password"></label>
        <label class="lbl">{{ api.tr('Neues Passwort wiederholen', 'Repeat new password') }}
          <input [type]="pwShow() ? 'text' : 'password'" [(ngModel)]="pwNew2" autocomplete="new-password"></label>
        <div class="row between"><label class="row small"><input type="checkbox" [checked]="pwShow()" (change)="pwShow.set(!pwShow())"> {{ api.tr('Anzeigen', 'Show') }}</label>
          <button class="btn primary" [disabled]="!pwOld || pwNew.length < 6 || pwNew !== pwNew2 || api.offline()" (click)="changePw()">{{ api.tr('Passwort ändern', 'Change password') }}</button></div>
        <div class="muted small">{{ api.tr('Andere angemeldete Geräte müssen sich danach neu anmelden.', 'Other signed-in devices have to sign in again afterwards.') }}</div>
      </section>

      @if (!api.isAdmin()) {
        <section class="card pad stack">
          <div class="row between"><h3><gd-icon name="shield"/> {{ api.tr('Rezept-Freigaben & Bearbeitungsrechte', 'Recipe sharing & editing rights') }}</h3><span class="chip">{{ api.tr('Kollaboration', 'Collaboration') }}</span></div>
          <div class="toggle-row"><div><div class="t">{{ api.tr('Eigene Rezepte standardmäßig für Mitglieder freigeben', 'Share own recipes with members by default') }}</div>
            <div class="d">{{ api.tr('Andere Mitglieder dürfen Zutaten, Mengen und Schritte anpassen. Gilt für neu erstellte & gescannte Rezepte.', 'Other members may adjust ingredients, amounts and steps. Applies to new and scanned recipes.') }}</div></div>
            <button class="toggle" [class.on]="api.user()?.defaultShare" (click)="save({ defaultShare: !api.user()?.defaultShare })"></button></div>
          @if (api.isTenantAdmin() && pol(); as p) {
            <div class="toggle-row" style="background:var(--soft)"><div><span class="chip dark">{{ api.tr('Mandanten-Berechtigung', 'Tenant permission') }}</span>
              <div class="t">{{ api.tr('Kollaboratives Bearbeiten im gesamten Kochraum erlauben', 'Allow collaborative editing in the whole kitchen') }}</div>
              <div class="d">{{ api.tr('Admin-Override: gilt global für alle Mitglieder, unabhängig von den Einstellungen der Autoren.', 'Admin override: applies globally to all members, regardless of authors’ settings.') }}</div></div>
              <button class="toggle" [class.on]="p.collaborativeEditing" (click)="toggleCollab(p)"></button></div>
          }
        </section>

        <section class="card pad stack">
          <h3><gd-icon name="key"/> {{ api.tr('Alias & Empfangscode', 'Alias & receive code') }}</h3>
          <div class="muted small">{{ api.tr('Andere Benutzer können dir nur ein Rezept senden, wenn sie deinen Alias und den 3-stelligen Code kennen. Teile beides nur mit Personen, von denen du Rezepte erhalten möchtest.', 'Others can only send you a recipe if they know your alias and the 3-digit code. Share both only with people you want to receive recipes from.') }}</div>
          @if (shareMsg()) { <div class="alert" [class.ok]="!shareErr()">{{ shareMsg() }}</div> }
          <label class="lbl">{{ api.tr('Dein Alias', 'Your alias') }}
            <span class="row nowrap"><input type="text" [(ngModel)]="aliasEdit" autocapitalize="none" autocomplete="off"><button class="btn" style="flex:none" (click)="saveAlias()">{{ api.t('save') }}</button></span></label>
          <div class="codebox"><div><div class="eyebrow">{{ api.tr('Empfangscode', 'Receive code') }}</div><div class="pin">{{ showCode() ? share()?.code : '•••' }}</div></div>
            <div class="row nowrap" style="gap:6px"><button class="btn sm" (click)="showCode.set(!showCode())">{{ showCode() ? '🙈' : '👁' }}</button>
              <button class="btn sm" (click)="newCode()"><gd-icon name="refresh"/> {{ api.tr('Neu erzeugen', 'Regenerate') }}</button></div></div>
        </section>

        @if (api.user()?.allowImportExport || api.user()?.role !== 'USER') {
          <section class="card pad stack">
            <div class="row between"><h3><gd-icon name="archive"/> {{ api.t('dataMgmt') }}</h3><span class="chip">JSON</span></div>
            @if (msg()) { <div class="alert" [class.ok]="!err()">{{ msg() }}</div> }
            <div class="stack-s"><b>{{ api.tr('Rezeptdaten importieren', 'Import recipe data') }}</b>
              <div class="muted small">{{ api.tr('Rezeptsammlungen sichern, mit Verwandten und Freunden austauschen oder aus Vorlagen importieren.', 'Back up recipe collections, share with relatives and friends or import from templates.') }}</div>
              <label class="drop"><gd-icon name="cloud"/> <b>{{ api.tr('JSON-Datei importieren', 'Import JSON file') }}</b><span class="muted small">.json / UTF-8 / max. 15 MB</span>
                <input type="file" accept="application/json,.json" hidden (change)="import($event)"></label>
              <label class="drop"><gd-icon name="file"/> <b>{{ api.tr('PDF-Rezept importieren', 'Import recipe PDF') }}</b><span class="muted small">{{ api.tr('PDFs aus GourmetDesk (verlustfrei) oder fremde PDFs per KI', 'PDFs from GourmetDesk (lossless) or foreign PDFs via AI') }}</span>
                <input type="file" accept="application/pdf,.pdf" hidden (change)="importPdf($event)"></label>
              <div class="note small">✅ <span><b>{{ api.tr('Integrierte Sicherheitsprüfung', 'Built-in validation') }}</b><br>{{ api.tr('Automatische Schema-Prüfung vor der Übernahme.', 'Automatic schema check before import.') }}</span></div></div>
            <hr class="sep">
            <div class="stack-s"><b>{{ api.tr('Rezeptdaten exportieren', 'Export recipe data') }}</b>
              <div class="eyebrow">{{ api.tr('Export-Umfang', 'Export scope') }}</div>
              <button class="scope" [class.on]="scope() === 'all'" (click)="scope.set('all')">{{ api.tr('Alle Rezepte', 'All recipes') }}</button>
              <button class="scope" [class.on]="scope() === 'own'" (click)="scope.set('own')">{{ api.tr('Nur eigene Rezepte', 'Own recipes only') }}</button>
              <button class="scope" [class.on]="scope() === 'week'" (click)="scope.set('week')">{{ api.tr('Zuletzt bearbeitet (7 Tage)', 'Recently edited (7 days)') }}</button>
              <button class="btn primary block" (click)="exportAll()"><gd-icon name="download"/> {{ api.tr('JSON-Export herunterladen', 'Download JSON export') }}</button>
              <button class="btn block" (click)="exportPdf()"><gd-icon name="file"/> {{ api.tr('Als PDF exportieren', 'Export as PDF') }}</button></div>
          </section>
        }
        <section class="card pad stack">
          <h3><gd-icon name="home"/> {{ api.tr('Familie, Mitglieder & Kochraum', 'Family, members & kitchen') }}</h3>
          @if (api.isTenantAdmin()) {
            <button class="act-row" (click)="router.navigateByUrl('/team')"><span class="grow"><b>{{ api.tr('Mitglieder & Freunde verwalten', 'Manage members & friends') }}</b><br><span class="muted small">{{ api.tr('Zugriffsrechte, Richtlinien & Mandanten-Profil', 'Access rights, policies & tenant profile') }}</span></span>›</button>
          } @else { <div class="muted">{{ api.tr('Zugriffsrechte werden vom Administrator deines Kochraums verwaltet.', 'Access rights are managed by your kitchen’s administrator.') }}</div> }
        </section>
      }
      <div class="muted small" style="text-align:center">GourmetDesk 1.0 · {{ api.tr('Selbst gehostet', 'Self-hosted') }}</div>
      <button class="btn block" style="background:var(--error-bg);color:var(--error)" (click)="api.logout()">↪ {{ api.t('logout') }}</button>
    </div>
  `,
  styles: `
    .narrow3 { max-width: 640px; }
    .codebox { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 14px 16px; border-radius: 14px; background: var(--inset); flex-wrap: wrap; }
    .pin { font-family: ui-monospace, Consolas, monospace; font-size: 2rem; font-weight: 800; letter-spacing: .3em; }
    .sw { width: 34px; height: 34px; border-radius: 50%; border: 2px solid transparent; color: #fff; cursor: pointer; font-weight: 800; } .sw.on { border-color: var(--text); }
    .drop { display: grid; gap: 4px; justify-items: center; padding: 22px; border: 2px dashed var(--border); border-radius: 14px; background: var(--inset); cursor: pointer; text-align: center; }
    .scope { display: flex; justify-content: space-between; padding: 12px 14px; border-radius: 12px; border: 2px solid transparent; background: var(--inset); cursor: pointer; font-weight: 600; text-align: left; } .scope.on { border-color: var(--primary); }
    .act-row { display: flex; gap: 12px; align-items: center; padding: 12px; border-radius: 12px; background: var(--inset); border: 0; text-align: left; width: 100%; cursor: pointer; font-size: 1.2rem; } .act-row b { font-size: .875rem; }
  `,
})
export class Settings {
  api = inject(Api); router = inject(Router);
  accents = [{ k: 'green', c: '#264e36' }, { k: 'terracotta', c: '#b0522d' }, { k: 'blue', c: '#2b5a86' }];
  share = signal<{ alias: string; code: string } | null>(null); showCode = signal(false); shareMsg = signal(''); shareErr = signal(false); aliasEdit = '';
  msg = signal(''); err = signal(false); scope = signal<'all' | 'own' | 'week'>('all');
  pol = signal<Policies | null>(null);
  ini = computed(() => initials(this.api.user()?.name));
  roleLabel = computed(() => { const u = this.api.user(); return u?.role === 'ADMIN' ? 'SysAdmin' : u?.role === 'TENANT_ADMIN' ? this.api.tr('Mandanten-Admin', 'Tenant admin') : (u?.roleTitle ?? this.api.tr('Mitglied', 'Member')); });

  standalone = matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
  canInstall = signal(!!(window as any).__installEvt);
  async install() {
    const e = (window as any).__installEvt; if (!e) return;
    e.prompt(); await e.userChoice; (window as any).__installEvt = null; this.canInstall.set(false);
  }
  pwOld = ''; pwNew = ''; pwNew2 = ''; pwShow = signal(false); pwMsg = signal(''); pwErr = signal(false);
  async changePw() {
    try {
      await this.api.changePassword(this.pwOld, this.pwNew);
      this.pwOld = this.pwNew = this.pwNew2 = ''; this.pwMsg.set(this.api.tr('Passwort geändert.', 'Password changed.')); this.pwErr.set(false);
    } catch (e) { this.pwMsg.set(this.api.errorText(e)); this.pwErr.set(true); }
  }

  async newCode() { try { this.share.set(await this.api.newShareCode()); this.showCode.set(true); this.shareMsg.set(this.api.tr('Neuer Code erzeugt – der alte ist ungültig.', 'New code created – the old one is invalid.')); this.shareErr.set(false); } catch (e) { this.shareMsg.set(this.api.errorText(e)); this.shareErr.set(true); } }
  async saveAlias() {
    try { this.share.set(await this.api.setAlias(this.aliasEdit)); this.aliasEdit = this.share()!.alias; this.shareMsg.set(this.api.t('saved')); this.shareErr.set(false); }
    catch (e) { this.shareMsg.set(this.api.errorText(e)); this.shareErr.set(true); }
  }

  constructor() { if (!this.api.isAdmin()) this.api.myShare().then(s => { this.share.set(s); this.aliasEdit = s.alias; }); if (this.api.isTenantAdmin()) this.api.myTenant().then(t => this.pol.set(t.policies)); }

  async save(p: Parameters<Api['saveSettings']>[0]) { try { await this.api.saveSettings(p); } catch { /* lokal bereits übernommen */ } }
  async toggleCollab(p: Policies) {
    try { const t = await this.api.savePolicies({ ...p, collaborativeEditing: !p.collaborativeEditing }); this.pol.set(t.policies); } catch (e) { this.msg.set(this.api.errorText(e)); this.err.set(true); }
  }

  async exportAll() {
    try {
      let all = await this.api.recipes('', null, null); const me = this.api.user()?.id;
      if (this.scope() === 'own') all = all.filter(r => r.ownerId === me);
      if (this.scope() === 'week') all = all.filter(r => Date.now() - new Date(r.updatedAt ?? r.createdAt ?? 0).getTime() < 7 * 864e5);
      const data = await this.api.exportJson(all.map(r => r.id!));
      this.api.download(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), 'rezepte.json');
      this.msg.set(`${all.length} ${this.api.t('recipes')}`); this.err.set(false);
    } catch (e) { this.msg.set(this.api.errorText(e)); this.err.set(true); }
  }

  private async scoped() {
    let all = await this.api.recipes('', null, null); const me = this.api.user()?.id;
    if (this.scope() === 'own') all = all.filter(r => r.ownerId === me);
    if (this.scope() === 'week') all = all.filter(r => Date.now() - new Date(r.updatedAt ?? r.createdAt ?? 0).getTime() < 7 * 864e5);
    return all;
  }
  async exportPdf() {
    try {
      const all = await this.scoped();
      if (!all.length) { this.msg.set(this.api.t('noRecipes')); this.err.set(true); return; }
      this.api.download(await this.api.pdf(all.map(r => r.id!), false), 'rezepte.pdf');
      this.msg.set(`${all.length} ${this.api.t('recipes')}`); this.err.set(false);
    } catch (e) { this.msg.set(this.api.errorText(e)); this.err.set(true); }
  }
  async importPdf(ev: Event) {
    const input = ev.target as HTMLInputElement; const f = input.files?.[0]; if (!f) return;
    this.msg.set(this.api.tr('PDF wird gelesen …', 'Reading PDF …')); this.err.set(false);
    try {
      const r = await this.api.importPdf(f);
      if (r.draft) { sessionStorage.setItem('gd.draft', JSON.stringify(r.draft)); this.router.navigateByUrl('/recipes/new'); return; }
      this.msg.set(`${this.api.t('importDone')}: ${r.imported} ${this.api.t('imported')}` + (r.errors.length ? ' – ' + r.errors.join('; ') : ''));
      this.err.set(r.errors.length > 0 && r.imported === 0);
    } catch (e) { this.msg.set(this.api.errorText(e)); this.err.set(true); }
    input.value = '';
  }

  async import(ev: Event) {
    const input = ev.target as HTMLInputElement; const f = input.files?.[0]; if (!f) return;
    try {
      const parsed = JSON.parse(await f.text());
      const file = Array.isArray(parsed) ? { schema: 'gourmetdesk.recipe', version: 1, recipes: parsed } : parsed;
      const r = await this.api.importJson(file);
      this.msg.set(`${this.api.t('importDone')}: ${r.imported} ${this.api.t('imported')}` + (r.errors.length ? ' – ' + r.errors.join('; ') : ''));
      this.err.set(r.errors.length > 0 && r.imported === 0);
    } catch (e: any) {
      this.msg.set(e instanceof SyntaxError ? 'Ungültiges JSON / invalid JSON' : this.api.errorText(e)); this.err.set(true);
    }
    input.value = '';
  }
}

import { GdIcon } from '../icon';
import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Api, initials, timeAgo } from '../api';
import { Audit, PLANS, TenantInfo, UserInfo } from '../types';
import { Members } from './members';
import { PoliciesPanel } from './policies';

type Tab = 'dash' | 'team' | 'policy' | 'profile';

/** Mandanten-Administration: Dashboard · Team · Richtlinien · Mandant (Profil & Lizenz). */
@Component({
  selector: 'app-team',
  imports: [GdIcon, FormsModule, DecimalPipe, Members, PoliciesPanel],
  template: `
    <div class="page stack narrow2">
      @if (t(); as t) {
        <div class="tabs">
          <button [class.on]="tab() === 'dash'" (click)="tab.set('dash')"><gd-icon name="grid"/> Dashboard</button>
          <button [class.on]="tab() === 'team'" (click)="tab.set('team')"><gd-icon name="users"/> Team</button>
          <button [class.on]="tab() === 'policy'" (click)="tab.set('policy')"><gd-icon name="shield"/> {{ api.tr('Richtlinien', 'Policies') }}</button>
          <button [class.on]="tab() === 'profile'" (click)="tab.set('profile')"><gd-icon name="building"/> {{ api.tr('Mandant', 'Tenant') }}</button>
        </div>
        @if (msg()) { <div class="alert" [class.ok]="!err()">{{ msg() }}</div> }

        @if (tab() === 'dash') {
          <section class="card pad stack-s">
            <div class="row nowrap between" style="align-items:flex-start">
              <div class="stack-s" style="gap:8px">
                <div class="row" style="gap:8px"><span class="chip dark">✓ {{ t.active ? api.tr('MANDANT AKTIV', 'TENANT ACTIVE') : api.tr('ARCHIVIERT', 'ARCHIVED') }}</span><span class="chip soft">{{ planName(t.plan) }}</span></div>
                <h1>{{ t.name }}</h1>
                <div class="muted"># {{ api.tr('Mandanten-ID', 'Tenant ID') }}: #{{ t.id + 100 }}{{ t.city ? ' • ' + t.city : '' }}</div>
              </div>
              <div class="tile-ico"><gd-icon [name]="t.type === 'GASTRO' ? 'utensils' : 'home'"/></div>
            </div>
          </section>
          <div class="g2">
            <div class="card pad stack-s"><div class="eyebrow">{{ api.tr('Team-Plätze', 'Team seats') }}</div>
              <div class="serif n">{{ t.userCount }} <small class="muted">/ {{ t.maxUsers }} {{ api.tr('belegt', 'used') }}</small></div>
              <div class="progress" [class.warn]="t.userCount / t.maxUsers > .8"><i [style.width.%]="pct(t.userCount, t.maxUsers)"></i></div></div>
            <div class="card pad stack-s"><div class="eyebrow">{{ api.tr('Rezepte', 'Recipes') }}</div>
              <div class="serif n">{{ t.recipeCount }} <small class="muted">/ {{ t.maxRecipes }}</small></div>
              <div class="progress"><i [style.width.%]="pct(t.recipeCount, t.maxRecipes)"></i></div></div>
            <div class="card pad stack-s"><div class="eyebrow">{{ api.tr('Speicher', 'Storage') }}</div>
              <div class="serif n">{{ t.storageMb | number:'1.0-0' }} <small class="muted">/ {{ t.maxStorageMb }} MB</small></div>
              <div class="progress"><i [style.width.%]="pct(t.storageMb, t.maxStorageMb)"></i></div></div>
            <div class="card pad stack-s"><div class="eyebrow">{{ api.tr('Mitglieder', 'Members') }}</div>
              <div class="serif n">{{ t.userCount }}</div><div class="muted small">{{ api.tr('davon', 'of which') }} {{ editors() }} {{ api.tr('mit Bearbeitungsrecht', 'with edit rights') }}</div></div>
          </div>
          <div class="card primary pad stack-s"><h3>{{ api.tr('Teamkapazität', 'Team capacity') }}</h3>
            <div style="opacity:.85">{{ api.tr('Noch', 'Still') }} {{ Math.max(0, t.maxUsers - t.userCount) }} {{ api.tr('Lizenzen verfügbar.', 'licenses available.') }}</div></div>
          <h2>{{ api.tr('Mandanten-Aktionen', 'Tenant actions') }}</h2>
          <div class="g2">
            <button class="card pad act" (click)="tab.set('team')"><span class="ai"><gd-icon name="user"/></span><b>{{ api.tr('Mitglied einladen', 'Add member') }}</b><span class="muted small">{{ api.tr('Zugang & Rolle vergeben', 'Assign access & role') }}</span></button>
            <button class="card pad act" (click)="tab.set('policy')"><span class="ai"><gd-icon name="shield"/></span><b>{{ api.tr('Rezept-Richtlinien', 'Recipe policies') }}</b><span class="muted small">{{ api.tr('Freigaben & Standards', 'Sharing & defaults') }}</span></button>
            <button class="card pad act" (click)="exportAll()"><span class="ai"><gd-icon name="download"/></span><b>Backup & Export</b><span class="muted small">{{ api.tr('JSON-Rezeptordner', 'JSON recipe folder') }}</span></button>
            <button class="card pad act" (click)="tab.set('profile')"><span class="ai"><gd-icon name="building"/></span><b>{{ api.tr('Mandant-Profil', 'Tenant profile') }}</b><span class="muted small">{{ api.tr('Lizenz & Stammdaten', 'License & master data') }}</span></button>
          </div>
          <h2>{{ api.tr('Mandanten-Aktivitäten', 'Tenant activity') }}</h2>
          <section class="card pad">
            @for (a of log(); track a.id) {
              <div class="entry"><div class="avatar" style="width:38px;height:38px;font-size:.8rem">{{ ini(a.actor) }}</div>
                <div class="grow"><div class="row between nowrap"><b>{{ a.actor }}</b><span class="muted small">{{ ago(a.at) }}</span></div><div class="muted">{{ a.action }}</div></div></div>
            } @empty { <div class="muted">{{ api.tr('Noch keine Aktivitäten.', 'No activity yet.') }}</div> }
          </section>
        }

        @if (tab() === 'team') {
          <div><div class="eyebrow">{{ api.tr('Zugriffsverwaltung', 'Access management') }}</div><h2>{{ api.tr('Team & Rollen', 'Team & roles') }}</h2></div>
          <div class="card inset pad stack-s">
            <div class="row between"><span class="muted"><gd-icon name="file"/> {{ api.tr('Lizenzkontingent', 'License quota') }}</span><b>{{ t.userCount }} {{ api.tr('von', 'of') }} {{ t.maxUsers }}</b></div>
            <div class="progress" [class.warn]="t.userCount / t.maxUsers > .8"><i [style.width.%]="pct(t.userCount, t.maxUsers)"></i></div>
          </div>
          <app-members (changed)="reload()" />
        }

        @if (tab() === 'policy') {
          <div><div class="eyebrow">{{ api.tr('Governance', 'Governance') }}</div><h2>{{ api.tr('Mandanten-Rezeptrichtlinien', 'Tenant recipe policies') }}</h2></div>
          <app-policies [value]="t.policies" (saved)="reload()" />
        }

        @if (tab() === 'profile') {
          <section class="card pad stack">
            <div class="row nowrap"><div class="tile-ico dark" style="width:64px;height:64px;font-size:30px"><gd-icon [name]="t.type === 'GASTRO' ? 'utensils' : 'home'"/></div>
              <div><div class="eyebrow">{{ api.tr('Mandant', 'Tenant') }} #{{ t.id + 100 }}</div><h2>{{ t.name }}</h2>
                <div class="muted">{{ t.type === 'GASTRO' ? api.tr('Gastro-Einheit', 'Restaurant unit') : api.tr('Privathaushalt', 'Private household') }}</div></div></div>
            <div class="eyebrow">{{ api.tr('Betriebsart', 'Operation type') }}</div>
            <div class="tabs"><button [class.on]="pf.type === 'GASTRO'" (click)="pf.type = 'GASTRO'"><gd-icon name="utensils"/> {{ api.tr('Gastronomie / Team', 'Restaurant / team') }}</button>
              <button [class.on]="pf.type === 'PRIVATE'" (click)="pf.type = 'PRIVATE'"><gd-icon name="home"/> {{ api.tr('Privathaushalt', 'Private household') }}</button></div>
          </section>
          <section class="card pad stack">
            <div class="row between"><h3><gd-icon name="user"/> {{ api.tr('Stammdaten', 'Master data') }}</h3><span class="chip soft">{{ api.tr('Aktiv verifiziert', 'Verified') }}</span></div>
            <label class="lbl">{{ api.tr('Name der Organisationseinheit', 'Organisation name') }}<input type="text" [value]="t.name" disabled></label>
            <label class="lbl">{{ api.tr('Standort & Küchenadresse', 'Location & address') }}<input type="text" [(ngModel)]="pf.street"></label>
            <div class="cols2"><input type="text" [(ngModel)]="pf.zip" placeholder="PLZ"><input type="text" [(ngModel)]="pf.city" [placeholder]="api.tr('Stadt', 'City')"></div>
            <label class="lbl">{{ api.tr('Primäre Kontakt-E-Mail', 'Primary contact email') }}<input type="email" [(ngModel)]="pf.contactEmail"></label>
            <button class="btn primary" (click)="saveProfile()"><gd-icon name="save"/> {{ api.t('save') }}</button>
          </section>
          <section class="card pad stack">
            <div class="row between"><h3><gd-icon name="shield"/> {{ api.tr('Lizenz & Kontingente', 'License & quotas') }}</h3><span class="chip dark">{{ planName(t.plan) }}</span></div>
            <div class="muted">{{ t.licenseUntil ? api.tr('Lizenz gültig bis ', 'License valid until ') + t.licenseUntil : api.tr('Lizenz unbefristet.', 'License unlimited.') }}</div>
            <div class="card inset pad stack-s" style="box-shadow:none"><div class="row between"><b>{{ api.tr('Nutzerkontingent (Teammitglieder)', 'User quota (team members)') }}</b><b>{{ t.userCount }} / {{ t.maxUsers }}</b></div>
              <div class="progress"><i [style.width.%]="pct(t.userCount, t.maxUsers)"></i></div>
              <div class="row between muted small"><span>{{ pct(t.userCount, t.maxUsers) }}% {{ api.tr('ausgelastet', 'used') }}</span><span>{{ Math.max(0, t.maxUsers - t.userCount) }} {{ api.tr('freie Plätze', 'free seats') }}</span></div></div>
            <div class="card inset pad stack-s" style="box-shadow:none"><div class="row between"><b>{{ api.tr('Rezeptspeicher', 'Recipe storage') }}</b><b>{{ t.recipeCount }} / {{ t.maxRecipes }}</b></div>
              <div class="progress"><i [style.width.%]="pct(t.recipeCount, t.maxRecipes)"></i></div>
              <div class="row between muted small"><span>{{ pct(t.recipeCount, t.maxRecipes) }}% {{ api.tr('Kapazität', 'capacity') }}</span><span>{{ t.maxRecipes - t.recipeCount }} {{ api.tr('freie Speicherplätze', 'free slots') }}</span></div></div>
            <div class="note small">ℹ️ <span>{{ api.tr('Lizenzpakete und Kontingente werden vom Systemadministrator angepasst.', 'License packages and quotas are adjusted by the system administrator.') }}</span></div>
          </section>
          <section class="card pad stack">
            <h3><gd-icon name="shield"/> {{ api.tr('Datenhoheit & Aktionen', 'Data sovereignty & actions') }}</h3>
            <div class="muted">{{ api.tr('Exporte, Backups und Team-Zugänge dieses Kochraums verwalten.', 'Manage exports, backups and team access of this kitchen.') }}</div>
            <button class="act-row" (click)="exportAll()"><span class="ai"><gd-icon name="download"/></span><span class="grow"><b>{{ api.tr('Vollständiges Mandanten-Backup', 'Full tenant backup') }}</b><br><span class="muted small">{{ api.tr('JSON-Export aller Rezepte (Standardformat)', 'JSON export of all recipes (standard format)') }}</span></span>›</button>
            <label class="act-row" style="cursor:pointer"><span class="ai"><gd-icon name="upload"/></span><span class="grow"><b>{{ api.tr('Rezeptdaten importieren', 'Import recipe data') }}</b><br><span class="muted small">{{ api.tr('JSON-Import in diesen Mandanten einspielen', 'Import JSON into this tenant') }}</span></span>›
              <input type="file" accept="application/json,.json" hidden (change)="importFile($event)"></label>
          </section>
          <section class="danger pad stack">
            <h3 style="color:var(--error)"><gd-icon name="warn"/> {{ api.tr('Gefahrenzone des Mandanten', 'Tenant danger zone') }}</h3>
            <div class="muted">{{ api.tr('Diese Aktionen betreffen ausschließlich den Kochraum', 'These actions only affect the kitchen') }} „{{ t.name }}“.</div>
            <div class="card pad stack-s"><div class="row between"><b>{{ api.tr('Admin-Rechte übertragen', 'Transfer admin rights') }}</b><span class="muted small">{{ api.tr('Irreversibel', 'Irreversible') }}</span></div>
              <div class="muted small">{{ api.tr('Überträgt die Mandantenverantwortung an ein anderes Mitglied. Sie werden danach zum Standard-Benutzer herabgestuft.', 'Transfers tenant responsibility to another member. You will be demoted to a standard user.') }}</div>
              <select [(ngModel)]="transferTo"><option [ngValue]="null">{{ api.tr('Mitglied wählen …', 'Choose member …') }}</option>
                @for (u of candidates(); track u.id) { <option [ngValue]="u.id">{{ u.name }}</option> }</select>
              <button class="btn" [disabled]="!transferTo" (click)="confirm.set('transfer')"><gd-icon name="swap"/> {{ api.tr('Admin-Rechte übertragen', 'Transfer admin rights') }}</button></div>
            <div class="card pad stack-s"><div class="row between"><b style="color:var(--error)">{{ api.tr('Kochraum archivieren', 'Archive kitchen') }}</b><span class="chip err">{{ api.tr('Gefahr', 'Danger') }}</span></div>
              <div class="muted small">{{ api.tr('Sperrt den Zugriff für alle', 'Blocks access for all') }} {{ t.userCount }} {{ api.tr('Teammitglieder. Wiederherstellung nur durch den Systemadministrator.', 'team members. Restoring is only possible by the system administrator.') }}</div>
              <button class="btn" style="background:var(--error);color:#fff" (click)="confirm.set('archive')"><gd-icon name="archive"/> {{ api.tr('Mandant archivieren', 'Archive tenant') }}</button></div>
          </section>
        }
      } @else { <div class="muted">{{ api.t('loading') }}</div> }
    </div>

    @if (confirm()) {
      <div class="modal-bg" (click)="confirm.set(null)"><div class="modal" (click)="$event.stopPropagation()">
        <h3>{{ confirm() === 'archive' ? api.tr('Kochraum wirklich archivieren?', 'Really archive kitchen?') : api.tr('Admin-Rechte wirklich übertragen?', 'Really transfer admin rights?') }}</h3>
        <div class="muted">{{ confirm() === 'archive' ? api.tr('Alle Mitglieder (auch Sie) verlieren sofort den Zugriff.', 'All members (including you) lose access immediately.') : api.tr('Sie werden zum Standard-Benutzer.', 'You will become a standard user.') }}</div>
        <div class="row" style="justify-content:flex-end"><button class="btn" (click)="confirm.set(null)">{{ api.t('cancel') }}</button>
          <button class="btn danger" (click)="doConfirm()">{{ api.tr('Bestätigen', 'Confirm') }}</button></div>
      </div></div>
    }
  `,
  styles: `
    .narrow2 { max-width: 820px; }
    .g2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; } .n { font-size: 1.8rem; font-weight: 600; }
    .act { display: grid; gap: 4px; text-align: left; cursor: pointer; justify-items: start; } .ai { white-space: nowrap; overflow: hidden; width: 40px; height: 40px; border-radius: 10px; font-size: 16px !important; background: var(--soft); display: grid; place-items: center; font-size: 18px; flex: none; }
    .entry { display: flex; gap: 12px; padding: 10px 0; border-top: 1px solid var(--border); } .entry:first-child { border-top: 0; }
    .act-row { display: flex; gap: 12px; align-items: center; padding: 12px; border-radius: 12px; background: var(--inset); border: 0; text-align: left; width: 100%; cursor: pointer; font-size: 1.2rem; }
    .act-row b { font-size: .875rem; } .danger { border-radius: 14px; background: var(--error-bg); display: grid; gap: 12px; }
    .danger .card { background: var(--surface); } @media (max-width: 520px) { .g2 { gap: 8px; } }
  `,
})
export class Team {
  api = inject(Api); router = inject(Router); Math = Math; ini = initials;
  tab = signal<Tab>('dash'); t = signal<TenantInfo | null>(null); log = signal<Audit[]>([]); members = signal<UserInfo[]>([]);
  msg = signal(''); err = signal(false); confirm = signal<'archive' | 'transfer' | null>(null);
  transferTo: number | null = null;
  pf = { type: 'PRIVATE', street: '', zip: '', city: '', contactEmail: '' };
  candidates = computed(() => this.members().filter(u => u.role === 'USER' && u.active));
  editors = computed(() => this.members().filter(u => u.canEdit || u.role !== 'USER').length);

  constructor() { this.reload(); }
  async reload() {
    const [t, log, m] = await Promise.all([this.api.myTenant(), this.api.tenantAudit(6), this.api.users()]);
    this.t.set(t); this.log.set(log); this.members.set(m);
    this.pf = { type: t.type, street: t.street ?? '', zip: t.zip ?? '', city: t.city ?? '', contactEmail: t.contactEmail ?? '' };
  }
  planName(p: string) { return PLANS[p] ? (p === 'FREE' ? this.api.tr('Kostenlos', 'Free') : PLANS[p].de) : p; }
  pct(a: number, b: number) { return Math.min(100, Math.round(a * 100 / Math.max(1, b))); }
  ago(iso: string) { return timeAgo(iso, this.api.lang()); }
  private ok(m: string) { this.msg.set(m); this.err.set(false); }
  private fail(e: unknown) { this.msg.set(this.api.errorText(e)); this.err.set(true); }

  async saveProfile() {
    try { this.t.set(await this.api.saveProfile(this.pf)); this.ok(this.api.t('saved')); } catch (e) { this.fail(e); }
  }
  async exportAll() {
    try {
      const list = await this.api.recipes('', null, null);
      const data = await this.api.exportJson(list.map(r => r.id!));
      this.api.download(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), 'mandanten-backup.json');
    } catch (e) { this.fail(e); }
  }
  async importFile(ev: Event) {
    const f = (ev.target as HTMLInputElement).files?.[0]; if (!f) return;
    try { const r = await this.api.importJson(JSON.parse(await f.text())); this.ok(`${this.api.t('importDone')}: ${r.imported} ${this.api.t('imported')}`); await this.reload(); }
    catch (e) { this.fail(e); }
    (ev.target as HTMLInputElement).value = '';
  }
  async doConfirm() {
    const c = this.confirm(); this.confirm.set(null);
    try {
      if (c === 'archive') { await this.api.archiveTenant(); await this.api.logout(); }
      else if (c === 'transfer' && this.transferTo) { await this.api.transferAdmin(this.transferTo); await this.api.refreshMe(); this.router.navigateByUrl('/recipes'); }
    } catch (e) { this.fail(e); }
  }
}

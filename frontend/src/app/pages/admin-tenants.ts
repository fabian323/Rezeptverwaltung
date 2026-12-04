import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Api } from '../api';
import { PLANS, TenantInfo } from '../types';
import { GdIcon } from '../icon';

@Component({
  selector: 'app-admin-tenants',
  imports: [GdIcon, FormsModule, DecimalPipe],
  template: `
    <div class="page stack">
      <div class="row nowrap between" style="align-items:flex-start">
        <div>
          <h1>{{ api.tr('Mandanten-Übersicht', 'Tenant overview') }}</h1>
          <div class="muted">{{ api.tr('Verwaltung aller getrennten Kochräume, Familien & Gastronomie-Betriebe', 'Management of all separated kitchens, families & restaurants') }}</div>
        </div>
        <button class="btn primary" style="flex:none" (click)="router.navigateByUrl('/admin/new')"><gd-icon name="building"/>＋ {{ api.tr('Neu', 'New') }}</button>
      </div>
      @if (msg()) { <div class="alert" [class.ok]="!err()">{{ msg() }}</div> }

      <div class="stats">
        <div class="card inset pad"><div class="eyebrow">{{ api.tr('Mandanten', 'Tenants') }}</div>
          <div class="big"><span class="serif">{{ activeCount() }}</span> <small>{{ api.tr('Aktiv', 'Active') }}</small></div>
          <div class="muted small">{{ privateCount() }} {{ api.tr('Privat', 'Private') }} · {{ gastroCount() }} Gastro</div></div>
        <div class="card inset pad"><div class="eyebrow">{{ api.tr('Benutzer', 'Users') }}</div>
          <div class="big"><span class="serif">{{ userSum() }}</span> <small>{{ api.tr('Gesamt', 'Total') }}</small></div>
          <div class="muted small">{{ recipeSum() }} {{ api.tr('Rezepte', 'recipes') }}</div></div>
        <div class="card primary pad"><div class="eyebrow" style="color:inherit;opacity:.8">{{ api.tr('Trennung', 'Isolation') }}</div>
          <div class="big"><span class="serif">100%</span></div>
          <div class="small" style="opacity:.8">{{ api.tr('Mandanten-Schlüssel auf allen Daten', 'Tenant key on all data') }}</div></div>
      </div>

      <div class="searchbox">
        <span class="ico"><gd-icon name="search"/></span>
        <input type="search" [(ngModel)]="q" [placeholder]="api.tr('Mandant oder ID suchen (#101, Bistro …)', 'Search tenant or ID (#101, bistro …)')">
        @if (q) { <button class="iconbtn x" (click)="q = ''">✕</button> }
      </div>
      <div class="chips">
        <button class="fchip" [class.on]="filter() === 'all'" (click)="filter.set('all')">{{ api.tr('Alle', 'All') }} ({{ tenants().length }})</button>
        <button class="fchip" [class.on]="filter() === 'PRIVATE'" (click)="filter.set('PRIVATE')">{{ api.tr('Familie & Privat', 'Family & private') }} ({{ privateCount() }})</button>
        <button class="fchip" [class.on]="filter() === 'GASTRO'" (click)="filter.set('GASTRO')">{{ api.tr('Gastronomie', 'Restaurants') }} ({{ gastroCount() }})</button>
        <button class="fchip" [class.on]="filter() === 'inactive'" (click)="filter.set('inactive')">{{ api.tr('Inaktiv', 'Inactive') }} ({{ inactiveCount() }})</button>
      </div>

      <div class="list">
        @for (t of shown(); track t.id) {
          <article class="card pad stack-s">
            <div class="row nowrap" style="align-items:flex-start">
              <div class="tile-ico" [class.dark]="t.type === 'GASTRO'"><gd-icon [name]="t.type === 'GASTRO' ? 'utensils' : 'home'"/></div>
              <div class="grow stack-s" style="gap:6px">
                <div class="row" style="gap:8px"><h3>{{ t.name }}</h3><span class="chip small">#{{ t.id + 100 }}</span></div>
                <div class="row" style="gap:8px">
                  <span class="chip" [class.soft]="t.type === 'GASTRO'">{{ planName(t.plan) }}</span>
                  <span class="small"><span class="dot" [class.off]="!t.active"></span> {{ t.active ? api.tr('Aktiv', 'Active') : api.tr('Inaktiv', 'Inactive') }}</span>
                  @if (t.licenseUntil && expired(t)) { <span class="chip err">{{ api.tr('Lizenz abgelaufen', 'License expired') }}</span> }
                </div>
              </div>
              <div class="menu-wrap">
                <button class="iconbtn" (click)="menu.set(menu() === t.id ? null : t.id)">⋮</button>
                @if (menu() === t.id) {
                  <div class="menu" (click)="menu.set(null)">
                    <button (click)="router.navigateByUrl('/admin/edit/' + t.id)"><gd-icon name="edit"/> {{ api.tr('Bearbeiten', 'Edit') }}</button>
                    <button (click)="router.navigate(['/admin/users'], { queryParams: { tenant: t.id } })"><gd-icon name="users"/> {{ api.tr('Benutzer verwalten', 'Manage users') }}</button>
                    <button (click)="router.navigate(['/admin/rights'], { queryParams: { tenant: t.id } })"><gd-icon name="shield"/> {{ api.tr('Rechte & Rollen', 'Rights & roles') }}</button>
                    <button (click)="toggleActive(t)">{{ t.active ? '⏸ ' + api.tr('Deaktivieren', 'Deactivate') : '▶ ' + api.tr('Aktivieren', 'Activate') }}</button>
                    <button class="danger" (click)="del.set(t)"><gd-icon name="trash"/> {{ api.tr('Löschen', 'Delete') }}</button>
                  </div>
                }
              </div>
            </div>
            <div class="statbox">
              <div><div class="l">{{ t.type === 'GASTRO' ? api.tr('Köche', 'Cooks') : api.tr('Mitglieder', 'Members') }}</div><div class="v">{{ t.userCount }}</div></div>
              <div><div class="l">{{ api.tr('Rezepte', 'Recipes') }}</div><div class="v">{{ t.recipeCount }}</div></div>
              <div><div class="l">{{ api.tr('Speicher', 'Storage') }}</div><div class="v">{{ t.storageMb < 1 ? '< 1' : (t.storageMb | number:'1.0-0') }} MB</div></div>
              <div><div class="l">Admin</div><div class="v" [title]="t.adminEmail ?? ''">{{ t.adminName ?? '–' }}</div></div>
            </div>
            <div>
              <div class="row between small muted"><span>{{ api.tr('Lizenzkontingent', 'License quota') }}</span><span>{{ t.userCount }} / {{ t.maxUsers }} · {{ t.recipeCount }} / {{ t.maxRecipes }} {{ api.tr('Rezepte', 'recipes') }}</span></div>
              <div class="progress" [class.warn]="t.userCount / t.maxUsers > .8" [class.err]="t.userCount >= t.maxUsers"><i [style.width.%]="pct(t.userCount, t.maxUsers)"></i></div>
            </div>
          </article>
        } @empty {
          <div class="card pad muted">{{ api.tr('Keine Mandanten gefunden.', 'No tenants found.') }}</div>
        }
      </div>

      <div class="note">
        <div class="tile-ico dark" style="width:44px;height:44px;font-size:20px"><gd-icon name="lock"/></div>
        <div><h4>{{ api.tr('Strikte Mandantentrennung aktiv', 'Strict tenant isolation active') }}</h4>
          <div class="muted">{{ api.tr('Jeder Kochraum ist durch einen Mandanten-Schlüssel getrennt. Kein Übergreifen von Rezepten, Einkaufslisten oder Benutzern zwischen Mandanten.',
            'Every kitchen is separated by a tenant key. Recipes, shopping lists and users never cross tenants.') }}</div></div>
      </div>
    </div>

    @if (del(); as t) {
      <div class="modal-bg" (click)="del.set(null)"><div class="modal" (click)="$event.stopPropagation()">
        <h3>{{ api.tr('Mandant löschen?', 'Delete tenant?') }}</h3>
        <div class="muted">„{{ t.name }}“ – {{ t.userCount }} {{ api.tr('Benutzer', 'users') }}, {{ t.recipeCount }} {{ api.tr('Rezepte', 'recipes') }}. {{ api.t('confirmDeleteText') }}</div>
        <div class="row" style="justify-content:flex-end"><button class="btn" (click)="del.set(null)">{{ api.t('cancel') }}</button>
          <button class="btn danger" (click)="remove(t)">{{ api.t('delete') }}</button></div>
      </div></div>
    }
  `,
  styles: `
    .stats { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px; }
    .big { font-size: 1.1rem; margin: 2px 0; } .big .serif { font-size: 2rem; font-weight: 600; } .big small { font-weight: 700; color: inherit; opacity: .8; }
    .list { display: grid; gap: 14px; grid-template-columns: repeat(auto-fill, minmax(340px, 1fr)); align-items: start; }
    @media (max-width: 640px) { .stats { grid-template-columns: 1fr 1fr; } .stats > :last-child { grid-column: 1 / -1; } }
  `,
})
export class AdminTenants {
  api = inject(Api); router = inject(Router);
  tenants = signal<TenantInfo[]>([]);
  q = ''; filter = signal<'all' | 'PRIVATE' | 'GASTRO' | 'inactive'>('all'); menu = signal<number | null>(null);
  del = signal<TenantInfo | null>(null); msg = signal(''); err = signal(false);
  activeCount = computed(() => this.tenants().filter(t => t.active).length);
  privateCount = computed(() => this.tenants().filter(t => t.type !== 'GASTRO').length);
  gastroCount = computed(() => this.tenants().filter(t => t.type === 'GASTRO').length);
  inactiveCount = computed(() => this.tenants().filter(t => !t.active).length);
  userSum = computed(() => this.tenants().reduce((s, t) => s + t.userCount, 0));
  recipeSum = computed(() => this.tenants().reduce((s, t) => s + t.recipeCount, 0));
  shown = computed(() => {
    const q = this.q.trim().toLowerCase().replace('#', ''); const f = this.filter();
    return this.tenants().filter(t => (f === 'all' || (f === 'inactive' ? !t.active : t.type === f))
      && (!q || t.name.toLowerCase().includes(q) || String(t.id + 100) === q || (t.adminName ?? '').toLowerCase().includes(q)));
  });

  constructor() { this.load(); }
  async load() { this.tenants.set(await this.api.tenants()); }
  planName(p: string) { return PLANS[p] ? (p === 'FREE' ? this.api.tr('Kostenlos', 'Free') : PLANS[p].de) : p; }
  pct(a: number, b: number) { return Math.min(100, Math.round(a * 100 / Math.max(1, b))); }
  expired(t: TenantInfo) { return !!t.licenseUntil && new Date(t.licenseUntil) < new Date(); }

  async toggleActive(t: TenantInfo) {
    try {
      await this.api.saveTenant({ name: t.name, type: t.type, active: !t.active, plan: t.plan, licenseUntil: t.licenseUntil, street: t.street, zip: t.zip, city: t.city, contactEmail: t.contactEmail }, t.id);
      this.msg.set(''); await this.load();
    } catch (e) { this.msg.set(this.api.errorText(e)); this.err.set(true); }
  }
  async remove(t: TenantInfo) {
    this.del.set(null);
    try { await this.api.deleteTenant(t.id); this.msg.set(this.api.tr('Mandant gelöscht.', 'Tenant deleted.')); this.err.set(false); await this.load(); }
    catch (e) { this.msg.set(this.api.errorText(e)); this.err.set(true); }
  }
}

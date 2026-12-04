import { GdIcon } from '../icon';
import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, initials } from '../api';
import { UserInfo } from '../types';

/** Mitgliederliste (Benutzer & Zugänge) – für den Administrator (mit tenantId) und den Mandanten-Admin. */
@Component({
  selector: 'app-members',
  imports: [GdIcon, FormsModule],
  template: `
    @if (msg()) { <div class="alert" [class.ok]="!err()">{{ msg() }}</div> }
    <button class="btn primary block" (click)="openNew()"><gd-icon name="user"/>＋ {{ api.tr('Neues Mitglied hinzufügen', 'Add new member') }}</button>
    <div class="searchbox"><span class="ico"><gd-icon name="search"/></span>
      <input type="search" [(ngModel)]="q" [placeholder]="api.tr('Name oder E-Mail suchen …', 'Search name or email …')"></div>
    <div class="chips">
      <button class="fchip" [class.on]="filter() === 'all'" (click)="filter.set('all')">{{ api.tr('Alle', 'All') }} ({{ users().length }})</button>
      <button class="fchip" [class.on]="filter() === 'admin'" (click)="filter.set('admin')">Admins ({{ count('admin') }})</button>
      <button class="fchip" [class.on]="filter() === 'edit'" (click)="filter.set('edit')">{{ api.tr('Köche / Ersteller', 'Cooks / creators') }} ({{ count('edit') }})</button>
      <button class="fchip" [class.on]="filter() === 'guest'" (click)="filter.set('guest')">{{ api.tr('Gäste', 'Guests') }} ({{ count('guest') }})</button>
    </div>

    <div class="list">
      @for (u of shown(); track u.id) {
        <article class="card pad stack-s">
          <div class="row nowrap" style="align-items:flex-start">
            <div class="avatar" [style.opacity]="u.active ? 1 : .5">{{ ini(u.name) }}<span class="dot st" [class.off]="!u.active"></span></div>
            <div class="grow">
              <div class="row" style="gap:8px"><h4 class="serif" style="font-size:1.1rem">{{ u.name }}</h4>
                <span class="chip" [class.dark]="u.role === 'TENANT_ADMIN'">{{ u.role === 'TENANT_ADMIN' ? api.tr('Mandanten-Admin', 'Tenant admin') : (u.roleTitle || (u.canEdit ? api.tr('Mitglied', 'Member') : api.tr('Gast', 'Guest'))) }}</span></div>
              <div class="muted small">{{ u.email }}@if (u.alias) { · <b>&#64;{{ u.alias }}</b> }</div>
            </div>
            <div class="menu-wrap">
              <button class="iconbtn" (click)="menu.set(menu() === u.id ? null : u.id)">⋮</button>
              @if (menu() === u.id) {
                <div class="menu" (click)="menu.set(null)">
                  <button (click)="openEdit(u)"><gd-icon name="edit"/> {{ api.tr('Bearbeiten / Passwort', 'Edit / password') }}</button>
                  <button (click)="setActive(u, !u.active)">{{ u.active ? '⏸ ' + api.tr('Sperren', 'Block') : '▶ ' + api.tr('Entsperren', 'Unblock') }}</button>
                  @if (u.id !== api.user()?.id) { <button class="danger" (click)="del.set(u)"><gd-icon name="trash"/> {{ api.tr('Entfernen', 'Remove') }}</button> }
                </div>
              }
            </div>
          </div>
          <div class="row" style="gap:8px">
            <span class="chip"><gd-icon name="book"/> {{ u.recipeCount }} {{ api.tr('Rezepte erstellt', 'recipes created') }}</span>
            <span class="chip" [class.soft]="u.canEdit || u.role !== 'USER'">{{ u.canEdit || u.role !== 'USER' ? '✏️ ' + api.tr('Erstellung & Bearbeitung', 'Create & edit') : '👁 ' + api.tr('Nur Ansehen & Kochmodus', 'View & cooking mode only') }}</span>
            <span class="small grow" style="text-align:right;color:#2e8b57;font-weight:700">{{ u.active ? api.tr('Aktiv', 'Active') : api.tr('Gesperrt', 'Blocked') }}</span>
          </div>
          @if (u.role === 'USER') {
            <div class="toggle-row"><span class="t">{{ api.tr('Rezepte bearbeiten erlaubt', 'Recipe editing allowed') }}</span>
              <button class="toggle" [class.on]="u.canEdit" (click)="setEdit(u, !u.canEdit)"></button></div>
          } @else {
            <div class="toggle-row"><span class="t">{{ api.tr('Vollzugriff auf alle Rezepte des Mandanten', 'Full access to all recipes of the tenant') }}</span><span class="chip soft">✓</span></div>
          }
        </article>
      } @empty { <div class="card pad muted">{{ api.tr('Keine Mitglieder gefunden.', 'No members found.') }}</div> }
    </div>

    <div class="note"><gd-icon name="shield"/> <div><h4>{{ api.tr('Sicherheitsrichtlinie & Datenschutz', 'Security policy & privacy') }}</h4>
      <div class="muted small">{{ api.tr('Änderungen an Zugriffsrechten werden im Audit-Log vermerkt. Passwörter werden ausschließlich als BCrypt-Hash gespeichert.',
        'Changes to access rights are recorded in the audit log. Passwords are stored only as BCrypt hashes.') }}</div></div></div>

    @if (form(); as f) {
      <div class="modal-bg" (click)="form.set(null)"><div class="modal" (click)="$event.stopPropagation()">
        <h3>{{ f.id ? api.tr('Mitglied bearbeiten', 'Edit member') : api.tr('Neues Mitglied', 'New member') }}</h3>
        @if (ferr()) { <div class="alert">{{ ferr() }}</div> }
        <label class="lbl">{{ api.t('name') }} *<input type="text" [(ngModel)]="f.name" [class.invalid]="fsub && !f.name.trim()"></label>
        <label class="lbl">{{ api.t('email') }} *<input type="email" [(ngModel)]="f.email" [disabled]="!!f.id" [class.invalid]="fsub && !f.email.trim()"></label>
        <label class="lbl">{{ f.id ? api.t('newPassword') : api.t('password') + ' *' }}<input type="text" [(ngModel)]="f.password" [class.invalid]="fsub && !f.id && f.password.length < 6"></label>
        <label class="lbl">{{ api.t('role') }}
          <select [(ngModel)]="f.role"><option value="USER">{{ api.tr('Mitglied', 'Member') }}</option><option value="TENANT_ADMIN">{{ api.tr('Mandanten-Admin', 'Tenant admin') }}</option></select></label>
        <label class="lbl">{{ api.tr('Funktion / Bezeichnung (z. B. Koch, Gast)', 'Title (e.g. cook, guest)') }}<input type="text" [(ngModel)]="f.roleTitle"></label>
        <label class="row"><input type="checkbox" [(ngModel)]="f.canEdit"> {{ api.tr('Darf Rezepte erstellen & bearbeiten', 'May create & edit recipes') }}</label>
        <div class="row" style="justify-content:flex-end"><button class="btn" (click)="form.set(null)">{{ api.t('cancel') }}</button>
          <button class="btn primary" (click)="save()">{{ api.t('save') }}</button></div>
      </div></div>
    }
    @if (del(); as u) {
      <div class="modal-bg" (click)="del.set(null)"><div class="modal" (click)="$event.stopPropagation()">
        <h3>{{ api.tr('Mitglied entfernen?', 'Remove member?') }}</h3>
        <div class="muted">{{ u.name }} – {{ api.tr('Rezepte bleiben erhalten, werden aber keinem Autor mehr zugeordnet.', 'Recipes are kept but lose their author.') }}</div>
        <div class="row" style="justify-content:flex-end"><button class="btn" (click)="del.set(null)">{{ api.t('cancel') }}</button>
          <button class="btn danger" (click)="remove(u)">{{ api.tr('Entfernen', 'Remove') }}</button></div>
      </div></div>
    }
  `,
  styles: `.list { display: grid; gap: 14px; grid-template-columns: repeat(auto-fill, minmax(340px, 1fr)); align-items: start; }`,
})
export class Members {
  api = inject(Api);
  tenantId = input<number | undefined>(undefined);
  changed = output<void>();
  users = signal<UserInfo[]>([]);
  q = ''; filter = signal<'all' | 'admin' | 'edit' | 'guest'>('all'); menu = signal<number | null>(null);
  form = signal<{ id?: number; name: string; email: string; password: string; role: string; roleTitle: string; canEdit: boolean } | null>(null);
  del = signal<UserInfo | null>(null); msg = signal(''); err = signal(false); ferr = signal(''); fsub = false;
  ini = initials;
  shown = computed(() => {
    const q = this.q.trim().toLowerCase(); const f = this.filter();
    return this.users().filter(u => (f === 'all' || (f === 'admin' ? u.role === 'TENANT_ADMIN' : f === 'edit' ? u.role === 'USER' && u.canEdit : u.role === 'USER' && !u.canEdit))
      && (!q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)));
  });
  count(f: 'admin' | 'edit' | 'guest') { return this.users().filter(u => f === 'admin' ? u.role === 'TENANT_ADMIN' : f === 'edit' ? u.role === 'USER' && u.canEdit : u.role === 'USER' && !u.canEdit).length; }

  constructor() { effect(() => { this.tenantId(); this.load(); }); }
  async load() {
    try { this.users.set(await this.api.users(this.tenantId())); } catch (e) { this.fail(e); }
  }
  private fail(e: unknown) { this.msg.set(this.api.errorText(e)); this.err.set(true); }

  openNew() { this.ferr.set(''); this.fsub = false; this.form.set({ name: '', email: '', password: '', role: 'USER', roleTitle: '', canEdit: true }); }
  openEdit(u: UserInfo) { this.ferr.set(''); this.fsub = false; this.form.set({ id: u.id, name: u.name, email: u.email, password: '', role: u.role, roleTitle: u.roleTitle ?? '', canEdit: u.canEdit }); }

  async save() {
    const f = this.form(); if (!f) return; this.fsub = true;
    if (!f.name.trim() || !f.email.trim() || (!f.id && f.password.length < 6)) return;
    try {
      await this.api.saveUser({ name: f.name.trim(), email: f.email.trim(), password: f.password || null, role: f.role, roleTitle: f.roleTitle || null, canEdit: f.canEdit }, f.id, this.tenantId());
      this.form.set(null); this.msg.set(''); await this.load(); this.changed.emit();
    } catch (e) { this.ferr.set(this.api.errorText(e)); }
  }
  private async patch(u: UserInfo, p: Record<string, unknown>) {
    try {
      await this.api.saveUser({ name: u.name, email: u.email, role: u.role, roleTitle: u.roleTitle, active: u.active, canEdit: u.canEdit, ...p }, u.id, this.tenantId());
      this.msg.set(''); await this.load(); this.changed.emit();
    } catch (e) { this.fail(e); }
  }
  setEdit(u: UserInfo, v: boolean) { return this.patch(u, { canEdit: v }); }
  setActive(u: UserInfo, v: boolean) { return this.patch(u, { active: v }); }
  async remove(u: UserInfo) {
    this.del.set(null);
    try { await this.api.deleteUser(u.id, this.tenantId()); await this.load(); this.changed.emit(); } catch (e) { this.fail(e); }
  }
}

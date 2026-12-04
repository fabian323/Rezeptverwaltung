import { GdIcon } from '../icon';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Api } from '../api';
import { PLANS } from '../types';

/** „Neuer Mandant anlegen“ (2 Schritte) – gleichzeitig Bearbeiten-Maske (Schritt 1). */
@Component({
  selector: 'app-admin-wizard',
  imports: [GdIcon, FormsModule],
  template: `
    <div class="page stack narrow">
      <div class="row">
        <button class="iconbtn" (click)="router.navigateByUrl('/admin')">←</button>
        <span class="chip soft">{{ api.tr('Privat & Gastro · Multi-Space', 'Private & restaurant · multi-space') }}</span>
        <span class="chip">Multi-Tenant</span>
      </div>
      <h1>{{ editId ? api.tr('Mandant bearbeiten', 'Edit tenant') : api.tr('Neuen Mandanten anlegen', 'Create new tenant') }}</h1>
      @if (!editId) {
        <div class="card pad row between">
          <div class="row"><span class="step-n">{{ step() }}</span><b>{{ api.tr('Schritt', 'Step') }} {{ step() }} {{ api.tr('von', 'of') }} 2</b>
            <span class="muted">{{ step() === 1 ? api.tr('Mandanten-Profil', 'Tenant profile') : api.tr('Mandanten-Administrator', 'Tenant administrator') }}</span></div>
          <div class="row" style="gap:4px"><span class="bar" [class.on]="true"></span><span class="bar" [class.on]="step() === 2"></span></div>
        </div>
      }
      @if (error()) { <div class="alert">{{ error() }}</div> }

      @if (step() === 1) {
        <section class="card pad stack">
          <label class="lbl">{{ api.tr('Name des Kochraums', 'Name of the kitchen') }} *
            <input type="text" [(ngModel)]="f.name" [class.invalid]="sub && !f.name.trim()" placeholder="z.B. Trattoria Bella Vista"></label>
          <div class="eyebrow">{{ api.tr('Art des Mandanten', 'Tenant type') }}</div>
          <div class="cols2">
            <button type="button" class="opt" [class.on]="f.type === 'PRIVATE'" (click)="setType('PRIVATE')"><gd-icon name="home"/><b>{{ api.tr('Familie & Privat', 'Family & private') }}</b>
              <span class="small muted">{{ api.tr('Privater Kochraum zu Hause', 'Private home kitchen') }}</span></button>
            <button type="button" class="opt" [class.on]="f.type === 'GASTRO'" (click)="setType('GASTRO')"><gd-icon name="utensils"/><b>Gastronomie</b>
              <span class="small muted">{{ api.tr('Restaurant, Bistro, Kantine', 'Restaurant, bistro, canteen') }}</span></button>
          </div>
          <label class="lbl">{{ api.tr('Lizenzpaket / Plan', 'License package / plan') }}
            <select [(ngModel)]="f.plan">
              @for (p of plans(); track p) { <option [value]="p">{{ api.lang() === 'de' ? PLANS[p].de : PLANS[p].en }} – {{ PLANS[p].users }} {{ api.tr('Benutzer', 'users') }}, {{ PLANS[p].recipes }} {{ api.tr('Rezepte', 'recipes') }}</option> }
            </select></label>
          <label class="lbl">{{ api.tr('Lizenz gültig bis (leer = unbefristet)', 'License valid until (empty = unlimited)') }}
            <input type="date" [(ngModel)]="f.licenseUntil"></label>
          <label class="lbl">{{ api.tr('Standort & Adresse', 'Location & address') }}
            <input type="text" [(ngModel)]="f.street" [placeholder]="api.tr('Straße und Hausnummer (z. B. Maximilianstraße 4)', 'Street and number')"></label>
          <div class="cols2"><input type="text" [(ngModel)]="f.zip" placeholder="PLZ"><input type="text" [(ngModel)]="f.city" [placeholder]="api.tr('Stadt', 'City')"></div>
          <label class="lbl">{{ api.tr('Kontakt-E-Mail', 'Contact email') }}<input type="email" [(ngModel)]="f.contactEmail"></label>
          @if (editId) {
            <label class="toggle-row"><div><div class="t">{{ api.tr('Mandant aktiv', 'Tenant active') }}</div><div class="d">{{ api.tr('Deaktivierte Mandanten können sich nicht anmelden.', 'Deactivated tenants cannot sign in.') }}</div></div>
              <button type="button" class="toggle" [class.on]="f.active" (click)="f.active = !f.active"></button></label>
          }
        </section>
      } @else {
        <section class="card pad stack">
          <div class="eyebrow">{{ api.tr('Zugang für den Mandanten-Administrator', 'Access for the tenant administrator') }}</div>
          <label class="lbl">{{ api.tr('Vollständiger Name', 'Full name') }} *
            <input type="text" [(ngModel)]="f.adminName" [class.invalid]="sub && !f.adminName.trim()" placeholder="z.B. Maria Rossi"></label>
          <label class="lbl">{{ api.tr('Administrator-E-Mail', 'Administrator email') }} *
            <input type="email" [(ngModel)]="f.adminEmail" [class.invalid]="sub && !f.adminEmail.trim()" placeholder="m.rossi@bellavista-gastro.de"></label>
          <label class="lbl">{{ api.tr('Initial-Passwort', 'Initial password') }} *
            <div class="row nowrap"><input type="text" [(ngModel)]="f.adminPassword" [class.invalid]="sub && f.adminPassword.length < 6">
              <button type="button" class="btn" style="flex:none" (click)="gen()">🎲 {{ api.tr('Generieren', 'Generate') }}</button></div></label>
          <div class="note small"><gd-icon name="key"/> <span>{{ api.tr('Das Initial-Passwort bitte sicher an den Administrator weitergeben – er kann es danach selbst ändern.', 'Pass the initial password to the administrator securely.') }}</span></div>
        </section>
        <section class="card pad stack">
          <h3><gd-icon name="settings"/> {{ api.tr('Isolation & Katalog', 'Isolation & catalogue') }}</h3>
          <div class="toggle-row"><div><div class="t">{{ api.tr('Mandanten-Isolation', 'Tenant isolation') }}</div><div class="d">{{ api.tr('Strikte Datentrennung über den Mandanten-Schlüssel', 'Strict data separation via tenant key') }}</div></div>
            <button class="toggle on" disabled></button></div>
          <label class="toggle-row"><div><div class="t">{{ api.tr('Familien-Klassiker & Grundrezepte vorladen', 'Preload family classics & basics') }} <span class="chip soft">{{ api.tr('Empfohlen', 'Recommended') }}</span></div>
            <div class="d">{{ api.tr('Stellt beliebte Alltagsgerichte, Grundteige und Mengenrechner-Vorlagen direkt bereit.', 'Provides popular everyday dishes and base recipes right away.') }}</div></div>
            <button type="button" class="toggle" [class.on]="f.seedStarter" (click)="f.seedStarter = !f.seedStarter"></button></label>
        </section>
      }

      <div class="stack-s">
        @if (!editId && step() === 1) {
          <button class="btn primary block" (click)="next()">{{ api.tr('Weiter', 'Next') }} →</button>
        } @else {
          @if (!editId) { <button class="btn block" (click)="step.set(1)">← {{ api.tr('Zurück', 'Back') }}</button> }
          <button class="btn primary block" [disabled]="busy()" (click)="save()">{{ editId ? '💾 ' + api.t('save') : '＋ ' + api.tr('Kochraum & Admin anlegen', 'Create kitchen & admin') }}</button>
        }
        <button class="btn ghost block" (click)="router.navigateByUrl('/admin')">{{ api.tr('Abbrechen & Zurück zur Übersicht', 'Cancel & back to overview') }}</button>
      </div>
    </div>
  `,
  styles: `
    .bar { width: 22px; height: 6px; border-radius: 3px; background: var(--border); } .bar.on { background: var(--primary); }
    .opt { display: grid; gap: 4px; justify-items: start; padding: 14px; border-radius: 14px; border: 2px solid transparent; background: var(--inset); cursor: pointer; text-align: left; font-size: 1.5rem; }
    .opt b { font-size: .9rem; } .opt.on { border-color: var(--primary); background: color-mix(in srgb, var(--soft) 55%, var(--surface)); }
  `,
})
export class AdminWizard {
  api = inject(Api); router = inject(Router); private route = inject(ActivatedRoute);
  PLANS = PLANS;
  editId: number | null = null; step = signal(1); sub = false; error = signal(''); busy = signal(false);
  f = { name: '', type: 'PRIVATE', plan: 'FREE', licenseUntil: '', street: '', zip: '', city: '', contactEmail: '', active: true,
    adminName: '', adminEmail: '', adminPassword: '', seedStarter: true };
  plans = computed(() => Object.keys(PLANS).filter(p => this.f.type === 'GASTRO' ? true : true));

  constructor() {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.editId = +id;
      this.api.tenant(+id).then(t => this.f = { ...this.f, name: t.name, type: t.type, plan: t.plan, licenseUntil: t.licenseUntil ?? '', street: t.street ?? '',
        zip: t.zip ?? '', city: t.city ?? '', contactEmail: t.contactEmail ?? '', active: t.active });
    } else this.gen();
  }

  setType(t: string) { this.f.type = t; if (t === 'GASTRO' && this.f.plan === 'FREE') this.f.plan = 'GASTRO_STARTER'; if (t === 'PRIVATE' && this.f.plan !== 'FREE') this.f.plan = 'FREE'; }
  gen() { const c = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'; this.f.adminPassword = Array.from({ length: 10 }, () => c[Math.floor(Math.random() * c.length)]).join(''); }
  next() { this.sub = true; if (!this.f.name.trim()) return; this.sub = false; this.step.set(2); }

  async save() {
    this.sub = true; this.error.set('');
    if (!this.f.name.trim()) { this.step.set(1); return; }
    if (!this.editId && (!this.f.adminName.trim() || !this.f.adminEmail.trim() || this.f.adminPassword.length < 6)) return;
    this.busy.set(true);
    try {
      const body: Record<string, unknown> = { name: this.f.name.trim(), type: this.f.type, plan: this.f.plan, licenseUntil: this.f.licenseUntil || null,
        street: this.f.street, zip: this.f.zip, city: this.f.city, contactEmail: this.f.contactEmail, active: this.f.active };
      if (!this.editId) Object.assign(body, { adminName: this.f.adminName, adminEmail: this.f.adminEmail, adminPassword: this.f.adminPassword, seedStarter: this.f.seedStarter });
      await this.api.saveTenant(body, this.editId ?? undefined);
      this.router.navigateByUrl('/admin');
    } catch (e) { this.error.set(this.api.errorText(e)); } finally { this.busy.set(false); }
  }
}

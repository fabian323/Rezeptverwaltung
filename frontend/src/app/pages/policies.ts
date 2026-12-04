import { GdIcon } from '../icon';
import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { Api } from '../api';
import { Policies } from '../types';

/** Richtlinien-Schalter + Rollenmatrix (Rechte & Rollen bzw. Mandanten-Rezeptrichtlinien). */
@Component({
  selector: 'app-policies',
  imports: [GdIcon],
  template: `
    @if (p(); as v) {
      @if (msg()) { <div class="alert ok">{{ msg() }}</div> }
      @if (err()) { <div class="alert">{{ err() }}</div> }
      <div class="card inset pad row nowrap"><div class="tile-ico dark" style="width:42px;height:42px;font-size:18px"><gd-icon name="lock"/></div>
        <div class="grow"><b>{{ api.tr('Aktuelle Sicherheitsstufe', 'Current security level') }}</b>
          <div class="muted small">{{ v.collaborativeEditing ? api.tr('Kollaborativ', 'Collaborative') : api.tr('Strikt', 'Strict') }}{{ v.versioning ? ' & ' + api.tr('Revisionsgesichert', 'revision-safe') : '' }}</div></div></div>

      <section class="card pad stack">
        <div class="eyebrow">Master Override</div>
        <h3>{{ api.tr('Zentrale Rezept-Bearbeitungs-Policy', 'Central recipe editing policy') }}</h3>
        <div class="toggle-row"><div><div class="t">{{ api.tr('Kollaboratives Bearbeiten im Mandanten erlauben', 'Allow collaborative editing in the tenant') }}</div>
          <div class="d" style="color:#2e8b57;font-weight:700">{{ v.collaborativeEditing ? api.tr('Aktuell aktiv', 'Currently active') : api.tr('Aktuell aus', 'Currently off') }}</div></div>
          <button class="toggle" [class.on]="v.collaborativeEditing" [disabled]="!edit()" (click)="flip('collaborativeEditing')"></button></div>
        <div class="note small">ℹ️ <span>{{ api.tr('Wenn aktiviert, können Autoren individuell festlegen, ob andere Mitglieder ihre Rezepte bearbeiten dürfen. Wenn deaktiviert, wird die Bearbeitung fremder Rezepte mandantenweit gesperrt (Master Override).',
          'When enabled, authors can decide per recipe whether others may edit it. When disabled, editing other members’ recipes is blocked tenant-wide (master override).') }}</span></div>
        <div class="toggle-row"><div><div class="t">{{ api.tr('Standard-Vorgabe für neue Rezepte', 'Default for new recipes') }}</div>
          <div class="d">{{ api.tr('Automatisch für Team / Familie zur Bearbeitung freigeben', 'Automatically share with team / family for editing') }}</div></div>
          <button class="toggle" [class.on]="v.defaultShare" [disabled]="!edit()" (click)="flip('defaultShare')"></button></div>
        <div class="note small"><gd-icon name="lock"/> <i>{{ api.tr('Autoren behalten das Recht, ihre eigenen Rezepte jederzeit zu sperren oder freizugeben.', 'Authors can always lock or unlock their own recipes.') }}</i></div>
      </section>

      <section class="card pad stack">
        <div class="eyebrow">{{ api.tr('Rollenmodell', 'Role model') }}</div>
        <h3>{{ api.tr('Rolle-Matrix & Berechtigungsstufen', 'Role matrix & permission levels') }}</h3>
        <div class="role"><div class="row between"><b><gd-icon name="shield"/> {{ api.tr('Administrator', 'Administrator') }}</b><span class="chip soft">{{ api.tr('Vollzugriff', 'Full access') }}</span></div>
          <div class="muted small">{{ api.tr('Mandant, Benutzer, alle Rezepte löschen und überschreiben, Export sowie Richtlinien.', 'Tenant, users, delete and overwrite all recipes, export and policies.') }}</div></div>
        <div class="role"><div class="row between"><b><gd-icon name="chef"/> {{ api.tr('Rezept-Ersteller / Koch', 'Recipe creator / cook') }}</b><span class="chip">{{ api.tr('Ersteller & Autor', 'Creator & author') }}</span></div>
          <div class="muted small">{{ api.tr('Rezepte erstellen, OCR/Scan nutzen, eigene Rezepte bearbeiten und Freigabe für andere erteilen.', 'Create recipes, use OCR/scan, edit own recipes and share them for editing.') }}</div></div>
        <div class="role"><div class="row between"><b>👨‍👩‍👧 {{ api.tr('Familienmitglied / Küchenhilfe', 'Family member / kitchen aid') }}</b><span class="chip">{{ api.tr('Assistenz', 'Assistant') }}</span></div>
          <div class="muted small">{{ api.tr('Rezepte ansehen, Portionen rechnen, Einkaufslisten erstellen. Bearbeiten nur, wenn vom Autor/Admin erlaubt.', 'View recipes, scale servings, create shopping lists. Editing only if allowed by author/admin.') }}</div></div>
        <div class="role"><div class="row between"><b><gd-icon name="eye"/> {{ api.tr('Gast', 'Guest') }}</b><span class="chip">{{ api.tr('Nur Ansicht', 'View only') }}</span></div>
          <div class="muted small">{{ api.tr('Nur Ansicht freigegebener Rezepte ohne Bearbeitungsrechte.', 'View of shared recipes only, no editing rights.') }}</div></div>
        <div class="toggle-row"><div><div class="t">{{ api.tr('Gäste auf Nur-Lesen beschränken', 'Restrict guests to read-only') }}</div>
          <div class="d">{{ api.tr('Mitglieder ohne Bearbeitungsrecht können keine Rezepte anlegen.', 'Members without edit permission cannot create recipes.') }}</div></div>
          <button class="toggle" [class.on]="v.guestRestriction" [disabled]="!edit()" (click)="flip('guestRestriction')"></button></div>
      </section>

      <section class="card pad stack">
        <div class="eyebrow">{{ api.tr('Integrität & Audit', 'Integrity & audit') }}</div>
        <h3>{{ api.tr('Sicherheits- & Revisions-Einstellungen', 'Security & revision settings') }}</h3>
        <div class="toggle-row"><div><div class="t">{{ api.tr('Änderungshistorie (Versionierung) aktivieren', 'Enable change history (versioning)') }}</div>
          <div class="d">{{ api.tr('Änderungen an Rezepten werden im Audit-Log vermerkt.', 'Recipe changes are written to the audit log.') }}</div></div>
          <button class="toggle" [class.on]="v.versioning" [disabled]="!edit()" (click)="flip('versioning')"></button></div>
        <div class="toggle-row"><div><div class="t">{{ api.tr('Löschschutz für Original-Rezepte', 'Delete protection for original recipes') }} <span class="chip soft">{{ api.tr('Empfohlen', 'Recommended') }}</span></div>
          <div class="d">{{ api.tr('Verhindert versehentliches Löschen durch Mitglieder ohne Administrator-Rang.', 'Prevents accidental deletion by members without administrator rank.') }}</div></div>
          <button class="toggle" [class.on]="v.deleteProtection" [disabled]="!edit()" (click)="flip('deleteProtection')"></button></div>
        <div class="toggle-row"><div><div class="t">{{ api.tr('Import / Export für Mitglieder erlauben', 'Allow import / export for members') }}</div>
          <div class="d">{{ api.tr('Standardformat JSON für Datenaustausch.', 'JSON standard format for data exchange.') }}</div></div>
          <button class="toggle" [class.on]="v.allowImportExport" [disabled]="!edit()" (click)="flip('allowImportExport')"></button></div>
        <div class="toggle-row"><div><div class="t">{{ api.tr('OCR / KI-Import für Mitglieder erlauben', 'Allow OCR / AI import for members') }}</div>
          <div class="d">{{ api.tr('Rezepte per Foto oder Scan erfassen.', 'Capture recipes from photos or scans.') }}</div></div>
          <button class="toggle" [class.on]="v.allowOcr" [disabled]="!edit()" (click)="flip('allowOcr')"></button></div>
      </section>

      @if (edit()) {
        <button class="btn primary block" [disabled]="!dirty()" (click)="save()"><gd-icon name="save"/> {{ api.tr('Richtlinien & Rollen anwenden', 'Apply policies & roles') }}</button>
      }
    }
  `,
  styles: `.role { padding: 14px; border-radius: 14px; background: var(--inset); display: grid; gap: 6px; }`,
})
export class PoliciesPanel {
  api = inject(Api);
  value = input.required<Policies>();
  tenantId = input<number | undefined>(undefined);
  edit = input(true);
  saved = output<Policies>();
  p = signal<Policies | null>(null); orig = signal('');
  msg = signal(''); err = signal('');
  dirty = computed(() => JSON.stringify(this.p()) !== this.orig());
  constructor() { effect(() => { const v = { ...this.value() }; this.p.set(v); this.orig.set(JSON.stringify(v)); this.msg.set(''); }); }
  flip(k: keyof Policies) { this.msg.set(''); this.p.update(v => v && { ...v, [k]: !v[k] }); }
  async save() {
    this.err.set(''); this.msg.set('');
    try { const t = await this.api.savePolicies(this.p()!, this.tenantId()); this.orig.set(JSON.stringify(this.p())); this.msg.set(this.api.tr('Richtlinien gespeichert.', 'Policies saved.')); this.saved.emit(t.policies); }
    catch (e) { this.err.set(this.api.errorText(e)); }
  }
}

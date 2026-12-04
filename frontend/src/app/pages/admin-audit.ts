import { DecimalPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, timeAgo } from '../api';
import { Audit, SystemInfo, TenantInfo } from '../types';
import { GdIcon } from '../icon';

@Component({
  selector: 'app-admin-audit',
  imports: [GdIcon, FormsModule, DecimalPipe],
  template: `
    <div class="page stack narrow">
      <div><div class="eyebrow">{{ api.tr('Revision & Betrieb', 'Revision & operations') }}</div><h1>{{ api.tr('Audit & System', 'Audit & system') }}</h1></div>
      @if (msg()) { <div class="alert" [class.ok]="!err()">{{ msg() }}</div> }

      @if (sys(); as s) {
        <section class="card pad stack">
          <h3><gd-icon name="db"/> {{ api.tr('Systemstatus', 'System status') }}</h3>
          <div class="sgrid">
            <div class="card inset pad"><div class="eyebrow">{{ api.tr('Mandanten', 'Tenants') }}</div><div class="serif n">{{ s.tenants }}</div></div>
            <div class="card inset pad"><div class="eyebrow">{{ api.tr('Benutzer', 'Users') }}</div><div class="serif n">{{ s.users }}</div></div>
            <div class="card inset pad"><div class="eyebrow">{{ api.tr('Rezepte', 'Recipes') }}</div><div class="serif n">{{ s.recipes }}</div></div>
            <div class="card inset pad"><div class="eyebrow">{{ api.tr('Datenbank', 'Database') }}</div><div class="serif n">{{ s.dbSizeMb | number:'1.0-1' }} <small>MB</small></div></div>
          </div>
          <div class="muted small">GourmetDesk {{ s.version }} · Java {{ s.java }} · {{ s.database }}</div>
        </section>
        <section class="card pad stack">
          <h3><gd-icon name="save"/> {{ api.tr('Datensicherung', 'Backup') }}</h3>
          <div class="muted">{{ api.tr('Automatisch täglich um 03:00 Uhr (die letzten 14 Sicherungen werden behalten).', 'Automatically daily at 03:00 (the last 14 backups are kept).') }}</div>
          <button class="btn primary" (click)="backup()">{{ api.t('backupNow') }}</button>
          @if (s.backups.length) {
            <div class="stack-s">@for (b of s.backups; track b) { <div class="row small"><span><gd-icon name="archive"/></span><span>{{ b }}</span></div> }</div>
          }
        </section>
      }

      <section class="card pad stack">
        <div class="row between"><h3><gd-icon name="file"/> {{ api.tr('Audit-Log', 'Audit log') }}</h3>
          <select style="width:auto" [ngModel]="tid()" (ngModelChange)="tid.set(+$event || null); load()">
            <option [value]="0">{{ api.tr('Alle Mandanten', 'All tenants') }}</option>
            @for (x of tenants(); track x.id) { <option [value]="x.id">{{ x.name }}</option> }
          </select></div>
        @for (a of log(); track a.id) {
          <div class="entry"><div class="avatar" style="width:36px;height:36px;font-size:.8rem">{{ a.actor.charAt(0).toUpperCase() }}</div>
            <div class="grow"><div><b>{{ a.actor }}</b> – {{ a.action }}</div>
              <div class="muted small">{{ a.tenant ?? 'System' }} · {{ timeAgo(a.at) }} · {{ a.at.replace('T', ' ').slice(0, 16) }}</div></div></div>
        } @empty { <div class="muted">{{ api.tr('Noch keine Einträge.', 'No entries yet.') }}</div> }
      </section>
    </div>
  `,
  styles: `
    .sgrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: 10px; } .n { font-size: 1.8rem; font-weight: 600; }
    .entry { display: flex; gap: 12px; align-items: flex-start; padding: 8px 0; border-top: 1px solid var(--border); } .entry:first-of-type { border-top: 0; }
  `,
})
export class AdminAudit {
  api = inject(Api);
  sys = signal<SystemInfo | null>(null); log = signal<Audit[]>([]); tenants = signal<TenantInfo[]>([]); tid = signal<number | null>(null);
  msg = signal(''); err = signal(false);
  constructor() {
    this.api.system().then(s => this.sys.set(s)); this.api.tenants().then(t => this.tenants.set(t)); this.load();
  }
  timeAgo(iso: string) { return timeAgo(iso, this.api.lang()); }
  async load() { this.log.set(await this.api.audit(this.tid() ?? undefined, 100)); }
  async backup() {
    try { const r = await this.api.backupNow(); this.msg.set(this.api.t('backupDone') + ': ' + r.created); this.err.set(false); this.sys.set(await this.api.system()); }
    catch (e) { this.msg.set(this.api.errorText(e)); this.err.set(true); }
  }
}

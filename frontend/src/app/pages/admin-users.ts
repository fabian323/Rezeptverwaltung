import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { Api } from '../api';
import { TenantInfo } from '../types';
import { Members } from './members';
import { GdIcon } from '../icon';

@Component({
  selector: 'app-admin-users',
  imports: [GdIcon, FormsModule, Members],
  template: `
    <div class="page stack">
      <div><div class="eyebrow">{{ api.tr('Zugriffsverwaltung', 'Access management') }}</div>
        <h1>{{ api.tr('Benutzer & Zugänge', 'Users & access') }}</h1>
        <div class="muted">{{ api.tr('Familienmitglieder, Köche und Administratoren präzise verwalten.', 'Manage family members, cooks and administrators precisely.') }}</div></div>
      @if (cur(); as t) {
        <div class="card inset pad stack-s">
          <div class="row nowrap between">
            <div class="row nowrap"><div class="tile-ico dark" style="width:44px;height:44px;font-size:20px"><gd-icon [name]="t.type === 'GASTRO' ? 'utensils' : 'home'"/></div>
              <div><div class="eyebrow">{{ api.tr('Aktiver Mandant', 'Active tenant') }} <span class="dot"></span></div><h3>{{ t.name }}</h3></div></div>
            <select style="width:auto;max-width:48%" [ngModel]="tid()" (ngModelChange)="tid.set(+$event)">
              @for (x of tenants(); track x.id) { <option [value]="x.id">{{ x.name }}</option> }
            </select>
          </div>
          <div class="card pad stack-s" style="box-shadow:none">
            <div class="row between"><span class="muted"><gd-icon name="file"/> {{ api.tr('Lizenzkontingent', 'License quota') }}</span><b>{{ t.userCount }} {{ api.tr('von', 'of') }} {{ t.maxUsers }} {{ api.tr('belegt', 'used') }}</b></div>
            <div class="progress" [class.warn]="t.userCount / t.maxUsers > .8" [class.err]="t.userCount >= t.maxUsers"><i [style.width.%]="Math.min(100, t.userCount * 100 / t.maxUsers)"></i></div>
            <div class="muted small">{{ Math.max(0, t.maxUsers - t.userCount) }} {{ api.tr('Plätze verfügbar', 'seats available') }}</div>
          </div>
        </div>
        <app-members [tenantId]="t.id" (changed)="reload()" />
      } @else { <div class="card pad muted">{{ api.tr('Noch keine Mandanten vorhanden.', 'No tenants yet.') }}</div> }
    </div>
  `,
})
export class AdminUsers {
  api = inject(Api); Math = Math;
  tenants = signal<TenantInfo[]>([]); tid = signal<number | null>(null);
  cur = computed(() => this.tenants().find(t => t.id === this.tid()) ?? null);
  constructor() {
    const q = inject(ActivatedRoute).snapshot.queryParamMap.get('tenant');
    this.api.tenants().then(t => { this.tenants.set(t); this.tid.set(q && t.some(x => x.id === +q) ? +q : (t[0]?.id ?? null)); });
  }
  async reload() { this.tenants.set(await this.api.tenants()); }
}

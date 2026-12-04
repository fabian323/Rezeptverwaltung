import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { Api } from '../api';
import { TenantInfo } from '../types';
import { PoliciesPanel } from './policies';

@Component({
  selector: 'app-admin-rights',
  imports: [FormsModule, PoliciesPanel],
  template: `
    <div class="page stack narrow">
      <div class="row between"><div class="eyebrow">{{ api.tr('Governance & Sicherheit', 'Governance & security') }}</div>
        @if (cur(); as t) { <span class="chip soft"><span class="dot"></span> {{ api.tr('Mandant aktiv', 'Tenant active') }}</span> }</div>
      <div><h1>{{ api.tr('Rechte & Kollaboration', 'Rights & collaboration') }}</h1>
        <div class="muted">{{ api.tr('Admin-Steuerung für Rezept-Bearbeitung, Freigaben & Rollen-Matrix', 'Admin control for recipe editing, sharing & role matrix') }}</div></div>
      <label class="lbl">{{ api.tr('Mandant', 'Tenant') }}
        <select [ngModel]="tid()" (ngModelChange)="tid.set(+$event)">@for (x of tenants(); track x.id) { <option [value]="x.id">{{ x.name }}</option> }</select></label>
      @if (cur(); as t) { <app-policies [value]="t.policies" [tenantId]="t.id" (saved)="reload()" /> }
    </div>
  `,
})
export class AdminRights {
  api = inject(Api);
  tenants = signal<TenantInfo[]>([]); tid = signal<number | null>(null);
  cur = computed(() => this.tenants().find(t => t.id === this.tid()) ?? null);
  constructor() {
    const q = inject(ActivatedRoute).snapshot.queryParamMap.get('tenant');
    this.api.tenants().then(t => { this.tenants.set(t); this.tid.set(q && t.some(x => x.id === +q) ? +q : (t[0]?.id ?? null)); });
  }
  async reload() { const id = this.tid(); this.tenants.set(await this.api.tenants()); this.tid.set(id); }
}

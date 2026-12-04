import { GdIcon } from '../icon';
import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Api } from '../api';
import { Transfer } from '../types';

/** Postfach: erhaltene Rezepte (mit Sicherheitscode annehmen) und eigene Sendungen. */
@Component({
  selector: 'app-inbox',
  imports: [GdIcon],
  template: `
    <div class="page stack narrow3">
      <div class="row"><button class="iconbtn" (click)="router.navigateByUrl('/recipes')">←</button><h1><gd-icon name="inbox"/> {{ api.tr('Postfach', 'Inbox') }}</h1></div>
      @if (msg()) { <div class="alert" [class.ok]="!err()">{{ msg() }}</div> }

      <h2>{{ api.tr('Für dich', 'For you') }}</h2>
      @for (t of inc(); track t.id) {
        <section class="card pad stack-s">
          <div class="row between nowrap"><h3>{{ t.title }}</h3><span class="chip warn">{{ api.tr('Neu', 'New') }}</span></div>
          <div class="muted small">{{ api.tr('Von', 'From') }} <b>{{ t.sender }}</b> ({{ t.senderTenant }}) · {{ t.summary }}</div>
          <div class="muted small">{{ api.tr('Gültig bis', 'Valid until') }} {{ t.expiresAt.slice(0, 10) }}</div>
          <div class="row nowrap"><button class="btn primary grow" (click)="accept(t)">✓ {{ api.tr('Rezept annehmen', 'Accept recipe') }}</button>
            <button class="btn" style="flex:none" (click)="decline(t)">✕ {{ api.tr('Ablehnen', 'Decline') }}</button></div>
        </section>
      } @empty { <div class="card pad muted">{{ api.tr('Keine Rezepte für dich.', 'No recipes for you.') }}</div> }

      <h2>{{ api.tr('Von dir gesendet', 'Sent by you') }}</h2>
      @for (t of out(); track t.id) {
        <section class="card pad row between nowrap">
          <div><b>{{ t.title }}</b><div class="muted small">{{ api.tr('An', 'To') }} {{ t.recipient }} · {{ t.createdAt.slice(0, 10) }}</div></div>
          <div class="row nowrap" style="flex:none">
            <span class="chip" [class.soft]="t.status === 'ACCEPTED'" [class.warn]="t.status === 'PENDING'" [class.err]="t.status === 'LOCKED' || t.status === 'DECLINED'">{{ label(t.status) }}</span>
            @if (t.status === 'PENDING') { <button class="btn sm" (click)="revoke(t)">{{ api.tr('Zurückziehen', 'Withdraw') }}</button> }
          </div>
        </section>
      } @empty { <div class="card pad muted">{{ api.tr('Noch nichts gesendet. Öffne ein Rezept und tippe auf ✉.', 'Nothing sent yet. Open a recipe and tap ✉.') }}</div> }
    </div>
  `,
  styles: `.narrow3 { max-width: 640px; } `,
})
export class Inbox {
  api = inject(Api); router = inject(Router);
  inc = signal<Transfer[]>([]); out = signal<Transfer[]>([]); 
  msg = signal(''); err = signal(false);
  constructor() { this.load(); }
  async load() {
    const [i, o] = await Promise.all([this.api.incoming(), this.api.outgoing()]);
    this.inc.set(i); this.out.set(o); this.api.inboxCount.set(i.length);
  }
  label(s: string) {
    return ({ PENDING: this.api.tr('Offen', 'Pending'), ACCEPTED: this.api.tr('Angenommen', 'Accepted'), DECLINED: this.api.tr('Abgelehnt', 'Declined'),
      REVOKED: this.api.tr('Zurückgezogen/abgelaufen', 'Withdrawn/expired'), LOCKED: this.api.tr('Gesperrt', 'Locked') } as Record<string, string>)[s] ?? s;
  }
  async accept(t: Transfer) {
    try { const r = await this.api.acceptTransfer(t.id); this.router.navigate(['/recipes', r.recipeId]); await this.load(); }
    catch (e) { this.msg.set(this.api.errorText(e)); this.err.set(true); await this.load(); }
  }
  async decline(t: Transfer) { await this.api.declineTransfer(t.id); this.msg.set(''); await this.load(); }
  async revoke(t: Transfer) { await this.api.revokeTransfer(t.id); this.msg.set(''); await this.load(); }
}

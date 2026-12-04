import { GdIcon } from '../icon';
import { Component, OnDestroy, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Api, convertUnit, fmtAmount } from '../api';
import { Recipe } from '../types';

/** Kochmodus: ein Schritt pro Bildschirm, Display bleibt (wenn möglich) an. */
@Component({
  selector: 'app-cook',
  imports: [GdIcon],
  template: `
    @if (r(); as rec) {
      <div class="cook">
        <div class="row between nowrap"><button class="iconbtn" (click)="close()">✕</button><b class="grow" style="text-align:center">{{ rec.title }}</b><span style="width:40px"></span></div>
        <div class="progress"><i [style.width.%]="(i() + 1) * 100 / (rec.steps.length + 1)"></i></div>
        @if (i() < rec.steps.length) {
          <div class="eyebrow">{{ api.t('step') }} {{ i() + 1 }} / {{ rec.steps.length }}</div>
          <div class="txt serif">{{ rec.steps[i()] }}</div>
        } @else {
          <div class="txt serif" style="text-align:center"><gd-icon name="sparkle"/><br>{{ api.tr('Guten Appetit!', 'Enjoy your meal!') }}</div>
        }
        <details class="card pad"><summary><b>{{ api.t('ingredients') }}</b></summary>
          <div class="stack-s" style="margin-top:8px">@for (g of ing(); track $index) { <div class="row between"><span>{{ g.name }}</span><b>{{ g.amount }} {{ g.unit }}</b></div> }</div></details>
        <div class="row nowrap">
          <button class="btn grow big" [disabled]="i() === 0" (click)="i.set(i() - 1)">← {{ api.t('back') }}</button>
          @if (i() < rec.steps.length) { <button class="btn primary grow big" (click)="i.set(i() + 1)">{{ i() === rec.steps.length - 1 ? api.tr('Fertig', 'Done') : api.tr('Weiter', 'Next') }} →</button> }
          @else { <button class="btn primary grow big" (click)="close()">{{ api.tr('Beenden', 'Finish') }}</button> }
        </div>
      </div>
    }
  `,
  styles: `
    .cook { min-height: 100vh; padding: 16px; display: grid; gap: 16px; align-content: start; max-width: 760px; margin: 0 auto; padding-bottom: 80px; }
    .txt { font-size: 1.7rem; line-height: 1.4; min-height: 40vh; white-space: pre-line; } .big { min-height: 60px; font-size: 1.05rem; }
  `,
})
export class Cook implements OnDestroy {
  api = inject(Api); private route = inject(ActivatedRoute); private router = inject(Router);
  r = signal<Recipe | null>(null); i = signal(0); private lock: any;
  constructor() {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.api.recipe(id).then(r => this.r.set(r));
    this.keepAwake();
    document.addEventListener('visibilitychange', this.onVis);
  }
  private keepAwake() { (navigator as any).wakeLock?.request('screen').then((l: any) => this.lock = l).catch(() => {}); }
  private onVis = () => { if (!document.hidden) this.keepAwake(); };
  ngOnDestroy() { document.removeEventListener('visibilitychange', this.onVis); this.lock?.release?.(); }
  ing() {
    const rec = this.r(); if (!rec) return [];
    return rec.ingredients.map(i => { const c = convertUnit(i.amount, i.unit, this.api.units()); return { name: i.name, unit: c.unit, amount: fmtAmount(c.amount) }; });
  }
  close() { this.lock?.release?.(); this.router.navigate(['/recipes', this.r()?.id]); }
}

import { Component, OnDestroy, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api, convertUnit, fmtAmount } from '../api';
import { ShopScope, ShoppingItem } from '../types';

const GROUPS: { key: string; icon: string; de: string; en: string; words: string[] }[] = [
  { key: 'dairy', icon: '🧈', de: 'Frischetheke & Milchprodukte', en: 'Dairy & chilled', words: ['milch', 'butter', 'käse', 'parmesan', 'parmigiano', 'sahne', 'rahm', 'joghurt', 'mascarpone', 'ei', 'eier', 'quark', 'mozzarella', 'schinken', 'speck', 'wurst', 'fleisch', 'hack', 'fisch', 'lachs', 'milk', 'cheese', 'cream', 'egg', 'yogurt', 'meat'] },
  { key: 'veg', icon: '🥬', de: 'Obst, Gemüse & Kräuter', en: 'Fruit, veg & herbs', words: ['zwiebel', 'knoblauch', 'tomate', 'paprika', 'salat', 'karotte', 'möhre', 'kartoffel', 'pilz', 'steinpilz', 'champignon', 'zitrone', 'apfel', 'kräuter', 'petersilie', 'basilikum', 'salbei', 'thymian', 'rosmarin', 'schalotte', 'lauch', 'spargel', 'gurke', 'zucchini', 'trüffel', 'spinat', 'onion', 'garlic', 'tomato', 'lemon', 'herb', 'mushroom'] },
  { key: 'dry', icon: '🌾', de: 'Trockenwaren & Vorrat', en: 'Pantry', words: ['mehl', 'nudel', 'pasta', 'tagliatelle', 'spaghetti', 'reis', 'zucker', 'salz', 'pfeffer', 'öl', 'essig', 'brühe', 'fond', 'hefe', 'backpulver', 'gewürz', 'haferflocken', 'linsen', 'bohnen', 'flour', 'rice', 'sugar', 'salt', 'oil', 'stock'] },
];
import { GdIcon } from '../icon';

@Component({
  selector: 'app-shopping',
  imports: [GdIcon, RouterLink, FormsModule],
  template: `
    <div class="page stack narrow3">
      <div class="row between nowrap no-print"><h1>{{ api.t('shopping') }}</h1>
        @if (items().length) { <div class="row" style="gap:0"><button class="iconbtn" (click)="print()" title="PDF / {{ api.t('print') }}"><gd-icon name="printer"/></button>
          <button class="iconbtn" (click)="share()" [title]="api.tr('Liste teilen', 'Share list')"><gd-icon name="share"/></button>
          <div class="menu-wrap"><button class="iconbtn" (click)="menu.set(!menu())">⋮</button>
            @if (menu()) { <div class="menu" (click)="menu.set(false)"><button (click)="checkAll()">✓ {{ api.tr('Alle anhaken', 'Check all') }}</button><button class="danger" (click)="clear()"><gd-icon name="trash"/> {{ api.tr('Liste leeren', 'Clear list') }}</button></div> }</div></div> }
      </div>
      @if (api.user()?.tenantId) {
        <div class="chips no-print">
          <button class="fchip" [class.on]="scope() === 'personal'" (click)="setScope('personal')"><gd-icon name="user"/> {{ api.tr('Meine Liste', 'My list') }}</button>
          <button class="fchip" [class.on]="scope() === 'shared'" (click)="setScope('shared')"><gd-icon name="users"/> {{ api.tr('Gemeinsam', 'Shared') }}</button>
        </div>
        @if (scope() === 'shared') { <div class="muted small no-print">{{ api.tr('Diese Liste sehen und bearbeiten alle Mitglieder deines Mandanten.', 'Everyone in your tenant sees and edits this list.') }}</div> }
      }
      @if (err()) { <div class="alert no-print">{{ err() }}</div> }
      <form class="row nowrap no-print" (ngSubmit)="add()">
        <input class="grow" name="nm" type="text" [(ngModel)]="newName" [placeholder]="api.tr('Artikel hinzufügen …', 'Add item …')">
        <button class="btn primary" type="submit" [disabled]="!newName.trim()">＋</button>
      </form>
      @if (!items().length) {
        <div class="card pad stack"><div class="muted">{{ api.t('emptyShopping') }}</div>
          <a class="btn primary" style="width:fit-content" routerLink="/recipes">{{ api.t('recipes') }}</a></div>
      } @else {
        <section class="card inset pad stack-s">
          <div class="row between"><span><gd-icon name="sparkle"/> <b>{{ api.tr('Aggregiert aus', 'Aggregated from') }} {{ sources().length }} {{ api.tr('Rezepten', 'recipes') }}</b></span>
            <a routerLink="/recipes" class="small">{{ api.tr('Rezepte anpassen', 'Adjust recipes') }}</a></div>
          <div class="row" style="gap:6px">@for (s of sources(); track s) { <span class="chip"><gd-icon name="utensils"/> {{ s }}</span> }</div>
        </section>
        <section class="card pad stack-s">
          <div class="row between"><h3>{{ api.tr('Fortschritt', 'Progress') }} <span class="chip soft" style="font-family:Manrope">{{ done() }} {{ api.tr('von', 'of') }} {{ items().length }} {{ api.tr('Artikeln erledigt', 'items done') }}</span></h3><b>{{ pct() }}%</b></div>
          <div class="progress"><i [style.width.%]="pct()"></i></div>
          <div class="row between small muted no-print"><span>{{ api.t('syncHint') }}</span><a href="javascript:void(0)" (click)="checkAll()"><b>{{ api.tr('Alle anhaken', 'Check all') }}</b></a></div>
        </section>

        @for (g of grouped(); track g.key) {
          <section class="card">
            <div class="ghead">{{ g.icon }} <b class="grow">{{ api.tr(g.de, g.en) }}</b><span class="chip">{{ g.items.length }} {{ api.tr('Artikel', 'items') }}</span></div>
            @for (i of g.items; track i.id) {
              <div class="item" [class.done]="i.checked" (click)="toggle(i)">
                <span class="cb" [class.on]="i.checked">{{ i.checked ? '✓' : '' }}</span>
                <div class="grow"><div class="nm">{{ i.name }}</div>
                  @if (i.note || i.sources) { <div class="muted small">{{ i.note ?? i.sources }}</div> }</div>
                @if (disp(i)) { <span class="badge">{{ disp(i) }}</span> }
              </div>
            }
          </section>
        }
        @if (!openCount()) { <div class="alert ok">✓ {{ api.t('allDone') }}</div> }
        <div class="note small" style="background:var(--primary);color:var(--on-primary)">👨‍👩‍👧 <div><b class="serif" style="font-size:1rem">{{ api.tr('Tipp fürs gemeinsame Kochen', 'Tip for cooking together') }}</b><br>{{ api.tr('Teilt die Liste mit der Familie – abgehakte Artikel werden auf allen Geräten synchron gehalten.', 'Share the list with your family – checked items stay in sync on all devices.') }}</div></div>
        <div class="row nowrap no-print">
          <button class="btn" (click)="share()"><gd-icon name="share"/> {{ api.tr('Liste teilen', 'Share list') }}</button>
          <button class="btn primary grow" (click)="print()"><gd-icon name="printer"/> {{ api.tr('PDF für Einkauf drucken', 'Print shopping PDF') }}</button>
        </div>
      }
    </div>
  `,
  styles: `
    .narrow3 { max-width: 760px; }
    .ghead { display: flex; gap: 10px; align-items: center; padding: 12px 16px; background: var(--inset); border-radius: 14px 14px 0 0; }
    .item { display: flex; gap: 12px; align-items: center; padding: 12px 16px; border-top: 1px solid var(--border); cursor: pointer; }
    .item:first-of-type { border-top: 0; } .item.done { background: color-mix(in srgb, var(--soft) 40%, transparent); } .item.done .nm { opacity: .5; text-decoration: line-through; }
    .cb { width: 24px; height: 24px; border-radius: 6px; background: var(--inset2); display: grid; place-items: center; color: var(--on-primary); font-weight: 800; flex: none; } .cb.on { background: var(--primary); }
    .nm { font-weight: 600; } .badge { background: var(--inset2); white-space: nowrap; }
  `,
})
export class Shopping implements OnDestroy {
  api = inject(Api);
  items = signal<ShoppingItem[]>([]); menu = signal(false);
  done = computed(() => this.items().filter(i => i.checked).length);
  pct = computed(() => this.items().length ? Math.round(this.done() * 100 / this.items().length) : 0);
  sources = computed(() => [...new Set(this.items().flatMap(i => (i.sources ?? '').split(/[|,]/).map(s => s.trim()).filter(Boolean)))]);
  grouped = computed(() => {
    const res = new Map<string, { key: string; icon: string; de: string; en: string; items: ShoppingItem[] }>();
    const other = { key: 'other', icon: '🛍', de: 'Sonstiges', en: 'Other', words: [] as string[] };
    for (const i of this.items()) {
      const n = i.name.toLowerCase();
      const g = GROUPS.find(g => g.words.some(w => n.includes(w))) ?? other;
      if (!res.has(g.key)) res.set(g.key, { key: g.key, icon: g.icon, de: g.de, en: g.en, items: [] });
      res.get(g.key)!.items.push(i);
    }
    const order = ['dairy', 'veg', 'dry', 'other'];
    return [...res.values()].sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
  });

  scope = signal<ShopScope>('personal'); newName = ''; private timer: any;
  constructor() {
    this.load();
    this.timer = setInterval(() => { if (this.scope() === 'shared' && !document.hidden) this.load(); }, 15000);
  }
  ngOnDestroy() { clearInterval(this.timer); }
  async load() {
    await this.api.flushQueue();
    try { this.items.set(this.api.overlayQueue(await this.api.shoppingList(this.scope()))); this.err.set(''); } catch (e) { this.err.set(this.api.errorText(e)); }
    this.api.refreshBadges();
  }
  err = signal('');
  setScope(s: ShopScope) { this.scope.set(s); this.items.set([]); this.load(); }
  openCount() { return this.items().length - this.done(); }
  disp(i: ShoppingItem) { const c = convertUnit(i.amount, i.unit, this.api.units()); return `${fmtAmount(c.amount)} `.trim(); }
  async add() {
    const raw = this.newName.trim(); if (!raw) return;
    // „2 Eier“ oder „500 g Mehl“: führende Menge/Einheit erkennen
    const m = raw.match(/^(\d+(?:[.,]\d+)?)\s*(g|kg|ml|l|dl|el|tl|stk|stück)?\s+(.+)$/i);
    const amount = m ? parseFloat(m[1].replace(',', '.')) : null, unit = m?.[2] ?? '', name = m ? m[3] : raw;
    this.newName = '';
    try { await this.api.addShopping(name, amount, unit, this.scope()); await this.load(); }
    catch (e) { this.err.set(this.api.errorText(e)); this.newName = raw; }
  }
  async toggle(i: ShoppingItem) {
    const checked = !i.checked;
    this.items.update(l => l.map(x => x.id === i.id ? { ...x, checked } : x));
    try { await this.api.checkShopping(i.id, checked); } catch { this.items.update(l => l.map(x => x.id === i.id ? { ...x, checked: !checked } : x)); }
  }
  async checkAll() {
    const open = this.items().filter(i => !i.checked);
    this.items.update(l => l.map(x => ({ ...x, checked: true })));
    await Promise.all(open.map(i => this.api.checkShopping(i.id, true).catch(() => {})));
  }
  async clear() { await this.api.clearShopping(this.scope()); this.items.set([]); }
  print() { window.print(); }
  async share() {
    const text = this.api.t('shopping') + ':\n' + this.items().filter(i => !i.checked).map(i => `- ${this.disp(i)} ${i.name}`.replace(/\s+/g, ' ')).join('\n');
    try { if (navigator.share) await navigator.share({ title: this.api.t('shopping'), text }); else await navigator.clipboard.writeText(text); } catch { /* abgebrochen */ }
  }
}

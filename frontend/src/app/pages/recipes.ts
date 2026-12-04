import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Api } from '../api';
import { Category, Recipe } from '../types';
import { GdIcon } from '../icon';

@Component({
  selector: 'app-recipes',
  imports: [GdIcon, FormsModule],
  template: `
    <div class="page stack">
      @if (api.inboxCount() > 0) {
        <button class="card pad row between nowrap" style="cursor:pointer;text-align:left" (click)="router.navigateByUrl('/inbox')">
          <span><gd-icon name="inbox"/> <b>{{ api.inboxCount() }}</b> {{ api.tr('Rezept(e) für dich im Postfach', 'recipe(s) waiting in your inbox') }}</span><b>›</b></button>
      }
      <div class="searchbox">
        <span class="ico"><gd-icon name="search"/></span>
        <input type="search" [(ngModel)]="q" (ngModelChange)="load()" [placeholder]="api.t('search')">
        @if (q) { <button class="iconbtn x" (click)="q = ''; load(true)">✕</button> }
      </div>
      <div class="chips" style="align-items:center">
        <span class="muted small" style="flex:none"><gd-icon name="clock"/> {{ api.tr('Dauer:', 'Time:') }}</span>
        <button class="fchip" [class.on]="maxMinutes === null" (click)="setMax(null)">{{ api.t('anyDuration') }}</button>
        <button class="fchip" [class.on]="maxMinutes === 30" (click)="setMax(30)">≤ 30 {{ api.t('minutes') }}</button>
        <button class="fchip" [class.on]="maxMinutes === 45" (click)="setMax(45)">≤ 45 {{ api.t('minutes') }}</button>
        <button class="fchip" [class.on]="maxMinutes === 60" (click)="setMax(60)">≤ 60 {{ api.t('minutes') }}</button>
      </div>
      <div class="chips">
        <button class="fchip" [class.on]="categoryId === null" (click)="setCat(null)">{{ api.t('allCategories') }}</button>
        @for (c of categories(); track c.id) { <button class="fchip" [class.on]="categoryId === c.id" (click)="setCat(c.id)">{{ c.name }}</button> }
      </div>
      @if (allTags().length) {
        <div class="chips" style="align-items:center">
          <button class="fchip" [class.on]="minRating === 4" (click)="setMin(minRating === 4 ? null : 4)">★ 4+</button>
          @for (t of allTags(); track t) { <button class="fchip" [class.on]="tag === t" (click)="setTag(tag === t ? null : t)">#{{ t }}</button> }
        </div>
      }

      @if (selectMode()) {
        <div class="card primary pad stack-s">
          <div class="row between"><b>☑ {{ api.tr('Mehrfachauswahl aktiv', 'Multi-select active') }}</b>
            <button class="btn sm" style="background:rgba(255,255,255,.16);color:inherit" (click)="toggleSelect()">{{ api.tr('Abwählen', 'Deselect') }}</button></div>
          <div class="row">
            <button class="btn sm" style="background:#fff;color:var(--primary)" [disabled]="!sel().length" (click)="toShopping()"><gd-icon name="cart"/> {{ api.tr('Einkaufsliste erstellen', 'Create shopping list') }} ({{ sel().length }})</button>
            <button class="btn sm" style="background:rgba(255,255,255,.16);color:inherit" [disabled]="!sel().length" (click)="pdfDialog.set(true)"><gd-icon name="file"/> PDF</button>
            @if (api.user()?.allowImportExport || api.user()?.role !== 'USER') {
              <button class="btn sm" style="background:rgba(255,255,255,.16);color:inherit" [disabled]="!sel().length" (click)="json()"><gd-icon name="download"/> JSON</button>
            }
            <button class="btn sm danger" [disabled]="!sel().length" (click)="confirmBulk.set(true)"><gd-icon name="trash"/> {{ api.t('delete') }}</button>
          </div>
        </div>
      }
      @if (msg()) { <div class="alert" [class.ok]="!isErr()">{{ msg() }}</div> }

      <div class="row between">
        <h2>{{ api.tr('Kuratierte Gerichte', 'Curated dishes') }} <span class="muted small" style="font-family:Manrope">({{ list().length }} {{ api.t('results') }})</span></h2>
        <div class="row" style="gap:6px">
          <button class="btn sm" (click)="router.navigateByUrl('/inbox')"><gd-icon name="inbox"/> {{ api.tr('Postfach', 'Inbox') }}</button>
          <button class="btn sm" [class.primary]="selectMode()" (click)="toggleSelect()">☑ {{ api.t('multiSelect') }}</button>
          <div class="tabs" style="padding:2px"><button style="min-height:30px;padding:0 10px" [class.on]="view() === 'tiles'" (click)="setView('tiles')">▦</button>
            <button style="min-height:30px;padding:0 10px" [class.on]="view() === 'list'" (click)="setView('list')">☰</button></div>
        </div>
      </div>

      @if (!list().length) { <div class="card pad muted">{{ api.t('noRecipes') }}</div> }

      @if (view() === 'tiles') {
        <div class="grid">
          @for (r of list(); track r.id) {
            <article class="card recipe-card" [class.selected]="isSel(r.id!)" (click)="open(r)">
              <div class="hero" [style.background-image]="r.images.length ? 'url(' + r.images[0] + ')' : null">
                @if (!r.images.length) { <span><gd-icon name="utensils"/></span> }
                @if (selectMode()) { <div class="pick">{{ isSel(r.id!) ? '✓' : '＋' }}</div> }
                <div class="tag"><span class="chip"><gd-icon name="clock"/> {{ r.prepMinutes }} {{ api.t('minutes') }}</span><span class="chip"><gd-icon name="users"/> {{ r.servings }} {{ api.t('portions') }}</span>@if (r.avgRating) { <span class="chip">★ {{ r.avgRating }}</span> }</div>
              </div>
              <div class="body">
                <h3>{{ r.title }}</h3>
                @if (r.description) { <div class="muted" style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">{{ r.description }}</div> }
                <div class="row between small">
                  <span class="row" style="gap:6px">@for (n of r.categoryNames; track n) { <span class="chip soft">{{ n }}</span> }@for (g of r.tags; track g) { <span class="chip">#{{ g }}</span> }</span>
                  <b style="color:var(--primary)">{{ api.tr('Rezept öffnen', 'Open recipe') }} ›</b>
                </div>
              </div>
            </article>
          }
        </div>
      } @else {
        <div class="card">
          @for (r of list(); track r.id) {
            <div class="lrow" [class.selected]="isSel(r.id!)" (click)="open(r)">
              @if (selectMode()) { <input type="checkbox" [checked]="isSel(r.id!)" (click)="$event.preventDefault()"> }
              <div class="thumb" [style.background-image]="r.images.length ? 'url(' + r.images[0] + ')' : null">@if (!r.images.length) { <gd-icon name="utensils"/> }</div>
              <div class="grow"><b class="serif" style="font-size:1.1rem">{{ r.title }}</b>
                <div class="muted">{{ r.categoryNames?.join(', ') }}</div></div>
              <span class="chip"><gd-icon name="clock"/> {{ r.prepMinutes }} {{ api.t('minutes') }}</span>
              <span class="chip"><gd-icon name="users"/> {{ r.servings }}</span>
              @if (r.avgRating) { <span class="chip">★ {{ r.avgRating }}</span> }
            </div>
          }
        </div>
      }

      @if (api.user()?.canCreate) {
        <button class="btn primary fab" (click)="router.navigateByUrl('/recipes/new')">＋ {{ api.tr('Rezept hinzufügen / scannen', 'Add / scan recipe') }}</button>
      }
    </div>

    @if (confirmBulk()) {
      <div class="modal-bg" (click)="confirmBulk.set(false)"><div class="modal" (click)="$event.stopPropagation()">
        <h3>{{ api.t('confirmDelete') }}</h3>
        <div class="muted">{{ sel().length }} {{ api.t('recipes') }} – {{ api.t('confirmDeleteText') }}</div>
        <div class="row" style="justify-content:flex-end"><button class="btn" (click)="confirmBulk.set(false)">{{ api.t('cancel') }}</button>
          <button class="btn danger" (click)="bulkDelete()">{{ api.t('delete') }}</button></div>
      </div></div>
    }
    @if (shopDialog()) {
      <div class="modal-bg" (click)="shopDialog.set(false)"><div class="modal" (click)="$event.stopPropagation()">
        <h3>{{ api.tr('Zu welcher Liste?', 'Which list?') }}</h3>
        <button class="btn block" (click)="toShopping2('personal')"><gd-icon name="user"/> {{ api.tr('Meine Liste (ersetzt die bisherige)', 'My list (replaces the current one)') }}</button>
        <button class="btn primary block" (click)="toShopping2('shared')"><gd-icon name="users"/> {{ api.tr('Gemeinsame Liste (wird ergänzt)', 'Shared list (adds to it)') }}</button>
      </div></div>
    }
    @if (pdfDialog()) {
      <div class="modal-bg" (click)="pdfDialog.set(false)"><div class="modal" (click)="$event.stopPropagation()">
        <h3>{{ api.t('exportSettings') }}</h3>
        <label class="row"><input type="checkbox" [(ngModel)]="withShopping"> {{ api.t('includeShopping') }}</label>
        <div class="row" style="justify-content:flex-end"><button class="btn" (click)="pdfDialog.set(false)">{{ api.t('cancel') }}</button>
          <button class="btn primary" (click)="pdf()">{{ api.t('createPdf') }}</button></div>
      </div></div>
    }
  `,
  styles: `
    .lrow { display: flex; gap: 12px; align-items: center; padding: 10px 16px; border-top: 1px solid var(--border); cursor: pointer; flex-wrap: wrap; }
    .lrow:first-child { border-top: 0; } .lrow.selected { background: var(--inset); }
    .thumb { width: 56px; height: 56px; border-radius: 10px; background: var(--inset) center/cover; display: grid; place-items: center; flex: none; }
  `,
})
export class Recipes {
  api = inject(Api); router = inject(Router);
  q = ''; categoryId: number | null = null; maxMinutes: number | null = null; tag: string | null = null; minRating: number | null = null;
  allTags = signal<string[]>([]); shopDialog = signal(false);
  list = signal<Recipe[]>([]); categories = signal<Category[]>([]);
  view = signal<'tiles' | 'list'>((localStorage.getItem('gd.view') as 'tiles' | 'list') || 'tiles');
  selectMode = signal(false); sel = this.api.selected; confirmBulk = signal(false); pdfDialog = signal(false); withShopping = true;
  msg = signal(''); isErr = signal(false);
  private timer: any;

  constructor() { this.api.categories().then(c => this.categories.set(c)); this.api.tags().then(t => this.allTags.set(t)).catch(() => {}); this.load(true); }
  setTag(t: string | null) { this.tag = t; this.load(true); }
  setMin(m: number | null) { this.minRating = m; this.load(true); }

  setView(v: 'tiles' | 'list') { this.view.set(v); localStorage.setItem('gd.view', v); }
  setMax(m: number | null) { this.maxMinutes = m; this.load(true); }
  setCat(c: number | null) { this.categoryId = c; this.load(true); }
  load(now = false) {
    clearTimeout(this.timer);
    this.timer = setTimeout(async () => {
      try { this.list.set(await this.api.recipes(this.q.trim(), this.categoryId, this.maxMinutes, this.tag, this.minRating)); } catch (e) { this.err(e); }
    }, now ? 0 : 150);
  }
  private err(e: any) { this.msg.set(this.api.errorText(e)); this.isErr.set(true); }

  toggleSelect() { this.selectMode.update(v => !v); if (!this.selectMode()) this.sel.set([]); }
  isSel(id: number) { return this.sel().includes(id); }
  open(r: Recipe) {
    if (!this.selectMode()) { this.router.navigate(['/recipes', r.id]); return; }
    this.sel.update(s => s.includes(r.id!) ? s.filter(x => x !== r.id) : [...s, r.id!]);
  }
  toShopping() { if (this.api.user()?.tenantId) this.shopDialog.set(true); else this.toShopping2('personal'); }
  async toShopping2(scope: 'personal' | 'shared') {
    this.shopDialog.set(false);
    try { await this.api.generateShopping(this.sel(), scope); this.sel.set([]); this.router.navigateByUrl('/shopping'); } catch (e) { this.err(e); }
  }
  async pdf() {
    this.pdfDialog.set(false);
    try { this.api.download(await this.api.pdf(this.sel(), this.withShopping), 'rezepte.pdf'); } catch (e) { this.err(e); }
  }
  async json() {
    try {
      const data = await this.api.exportJson(this.sel());
      this.api.download(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), 'rezepte.json');
    } catch (e) { this.err(e); }
  }
  async bulkDelete() {
    this.confirmBulk.set(false);
    try {
      const r: any = await this.api.bulkDelete(this.sel());
      this.sel.set([]); this.load(true);
      if (r.deleted < r.requested) { this.msg.set(this.api.t('notYours')); this.isErr.set(true); } else this.msg.set('');
    } catch (e) { this.err(e); }
  }
}

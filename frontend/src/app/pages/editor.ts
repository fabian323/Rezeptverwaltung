import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Api, imageToDataUrl } from '../api';
import { Category, Recipe } from '../types';

const UNITS = ['g', 'kg', 'ml', 'l', 'EL', 'TL', 'Stk', 'Prise', 'Bund', 'Pkg'];
import { GdIcon } from '../icon';

@Component({
  selector: 'app-editor',
  imports: [GdIcon, FormsModule],
  template: `
    <form class="page stack narrow3" (ngSubmit)="save()" novalidate>
      <div class="row between">
        <div class="row"><button type="button" class="iconbtn" (click)="back()">←</button><h2>{{ r.id ? api.t('edit') : api.t('newRecipe') }}</h2></div>
        <span class="chip">{{ r.id ? '#' + r.id : api.tr('● ENTWURF', '● DRAFT') }}</span>
      </div>

      @if (!r.id) {
        <div class="tabs">
          <button type="button" [class.on]="mode() === 'manual'" (click)="mode.set('manual')">✍ {{ api.tr('Manuell eingeben', 'Enter manually') }}</button>
          @if (ocrAllowed()) { <button type="button" [class.on]="mode() === 'ocr'" (click)="mode.set('ocr')"><gd-icon name="camera"/> {{ api.tr('OCR & KI-Scan', 'OCR & AI scan') }}</button> }
          @if (urlAllowed()) { <button type="button" [class.on]="mode() === 'url'" (click)="mode.set('url')"><gd-icon name="link"/> {{ api.tr('Von Webseite', 'From website') }}</button> }
        </div>
        @if (mode() === 'url') {
          <section class="card pad stack">
            <h3><gd-icon name="link"/> {{ api.tr('Rezept von einer Webseite übernehmen', 'Import a recipe from a website') }}</h3>
            <div class="muted">{{ api.tr('Füge die Adresse einer Rezeptseite ein (z. B. von Chefkoch oder einem Foodblog). Titel, Zutaten, Schritte und Bild werden als Entwurf übernommen, den du vor dem Speichern prüfen kannst.', 'Paste the address of a recipe page. Title, ingredients, steps and image are taken over as a draft you can review before saving.') }}</div>
            <input type="url" name="importUrl" [(ngModel)]="urlText" placeholder="https://…" autocomplete="off" autocapitalize="none">
            <button type="button" class="btn primary" [disabled]="scanning() || !urlText.trim()" (click)="urlImport()">{{ scanning() ? api.tr('Lade Rezept …', 'Loading recipe …') : api.tr('Rezept laden', 'Load recipe') }}</button>
          </section>
        }
        @if (mode() === 'ocr') {
          <section class="card pad stack">
            <h3><gd-icon name="camera"/> {{ api.t('scanTitle') }}</h3>
            @if (scanImg()) { <img [src]="scanImg()" alt="" class="scan"> }
            <div class="muted">{{ api.t('scanHint') }}</div>
            <label class="btn primary" [style.opacity]="scanning() ? .5 : 1">
              {{ scanning() ? api.t('scanning') : (scanImg() ? api.tr('Anderen Scan laden', 'Load another scan') : api.t('scanButton')) }}
              <input type="file" accept="image/*" capture="environment" hidden [disabled]="scanning()" (change)="scan($event)"></label>
            <label class="btn"><gd-icon name="file"/> {{ api.tr('PDF-Rezept importieren', 'Import recipe PDF') }}<input type="file" accept="application/pdf,.pdf" hidden [disabled]="scanning()" (change)="pdfImport($event)"></label>
          </section>
        }
      }
      @if (draft()) { <div class="note small">💡 <span>{{ api.t('scanDraft') }}</span></div> }
      @if (error()) { <div class="alert">{{ error() }}</div> }
      @if (submitted && invalid()) { <div class="alert">{{ api.t('requiredHint') }}</div> }

      <div class="row between"><h2>{{ api.tr('Grunddaten', 'Basics') }}</h2><span class="eyebrow">{{ api.tr('Abschnitt 1/3', 'Section 1/3') }}</span></div>
      <section class="card pad stack">
        <label class="lbl">{{ api.tr('Rezept-Titel', 'Recipe title') }} *
          <input type="text" name="title" [(ngModel)]="r.title" [class.invalid]="submitted && !r.title.trim()">
          @if (submitted && !r.title.trim()) { <span class="field-error">{{ api.t('required') }}</span> }</label>
        <label class="lbl">{{ api.t('description') }}<textarea name="desc" [(ngModel)]="r.description"></textarea></label>
        <div class="stack-s"><span class="lbl" style="display:block">{{ api.t('categoriesPlural') }}</span>
          <div class="chips" style="flex-wrap:wrap">
            @for (c of categories(); track c.id) { <button type="button" class="fchip" [class.on]="r.categoryIds.includes(c.id)" (click)="toggleCat(c.id)">{{ c.name }}</button> }
          </div></div>
        <div class="stack-s"><span class="lbl" style="display:block">{{ api.tr('Schlagwörter', 'Tags') }}</span>
          <div class="chips" style="flex-wrap:wrap">
            @for (g of r.tags; track g) { <span class="chip soft">#{{ g }} <button type="button" class="iconbtn" style="min-height:0;width:20px;height:20px" (click)="removeTag(g)">✕</button></span> }
          </div>
          <input type="text" name="tagInput" [(ngModel)]="tagText" (keydown.enter)="$event.preventDefault(); addTag()" (blur)="addTag()"
            [placeholder]="api.tr('z. B. vegetarisch, schnell – mit Enter bestätigen', 'e.g. vegetarian, quick – confirm with Enter')" list="taglist" maxlength="40">
          <datalist id="taglist">@for (g of knownTags(); track g) { <option [value]="g"></option> }</datalist></div>
        <div class="cols2">
          <label class="lbl">{{ api.t('servings') }} *
            <span class="stepper"><button type="button" (click)="r.servings = max1(r.servings - 1)">−</button>
              <input type="number" min="1" name="serv" [(ngModel)]="r.servings" [class.invalid]="submitted && !(r.servings >= 1)"><button type="button" (click)="r.servings = r.servings + 1">＋</button></span></label>
          <label class="lbl">{{ api.t('prepTime') }} *
            <input type="number" min="1" name="min" [(ngModel)]="r.prepMinutes" [class.invalid]="submitted && !(r.prepMinutes >= 1)"></label>
        </div>
      </section>

      <section class="card pad stack">
        <div class="row between"><h3>{{ api.t('photo') }}</h3><span class="muted small">{{ r.images.length }} / {{ maxImages }}</span></div>
        <div class="row">
          @for (im of r.images; track im) {
            <div style="position:relative"><img [src]="im" alt="" style="width:120px;height:90px;object-fit:cover;border-radius:10px" [style.outline]="$index === 0 ? '3px solid var(--primary)' : null">
              <button type="button" class="btn danger sm" style="position:absolute;top:4px;right:4px;min-height:24px;padding:0 6px" (click)="r.images.splice($index, 1)">✕</button>
              @if ($index === 0) { <span class="chip" style="position:absolute;left:4px;bottom:4px;font-size:.7rem">★ {{ api.tr('Hauptbild', 'Main') }}</span> }
              @else { <button type="button" class="btn sm" style="position:absolute;left:4px;bottom:4px;min-height:24px;padding:0 6px;font-size:.7rem" (click)="makeMain($index)">★ {{ api.tr('Hauptbild', 'Main') }}</button> }</div>
          }
          @if (r.images.length < maxImages) { <label class="btn">＋ {{ api.t('addPhoto') }}<input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden (change)="photo($event)"></label> }
        </div>
      </section>

      <div class="row between"><h2>{{ api.t('ingredients') }} <span class="chip soft" style="font-family:Manrope">{{ r.ingredients.length }}</span></h2>
        <button type="button" class="btn ghost sm" (click)="r.ingredients.push({ name: '', amount: null, unit: '' })">⊕ {{ api.t('addIngredient') }}</button></div>
      <div class="stack-s">
        @for (i of r.ingredients; track $index) {
          <div class="card inset ing row nowrap">
            <input style="width:80px" type="number" step="any" min="0" [name]="'a' + $index" [(ngModel)]="i.amount" [placeholder]="api.t('amount')">
            <input style="width:84px" type="text" list="units" [name]="'u' + $index" [(ngModel)]="i.unit" [placeholder]="api.t('unit')">
            <input class="grow" type="text" [name]="'n' + $index" [(ngModel)]="i.name" [placeholder]="api.t('ingredient')" [class.invalid]="submitted && !i.name.trim()">
            <button type="button" class="iconbtn" (click)="r.ingredients.splice($index, 1)"><gd-icon name="trash"/></button>
          </div>
        }
        @if (submitted && !validIngredients()) { <span class="field-error">{{ api.t('required') }}</span> }
      </div>
      <datalist id="units">@for (u of units; track u) { <option [value]="u"></option> }</datalist>

      <div class="row between"><h2>{{ api.tr('Zubereitungsschritte', 'Preparation steps') }}</h2><span class="eyebrow">{{ r.steps.length }} {{ api.tr('Schritte', 'steps') }}</span></div>
      @for (s of r.steps; track $index) {
        <section class="card pad row nowrap" style="align-items:flex-start">
          <span class="step-n" style="margin-top:8px">{{ $index + 1 }}</span>
          <textarea class="grow" style="min-height:70px" [name]="'s' + $index" [ngModel]="r.steps[$index]" (ngModelChange)="r.steps[$index] = $event" [class.invalid]="submitted && !s.trim()"></textarea>
          <button type="button" class="iconbtn" (click)="r.steps.splice($index, 1)"><gd-icon name="trash"/></button>
        </section>
      }
      @if (submitted && !validSteps()) { <span class="field-error">{{ api.t('required') }}</span> }
      <button type="button" class="btn block" (click)="r.steps.push('')">⊕ {{ api.tr('Neuen Arbeitsschritt anfügen', 'Add new step') }}</button>

      <div class="toggle-row"><div><div class="t">{{ api.tr('Anderen Mitgliedern das Bearbeiten erlauben', 'Allow other members to edit') }}</div>
        <div class="d">{{ api.tr('Wirkt, wenn der Mandant kollaboratives Bearbeiten erlaubt.', 'Applies if the tenant allows collaborative editing.') }}</div></div>
        <button type="button" class="toggle" [class.on]="r.teamEditable" (click)="r.teamEditable = !r.teamEditable"></button></div>

      <div class="savebar no-print">
        <button class="btn primary block" type="submit" [disabled]="busy() || api.offline()" [title]="api.offline() ? api.tr('Nur mit Verbindung möglich', 'Requires a connection') : ''"><gd-icon name="book"/> {{ r.id ? api.t('save') : api.tr('Rezept im Kochbuch speichern', 'Save recipe to cookbook') }}</button>
        <button type="button" class="btn ghost" (click)="back()">{{ r.id ? api.t('cancel') : api.tr('Entwurf verwerfen', 'Discard draft') }}</button>
      </div>
    </form>
  `,
  styles: `
    .narrow3 { max-width: 760px; } .scan { width: 100%; max-height: 260px; object-fit: contain; border-radius: 12px; background: var(--inset); }
    .savebar { position: sticky; bottom: 70px; display: grid; gap: 4px; padding: 8px 0; background: linear-gradient(transparent, var(--bg) 30%); z-index: 3; }
    @media (min-width: 900px) { .savebar { bottom: 0; } }
  `,
})
export class Editor {
  api = inject(Api); private route = inject(ActivatedRoute); private router = inject(Router);
  units = UNITS;
  categories = signal<Category[]>([]);
  r: Recipe = { title: '', description: '', categoryIds: [], prepMinutes: 30, servings: 4, language: null, images: [], tags: [],
    ingredients: [{ name: '', amount: null, unit: '' }], steps: [''], teamEditable: this.api.user()?.defaultShare ?? false };
  mode = signal<'manual' | 'ocr' | 'url'>('manual');
  submitted = false; error = signal(''); busy = signal(false); scanning = signal(false); draft = signal(false); scanImg = signal('');
  ocrAllowed = computed(() => { const u = this.api.user(); return !!u && (u.allowOcr || u.role !== 'USER'); });

  constructor() {
    this.api.categories().then(c => this.categories.set(c));
    this.api.tags().then(t => this.knownTags.set(t)).catch(() => {});
    const id = this.route.snapshot.paramMap.get('id');
    if (id) this.api.recipe(Number(id)).then(r => (this.r = { ...r, tags: r.tags ?? [] })).catch(e => this.error.set(this.api.errorText(e)));
    else {
      if (this.route.snapshot.queryParamMap.get('mode') === 'ocr') this.mode.set('ocr');
      const d = sessionStorage.getItem('gd.draft');
      if (d) { sessionStorage.removeItem('gd.draft'); try { this.applyDraft(JSON.parse(d)); } catch { /* ignorieren */ } }
    }
  }

  max1(n: number) { return Math.max(1, n); }
  back() { this.router.navigateByUrl(this.r.id ? '/recipes/' + this.r.id : '/recipes'); }
  toggleCat(id: number) { this.r.categoryIds = this.r.categoryIds.includes(id) ? this.r.categoryIds.filter(x => x !== id) : [...this.r.categoryIds, id]; }
  validIngredients() { return this.r.ingredients.length > 0 && this.r.ingredients.every(i => i.name.trim()); }
  validSteps() { return this.r.steps.length > 0 && this.r.steps.every(s => s.trim()); }
  invalid() { return !this.r.title.trim() || !(this.r.prepMinutes >= 1) || !(this.r.servings >= 1) || !this.validIngredients() || !this.validSteps(); }

  maxImages = 8;
  makeMain(i: number) { const [m] = this.r.images.splice(i, 1); this.r.images.unshift(m); }
  async photo(ev: Event) {
    const input = ev.target as HTMLInputElement; const files = Array.from(input.files ?? []); if (!files.length) return;
    this.error.set('');
    for (const f of files) {
      if (this.r.images.length >= this.maxImages) { this.error.set(this.api.tr(`Höchstens ${this.maxImages} Bilder pro Rezept`, `At most ${this.maxImages} images per recipe`)); break; }
      if (f.size > 10 * 1024 * 1024) { this.error.set('Max. 10 MB'); continue; }
      try { this.r.images.push(await imageToDataUrl(f)); } catch { this.error.set('Bild konnte nicht gelesen werden'); }
    }
    input.value = '';
  }

  tagText = ''; knownTags = signal<string[]>([]);
  addTag() {
    const parts = this.tagText.split(',').map(s => s.trim().replace(/^#/, '')).filter(Boolean);
    this.tagText = '';
    for (const t of parts) if (this.r.tags!.length < 15 && !this.r.tags!.some(x => x.toLowerCase() === t.toLowerCase())) this.r.tags!.push(t.slice(0, 40));
  }
  removeTag(t: string) { this.r.tags = this.r.tags!.filter(x => x !== t); }
  urlText = '';
  urlAllowed = computed(() => { const u = this.api.user(); return !!u && (u.allowImportExport || u.role !== 'USER'); });
  async urlImport() {
    this.error.set(''); this.scanning.set(true);
    try { this.applyDraft(await this.api.importUrl(this.urlText.trim())); }
    catch (e: any) { this.error.set(this.api.errorText(e)); }
    finally { this.scanning.set(false); }
  }

  private applyDraft(draft: Recipe) {
    this.r = { ...this.r, ...draft, categoryIds: [], tags: draft.tags ?? [], images: draft.images?.length ? draft.images : this.r.images,
      ingredients: draft.ingredients?.length ? draft.ingredients : this.r.ingredients, steps: draft.steps?.length ? draft.steps : this.r.steps };
    this.draft.set(true); this.mode.set('manual');
  }
  async pdfImport(ev: Event) {
    const input = ev.target as HTMLInputElement; const f = input.files?.[0]; if (!f) return;
    this.error.set(''); this.scanning.set(true);
    try {
      const r = await this.api.importPdf(f);
      if (r.draft) this.applyDraft(r.draft); else this.router.navigateByUrl('/recipes');
    } catch (e: any) { this.error.set(this.api.errorText(e)); }
    finally { this.scanning.set(false); input.value = ''; }
  }

  async scan(ev: Event) {
    const input = ev.target as HTMLInputElement; const f = input.files?.[0]; if (!f) return;
    this.error.set(''); this.scanning.set(true);
    try {
      const small = await imageToDataUrl(f, 1800);
      this.scanImg.set(small);
      const blob = await (await fetch(small)).blob();
      const draft = await this.api.ocr(new File([blob], 'scan.jpg', { type: 'image/jpeg' }));
      this.r = { ...this.r, ...draft, images: [small], categoryIds: [], tags: draft.tags ?? [],
        ingredients: draft.ingredients?.length ? draft.ingredients : this.r.ingredients, steps: draft.steps?.length ? draft.steps : this.r.steps };
      this.draft.set(true); this.mode.set('manual');
    } catch (e: any) { this.error.set(this.api.errorText(e)); }
    finally { this.scanning.set(false); input.value = ''; }
  }

  async save() {
    this.submitted = true; this.error.set(''); this.addTag();
    if (this.invalid()) return;
    this.busy.set(true);
    try {
      const body: Recipe = { ...this.r, title: this.r.title.trim(),
        ingredients: this.r.ingredients.map(i => ({ name: i.name.trim(), amount: i.amount === null || (i.amount as any) === '' ? null : Number(i.amount), unit: i.unit })) };
      const saved = await this.api.saveRecipe(body);
      this.router.navigate(['/recipes', saved.id]);
    } catch (e: any) { this.error.set(this.api.errorText(e)); }
    finally { this.busy.set(false); }
  }
}

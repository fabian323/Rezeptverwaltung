import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Api, convertUnit, fmtAmount, initials, timeAgo } from '../api';
import { Recipe } from '../types';
import { GdIcon } from '../icon';

@Component({
  selector: 'app-detail',
  imports: [GdIcon, RouterLink, FormsModule],
  template: `
    <div class="page stack narrow3">
      @if (r(); as rec) {
        <div class="heroBox">
          @if (rec.images.length) {
            <div class="gal" (scroll)="onGal($event)">
              @for (im of rec.images; track $index) { <img class="hero" [src]="im" [alt]="rec.title" (click)="full.set($index)"> }
            </div>
            @if (rec.images.length > 1) { <div class="dots no-print">@for (im of rec.images; track $index) { <i [class.on]="$index === img()"></i> }</div> }
          } @else { <div class="hero none"><gd-icon name="utensils"/></div> }
          <a class="back no-print" routerLink="/recipes">←</a>
          <div class="over"><span class="chip"><gd-icon name="clock"/> {{ rec.prepMinutes }} {{ api.tr('Min. Zubereitung', 'min preparation') }}</span><span class="chip"><gd-icon name="users"/> {{ rec.servings }} {{ api.t('portions') }}</span></div>
        </div>
        @if (rec.images.length > 1) {
          <div class="row no-print">@for (im of rec.images; track $index) { <img class="th" [class.on]="$index === img()" [src]="im" alt="" (click)="goto($index)"> }</div>
        }
        <div class="chips">@for (n of rec.categoryNames; track n) { <span class="chip soft">{{ n }}</span> }@for (g of rec.tags; track g) { <span class="chip">#{{ g }}</span> }</div>
        <h1>{{ rec.title }}</h1>
        <div class="row" style="gap:10px">
          <span class="stars" [attr.aria-label]="api.tr('Bewertung', 'Rating')">@for (s of [1,2,3,4,5]; track s) {
            <button class="star" [class.on]="s <= (rec.myRating || 0)" (click)="rate(s)" [title]="s + ' ★'">★</button> }</span>
          <span class="muted small">@if (rec.ratingCount) { Ø {{ rec.avgRating }} ({{ rec.ratingCount }}) } @else { {{ api.tr('Noch nicht bewertet', 'Not rated yet') }} }</span>
        </div>
        <div class="muted"><gd-icon name="users"/> {{ api.tr('Rezeptsammlung', 'Collection') }}: <b>{{ rec.tenantName }}</b>@if (rec.owner) { · {{ api.tr('Von', 'By') }} {{ rec.owner }} }</div>
        @if (rec.description) { <p style="margin:0">{{ rec.description }}</p> }
        @if (msg()) { <div class="alert" [class.ok]="!isErr()">{{ msg() }}</div> }

        <div class="row nowrap no-print">
          @if (rec.canEdit) { <a class="btn grow" [routerLink]="['/recipes', rec.id, 'edit']"><gd-icon name="edit"/> {{ api.t('edit') }}</a> }
          <button class="iconbtn" style="background:var(--inset)" (click)="addShopping()" [title]="api.t('toShopping')"><gd-icon name="cart"/></button>
          <button class="iconbtn" style="background:var(--inset)" (click)="pdfDialog.set(true)" title="PDF"><gd-icon name="file"/></button>
          <button class="iconbtn" style="background:var(--inset)" (click)="share()" [title]="api.t('share')"><gd-icon name="share"/></button>
          <button class="iconbtn" style="background:var(--inset)" (click)="openSend()" [title]="api.tr('An Benutzer senden', 'Send to user')"><gd-icon name="mail"/></button>
          @if (rec.canDelete) { <button class="iconbtn" style="background:var(--error-bg);color:var(--error)" (click)="confirm.set(true)" [title]="api.t('delete')"><gd-icon name="trash"/></button> }
        </div>

        <section class="card pad stack">
          <div class="row nowrap between">
            <div><h3>{{ api.tr('Portionen anpassen', 'Adjust servings') }}</h3><div class="muted small">{{ api.tr('Basis', 'Base') }}: {{ rec.servings }} {{ api.t('portions') }} · {{ api.tr('Flexibel skalierbar', 'freely scalable') }}</div></div>
            <div class="stepper no-print"><button (click)="change(-1)">−</button>
              <input type="number" min="1" [value]="portions()" (change)="set($any($event.target).value)"><button (click)="change(1)">＋</button></div>
          </div>
          <div class="note small"><gd-icon name="sparkle"/> <span>{{ api.tr('Zutatenmengen passen sich automatisch an', 'Ingredient amounts adapt automatically to') }} <b>{{ portions() }} {{ api.tr('Personen', 'people') }}</b>.</span></div>
        </section>

        <div class="row between"><h2>{{ api.t('ingredients') }}</h2><span class="muted small"><b>{{ done().length }}</b> {{ api.tr('von', 'of') }} {{ scaled().length }} {{ api.tr('erledigt', 'done') }}</span></div>
        <div class="stack-s">
          @for (i of scaled(); track $index) {
            <div class="card ing" [class.done]="done().includes($index)" (click)="tick($index)">
              <span class="cb" [class.on]="done().includes($index)">{{ done().includes($index) ? '✓' : '' }}</span>
              <span class="grow nm">{{ i.name }}</span>
              @if (i.amount || i.unit) { <span class="badge">{{ i.amount }} {{ i.unit }}</span> }
            </div>
          }
        </div>

        <div class="row between"><h2>{{ api.t('steps') }}</h2><span class="muted small">{{ rec.steps.length }} {{ api.tr('Arbeitsschritte', 'steps') }}</span></div>
        @for (s of rec.steps; track $index) {
          <section class="card pad row nowrap" style="align-items:flex-start"><span class="step-n">{{ $index + 1 }}</span><div class="grow" style="white-space:pre-line">{{ s }}</div></section>
        }

        <section class="card pad stack-s no-print">
          <div class="row between"><h3><gd-icon name="edit"/> {{ api.tr('Meine Notiz', 'My note') }}</h3><span class="chip">{{ api.tr('nur für dich sichtbar', 'private') }}</span></div>
          <textarea rows="3" maxlength="2000" [(ngModel)]="note" (ngModelChange)="noteMsg.set('')" [placeholder]="api.tr('z. B. weniger Salz, 10 Min. länger backen …', 'e.g. less salt, bake 10 min longer …')"></textarea>
          <div class="row between"><span class="muted small">{{ noteMsg() }}</span><button class="btn sm" [disabled]="note === (rec.myNote ?? '')" (click)="saveNote()">{{ api.t('save') }}</button></div>
        </section>

        <section class="card pad stack">
          <div class="row between"><h3><gd-icon name="shield"/> {{ api.tr('Rezept-Autor & Freigabe', 'Recipe author & sharing') }}</h3><span class="chip">{{ api.tr('Berechtigung', 'Permission') }}</span></div>
          <div class="card inset pad row nowrap" style="box-shadow:none"><div class="avatar lg">{{ ini(rec.owner) }}</div>
            <div class="stack-s" style="gap:4px"><b style="font-size:1.1rem">{{ rec.owner ?? '–' }}</b>
              @if (rec.ownerTitle) { <span class="chip soft" style="width:fit-content">{{ rec.ownerTitle }}</span> }
              <span class="muted small">{{ api.tr('Erstellt am', 'Created') }} {{ rec.createdAt?.slice(0, 10) }}@if (rec.updatedAt) { · {{ api.tr('Aktualisiert', 'Updated') }} {{ ago(rec.updatedAt) }} }</span></div></div>
          <div class="toggle-row"><div><div class="t">{{ api.tr('Anderen Mitgliedern das Bearbeiten erlauben', 'Allow other members to edit') }}</div>
            <div class="d">{{ api.tr('Erlaubt anderen Mitgliedern, Zutaten oder Zubereitungsschritte direkt anzupassen.', 'Lets other members adjust ingredients or steps directly.') }}</div></div>
            <button class="toggle" [class.on]="rec.teamEditable" [disabled]="!canShare(rec)" (click)="toggleShare(rec)"></button></div>
          <div class="note small">🛈 <span>{{ api.tr('Vom Admin gesteuert: Das Bearbeiten fremder Rezepte wirkt nur, wenn der Mandant kollaboratives Bearbeiten erlaubt.', 'Controlled by admin: editing others’ recipes only applies if the tenant allows collaborative editing.') }}</span></div>
        </section>

        <a class="btn primary block cookbtn no-print" [routerLink]="['/recipes', rec.id, 'cook']"><gd-icon name="chef"/> {{ api.tr('Kochmodus starten', 'Start cooking mode') }}<small>{{ api.tr('Schritt-für-Schritt & gemeinsames Kochen', 'Step by step') }}</small></a>
      } @else {
        <div class="muted">{{ msg() || api.t('loading') }}</div>
      }
    </div>

    @if (confirm()) {
      <div class="modal-bg" (click)="confirm.set(false)"><div class="modal" (click)="$event.stopPropagation()">
        <h3>{{ api.t('confirmDelete') }}</h3><div class="muted">{{ r()?.title }} – {{ api.t('confirmDeleteText') }}</div>
        <div class="row" style="justify-content:flex-end"><button class="btn" (click)="confirm.set(false)">{{ api.t('cancel') }}</button>
          <button class="btn danger" (click)="remove()">{{ api.t('delete') }}</button></div>
      </div></div>
    }
    @if (full() !== null && r(); as rec) {
      <div class="full" (click)="full.set(null)">
        <img [src]="rec.images[full()!]" [alt]="rec.title">
        @if (rec.images.length > 1) {
          <button class="fnav l" (click)="$event.stopPropagation(); full.set((full()! + rec.images.length - 1) % rec.images.length)">‹</button>
          <button class="fnav r" (click)="$event.stopPropagation(); full.set((full()! + 1) % rec.images.length)">›</button>
        }
        <button class="fnav x" (click)="full.set(null)">✕</button>
      </div>
    }
    @if (shopDialog()) {
      <div class="modal-bg" (click)="shopDialog.set(false)"><div class="modal" (click)="$event.stopPropagation()">
        <h3>{{ api.tr('Zu welcher Liste?', 'Which list?') }}</h3>
        <button class="btn block" (click)="addShopping2('personal')"><gd-icon name="user"/> {{ api.tr('Meine Liste (ersetzt die bisherige)', 'My list (replaces the current one)') }}</button>
        <button class="btn primary block" (click)="addShopping2('shared')"><gd-icon name="users"/> {{ api.tr('Gemeinsame Liste (wird ergänzt)', 'Shared list (adds to it)') }}</button>
      </div></div>
    }
    @if (sendOpen()) {
      <div class="modal-bg" (click)="sendOpen.set(false)"><div class="modal" (click)="$event.stopPropagation()">
        @if (!sent()) {
          <h3><gd-icon name="mail"/> {{ api.tr('Rezept an Benutzer senden', 'Send recipe to user') }}</h3>
          <div class="muted small">{{ api.tr('Das komplette Rezept (Bild, Zutaten, Anleitung) wird gesendet. Dazu brauchst du den Alias und den 3-stelligen Empfangscode des Empfängers – er findet beides unter Einstellungen.', 'The complete recipe (image, ingredients, steps) is sent. You need the recipient’s alias and 3-digit receive code – they find both in Settings.') }}</div>
          @if (sendErr()) { <div class="alert">{{ sendErr() }}</div> }
          <label class="lbl">{{ api.tr('Alias des Empfängers', 'Recipient alias') }}<input type="text" [(ngModel)]="sendAlias" placeholder="@alias" autocomplete="off" autocapitalize="none"></label>
          <label class="lbl">{{ api.tr('Empfangscode (3 Ziffern)', 'Receive code (3 digits)') }}<input type="text" inputmode="numeric" maxlength="3" class="pin" [(ngModel)]="sendCode" placeholder="000" autocomplete="off"></label>
          <div class="row" style="justify-content:flex-end"><button class="btn" (click)="sendOpen.set(false)">{{ api.t('cancel') }}</button>
            <button class="btn primary" [disabled]="!sendAlias.trim() || sendCode.length !== 3 || api.offline()" (click)="doSend()">{{ api.tr('Senden', 'Send') }}</button></div>
        } @else {
          <h3>✅ {{ api.tr('Gesendet an', 'Sent to') }} {{ sent()!.recipient }}</h3>
          <div class="muted">{{ api.tr('Das Rezept liegt im Postfach des Empfängers und kann dort angenommen werden. Bis dahin kannst du es unter Postfach zurückziehen.', 'The recipe is in the recipient’s inbox and can be accepted there. Until then you can withdraw it in the inbox.') }}</div>
          <div class="row" style="justify-content:flex-end"><button class="btn primary" (click)="sendOpen.set(false)">{{ api.tr('Fertig', 'Done') }}</button></div>
        }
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
    .pin { font-family: ui-monospace, Consolas, monospace; font-size: 1.6rem; letter-spacing: .4em; text-align: center; font-weight: 800; }
    .narrow3 { max-width: 760px; padding-top: 0; }
    .heroBox { position: relative; margin: 0 -16px; } .hero { width: 100%; height: 280px; object-fit: cover; display: block; } .hero.none { background: var(--inset2); display: grid; place-items: center; font-size: 64px; }
    .back { position: absolute; left: 14px; top: 14px; width: 40px; height: 40px; border-radius: 50%; background: rgba(255,255,255,.9); color: #121c2a; display: grid; place-items: center; text-decoration: none; font-size: 20px; }
    .over { position: absolute; left: 16px; right: 16px; bottom: 12px; display: flex; gap: 8px; }
    .gal { display: flex; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; } .gal::-webkit-scrollbar { display: none; }
    .gal .hero { flex: 0 0 100%; scroll-snap-align: center; cursor: zoom-in; }
    .dots { position: absolute; left: 0; right: 0; bottom: 50px; display: flex; gap: 6px; justify-content: center; }
    .dots i { width: 8px; height: 8px; border-radius: 50%; background: rgba(255,255,255,.55); } .dots i.on { background: #fff; box-shadow: 0 0 0 1px rgba(0,0,0,.25); }
    .stars { display: inline-flex; } .star { background: none; border: 0; font-size: 1.6rem; line-height: 1; padding: 2px; cursor: pointer; color: var(--border); } .star.on { color: #e0a100; }
    .full { position: fixed; inset: 0; z-index: 100; background: rgba(0,0,0,.92); display: grid; place-items: center; }
    .full img { max-width: 96vw; max-height: 92vh; object-fit: contain; }
    .fnav { position: absolute; width: 46px; height: 46px; border-radius: 50%; border: 0; background: rgba(255,255,255,.2); color: #fff; font-size: 26px; cursor: pointer; }
    .fnav.l { left: 12px; } .fnav.r { right: 12px; } .fnav.x { top: 12px; right: 12px; font-size: 18px; }
    .th { width: 72px; height: 54px; object-fit: cover; border-radius: 8px; cursor: pointer; opacity: .6; } .th.on { opacity: 1; outline: 2px solid var(--primary); }
    .ing { display: flex; gap: 12px; align-items: center; padding: 12px 14px; cursor: pointer; box-shadow: none; }
    .cb { width: 24px; height: 24px; border-radius: 6px; background: var(--inset2); display: grid; place-items: center; color: var(--on-primary); font-weight: 800; flex: none; } .cb.on { background: var(--primary); }
    .ing.done .nm { opacity: .45; text-decoration: line-through; } .badge { background: var(--inset2); }
    .cookbtn { flex-direction: column; gap: 0; min-height: 60px; font-size: 1rem; } .cookbtn small { font-weight: 500; opacity: .8; }
    @media (min-width: 800px) { .heroBox { margin: 0; } .hero { border-radius: 16px; height: 340px; } }
  `,
})
export class Detail {
  api = inject(Api); private route = inject(ActivatedRoute); private router = inject(Router);
  ini = initials;
  sendOpen = signal(false); sent = signal<{ recipient: string } | null>(null); sendErr = signal(''); sendAlias = ''; sendCode = '';
  r = signal<Recipe | null>(null); img = signal(0); full = signal<number | null>(null);
  note = ''; noteMsg = signal(''); shopDialog = signal(false);
  portions = signal(4); done = signal<number[]>([]); confirm = signal(false); pdfDialog = signal(false); withShopping = true; msg = signal(''); isErr = signal(false);

  scaled = computed(() => {
    const rec = this.r(); if (!rec) return [];
    const f = this.portions() / rec.servings; const units = this.api.units();
    return rec.ingredients.map(i => { const c = convertUnit(i.amount == null ? null : i.amount * f, i.unit, units); return { name: i.name, unit: c.unit, amount: fmtAmount(c.amount) }; });
  });

  constructor() {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.api.recipe(id).then(r => { this.r.set(r); this.portions.set(r.servings); this.note = r.myNote ?? ''; }).catch(e => this.fail(e));
  }
  onGal(e: Event) { const el = e.target as HTMLElement; this.img.set(Math.round(el.scrollLeft / Math.max(1, el.clientWidth))); }
  goto(i: number) { const el = document.querySelector('.gal') as HTMLElement | null; el?.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' }); }
  async rate(n: number) {
    const rec = this.r(); if (!rec) return;
    try {
      const s = await this.api.rate(rec.id!, n === rec.myRating ? 0 : n);
      this.r.update(x => x && { ...x, avgRating: s.avgRating, ratingCount: s.ratingCount, myRating: s.myRating });
    } catch (e) { this.fail(e); }
  }
  async saveNote() {
    const rec = this.r(); if (!rec) return;
    try { const s = await this.api.saveNote(rec.id!, this.note); this.note = s.text; this.r.update(x => x && { ...x, myNote: s.text }); this.noteMsg.set(this.api.tr('Gespeichert', 'Saved')); }
    catch (e) { this.fail(e); }
  }
  private fail(e: unknown) { this.msg.set(this.api.errorText(e)); this.isErr.set(true); }
  ago(iso: string) { return timeAgo(iso, this.api.lang()); }
  change(d: number) { this.portions.update(p => Math.max(1, p + d)); }
  set(v: string) { const n = Math.floor(Number(v)); if (n >= 1) this.portions.set(n); }
  tick(i: number) { this.done.update(d => d.includes(i) ? d.filter(x => x !== i) : [...d, i]); }
  canShare(rec: Recipe) { const u = this.api.user(); return !!u && (u.role === 'TENANT_ADMIN' || rec.ownerId === u.id); }
  async toggleShare(rec: Recipe) {
    try { const s = await this.api.saveRecipe({ ...rec, teamEditable: !rec.teamEditable }); this.r.set(s); this.msg.set(''); } catch (e) { this.fail(e); }
  }
  addShopping() { if (this.api.user()?.tenantId) this.shopDialog.set(true); else this.addShopping2('personal'); }
  async addShopping2(scope: 'personal' | 'shared') {
    this.shopDialog.set(false);
    try { await this.api.generateShopping([this.r()!.id!], scope); this.router.navigateByUrl('/shopping'); } catch (e) { this.fail(e); }
  }
  async pdf() {
    this.pdfDialog.set(false);
    try { this.api.download(await this.api.pdf([this.r()!.id!], this.withShopping), this.r()!.title + '.pdf'); } catch (e) { this.fail(e); }
  }
  openSend() { this.sent.set(null); this.sendErr.set(''); this.sendAlias = ''; this.sendCode = ''; this.sendOpen.set(true); }
  async doSend() {
    this.sendErr.set('');
    try { this.sent.set(await this.api.sendRecipe(this.r()!.id!, this.sendAlias.trim(), this.sendCode.trim())); } catch (e) { this.sendErr.set(this.api.errorText(e)); }
  }
  async share() {
    const rec = this.r()!;
    const text = `${rec.title}\n\n${this.api.t('ingredients')}:\n` + this.scaled().map(i => `- ${i.amount} ${i.unit} ${i.name}`.replace(/\s+/g, ' ')).join('\n')
      + `\n\n${this.api.t('steps')}:\n` + rec.steps.map((s, i) => `${i + 1}. ${s}`).join('\n');
    try {
      if (navigator.share) await navigator.share({ title: rec.title, text });
      else { await navigator.clipboard.writeText(text); this.msg.set(this.api.tr('Rezept in die Zwischenablage kopiert.', 'Recipe copied to clipboard.')); this.isErr.set(false); }
    } catch { /* abgebrochen */ }
  }
  async remove() {
    try { await this.api.deleteRecipe(this.r()!.id!); this.router.navigateByUrl('/recipes'); }
    catch (e) { this.confirm.set(false); this.fail(e); }
  }
}

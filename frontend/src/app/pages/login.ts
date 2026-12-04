import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Api } from '../api';
import { PublicTenant } from '../types';
import { GdIcon } from '../icon';

@Component({
  selector: 'app-login',
  imports: [GdIcon, FormsModule],
  template: `
    <div class="banner">
      <div class="brandline"><gd-icon name="utensils"/> <b>GOURMETDESK CULINARY OS</b>
        <button type="button" class="lang" (click)="api.setLangLocal(api.lang() === 'de' ? 'en' : 'de')">{{ api.lang() === 'de' ? 'EN' : 'DE' }}</button></div>
      <h1>{{ mode() === 'login' ? api.tr('Willkommen bei GourmetDesk', 'Welcome to GourmetDesk') : api.tr('Konto erstellen', 'Create account') }}</h1>
    </div>
    <form class="card pad stack box" (ngSubmit)="go()">
      @if (error()) { <div class="alert">{{ error() }}</div> }
      @if (mode() === 'register') {
        <label class="lbl">{{ api.t('fullName') }} *<input type="text" name="name" [(ngModel)]="name" [class.invalid]="sub && !name.trim()"></label>
      }
      <label class="lbl">{{ api.tr('E-Mail-Adresse', 'Email address') }} *
        <input type="email" name="email" [(ngModel)]="email" autocomplete="username" placeholder="name@beispiel.at" [class.invalid]="sub && !email.trim()"></label>
      <label class="lbl"><span class="row between">{{ api.t('password') }} *</span>
        <span class="pw"><input [type]="show() ? 'text' : 'password'" name="pw" [(ngModel)]="password" [autocomplete]="mode() === 'login' ? 'current-password' : 'new-password'"
          [placeholder]="mode() === 'register' ? api.t('minPw') : ''" [class.invalid]="sub && !password">
          <button type="button" class="iconbtn eye" (click)="show.set(!show())">{{ show() ? '🙈' : '👁' }}</button></span></label>
      <label class="lbl">{{ api.tr('Kochraum / Mandant', 'Kitchen / tenant') }} {{ mode() === 'register' ? '*' : '' }}
        <select name="tenant" [(ngModel)]="tenantId" [class.invalid]="sub && mode() === 'register' && !tenantId">
          <option [ngValue]="null">{{ mode() === 'login' ? api.t('tenantAuto') : api.t('pickTenant') }}</option>
          @for (t of tenants(); track t.id) { <option [ngValue]="t.id">{{ t.name }} – {{ t.members }} {{ api.tr('Mitglieder', 'members') }}</option> }
        </select></label>
      <button class="btn primary block" type="submit" [disabled]="busy()">{{ mode() === 'login' ? api.t('login') : api.t('register') }} →</button>
      @if (mode() === 'login') {
        <div style="text-align:center"><a href="javascript:void(0)" class="small" (click)="forgot.set(!forgot())">{{ api.tr('Passwort vergessen?', 'Forgot password?') }}</a></div>
        @if (forgot()) {
          <div class="note small"><gd-icon name="key"/> <span>{{ api.tr('Dieses Programm läuft ohne E-Mail-Versand. Bitte den Administrator deines Kochraums (Mandanten-Admin) bitten, unter Verwaltung → Mitglieder → Bearbeiten ein neues Passwort zu vergeben. Den Mandanten-Admin setzt der SysAdmin zurück. Danach kannst du das Passwort in den Einstellungen selbst ändern.',
            'This app does not send emails. Ask your kitchen’s administrator (tenant admin) to set a new password under Admin → Members → Edit. The SysAdmin resets tenant admins. Afterwards you can change the password yourself in Settings.') }}</span></div>
        }
      }
      <div class="muted" style="text-align:center">
        {{ mode() === 'login' ? api.t('registerHint') : api.t('haveAccount') }}
        <a href="javascript:void(0)" (click)="switch()"><b>{{ mode() === 'login' ? api.tr('Neues Konto anlegen', 'Create account') : api.t('login') }}</b></a>
      </div>
    </form>
    @if (mode() === 'login') {
      <div class="card inset pad box small muted" style="margin-top:14px">💡 {{ api.t('demoHint') }}
        <br>{{ api.tr('Administrator', 'Administrator') }}: admin@rezept.local / admin123</div>
    }
    <div class="foot small muted"><span><span class="dot"></span> {{ api.tr('Selbst gehostet · Daten bleiben zuhause', 'Self-hosted · data stays at home') }}</span><span><gd-icon name="lock"/> {{ api.tr('Passwörter mit BCrypt gesichert', 'Passwords secured with BCrypt') }}</span></div>
  `,
  styles: `
    :host { display: block; min-height: 100vh; }
    .banner { background: linear-gradient(160deg, #0d3721, #264e36 60%, #3f674d); color: #fff; padding: 28px 20px 60px; }
    .banner h1 { margin-top: 10px; font-size: 1.6rem; max-width: 520px; margin-inline: auto; } .brandline { max-width: 520px; margin: 0 auto; display: flex; align-items: center; gap: 8px; font-size: .78rem; letter-spacing: .04em; }
    .lang { margin-left: auto; border: 1px solid rgba(255,255,255,.4); background: transparent; color: #fff; border-radius: 8px; padding: 4px 10px; cursor: pointer; font-weight: 700; }
    .box { max-width: 520px; margin: -36px auto 0; width: calc(100% - 32px); padding: 22px 20px; position: relative; }
    .pw { position: relative; display: block; } .pw input { padding-right: 46px; } .eye { position: absolute; right: 2px; top: 3px; }
    .foot { max-width: 520px; margin: 18px auto; padding: 0 16px; display: flex; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
  `,
})
export class Login {
  api = inject(Api); private router = inject(Router);
  name = ''; email = ''; password = ''; tenantId: number | null = null; sub = false;
  mode = signal<'login' | 'register'>('login'); show = signal(false); forgot = signal(false);
  tenants = signal<PublicTenant[]>([]);
  error = signal(''); busy = signal(false);

  constructor() { this.api.publicTenants().then(t => this.tenants.set(t)).catch(() => {}); }
  switch() { this.error.set(''); this.sub = false; this.mode.update(m => m === 'login' ? 'register' : 'login'); }

  async go() {
    this.sub = true; this.error.set('');
    if (!this.email.trim() || !this.password) return;
    if (this.mode() === 'register' && (!this.name.trim() || !this.tenantId)) return;
    this.busy.set(true);
    try {
      if (this.mode() === 'login') await this.api.login(this.email, this.password, this.tenantId);
      else await this.api.register(this.name, this.email, this.password, this.tenantId!);
      this.router.navigateByUrl(this.api.isAdmin() ? '/admin' : '/recipes');
    } catch (e: any) { this.error.set(e?.error?.message ?? (e?.error?.fields ? this.api.errorText(e) : this.api.t('loginFailed'))); }
    finally { this.busy.set(false); }
  }
}

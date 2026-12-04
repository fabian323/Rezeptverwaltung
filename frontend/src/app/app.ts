import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Api, initials } from './api';
import { GdIcon } from './icon';

interface NavItem { path: string; icon: string; de: string; en: string; exact?: boolean; badge?: boolean; }

@Component({
  selector: 'app-root',
  imports: [GdIcon, RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    @if (api.user(); as u) {
      <header class="nav">
        <a class="brand" [routerLink]="items()[0].path">
          <span class="logo"><gd-icon name="utensils"/></span>
          <span class="bt"><small>GOURMETDESK</small>@if (u.role === 'ADMIN') { <em class="role">SysAdmin</em> } @else if (u.role === 'TENANT_ADMIN') { <em class="role">{{ api.tr('Mandanten-Admin', 'Tenant admin') }}</em> }</span>
        </a>
        <nav class="links">
          @for (n of items(); track n.path) {
            <a [routerLink]="n.path" routerLinkActive="on" [routerLinkActiveOptions]="{exact: !!n.exact}">{{ api.tr(n.de, n.en) }}</a>
          }
        </nav>
        <span class="who muted">{{ u.tenantName ?? 'System' }}</span>
        @if (u.role !== 'ADMIN') {
          <a class="hbtn inb" routerLink="/inbox" routerLinkActive="on" [title]="api.tr('Postfach – empfangene Rezepte', 'Inbox – received recipes')">
            <gd-icon name="inbox"/>@if (api.inboxCount() > 0) { <b class="bdg">{{ api.inboxCount() }}</b> }</a>
        }
        <button class="hbtn" (click)="api.saveSettings({ language: api.lang() === 'de' ? 'en' : 'de' })" [title]="api.t('language')">{{ api.lang() === 'de' ? 'DE' : 'EN' }}</button>
        <a class="av" routerLink="/settings" [title]="u.name + ' · ' + u.email">{{ ini() }}</a>
      </header>
      @if (api.offline()) {
        <div class="offline no-print">📡 {{ api.tr('Offline – du siehst zuletzt gespeicherte Daten.', 'Offline – showing last saved data.') }}
          @if (api.pendingChanges()) { {{ api.pendingChanges() }} {{ api.tr('Änderung(en) werden später gesendet.', 'change(s) will be sent later.') }} }</div>
      }
      <router-outlet />
      <nav class="bottom-nav">
        @for (n of items(); track n.path) {
          <a [routerLink]="n.path" routerLinkActive="on" [routerLinkActiveOptions]="{exact: !!n.exact}">
            <span class="ic"><gd-icon [name]="n.icon"/>@if (n.badge && api.shoppingCount() > 0) { <b class="bdg">{{ api.shoppingCount() }}</b> }</span>{{ api.tr(n.de, n.en) }}
          </a>
        }
      </nav>
    } @else {
      <router-outlet />
    }
  `,
  styles: `
    .nav { position: sticky; top: 0; z-index: 10; height: 60px; display: flex; align-items: center; gap: 10px; padding: 0 14px;
      background: color-mix(in srgb, var(--bg) 88%, transparent); backdrop-filter: blur(8px); border-bottom: 1px solid var(--hair); }
    .brand { display: flex; align-items: center; gap: 10px; text-decoration: none; color: var(--text); flex: 1; }
    .logo { width: 40px; height: 40px; border-radius: 12px; background: var(--primary); display: grid; place-items: center; font-size: 20px; }
    .bt { display: grid; line-height: 1.1; font-family: Newsreader, Georgia, serif; font-weight: 600; font-size: 1.15rem; }
    .bt small { font-family: Manrope, sans-serif; font-size: .68rem; letter-spacing: .1em; color: var(--text2); font-weight: 700; }
    .role { font-style: normal; font-family: Manrope, sans-serif; font-size: .68rem; background: var(--inset2); color: var(--primary); padding: 1px 8px; border-radius: 6px; margin-left: 6px; font-weight: 700; }
    .links { display: none; gap: 4px; }
    .links a { text-decoration: none; padding: 8px 14px; border-radius: 10px; color: var(--text2); font-weight: 700; }
    .links a.on { color: var(--primary); background: var(--inset2); }
    .who { font-size: .78rem; display: none; }
    .hbtn { min-width: 38px; height: 38px; border-radius: 10px; border: 1px solid var(--hair); background: var(--inset); color: var(--primary); font-weight: 800; cursor: pointer; }
    .offline { position: sticky; top: 60px; z-index: 9; background: #7a4b00; color: #fff; text-align: center; font-size: .82rem; font-weight: 700; padding: 6px 12px; }
    .inb { position: relative; display: grid; place-items: center; text-decoration: none; font-size: 18px; } .inb.on { background: var(--inset2); }
    .inb .bdg { position: absolute; top: -5px; right: -5px; }
    .av { width: 40px; height: 40px; border-radius: 50%; background: var(--primary); color: var(--on-primary); font-weight: 800; display: grid; place-items: center; text-decoration: none; }
    .bottom-nav { position: fixed; bottom: 0; left: 0; right: 0; height: 64px; z-index: 10; display: flex; background: var(--surface); border-top: 1px solid var(--hair);
      padding-bottom: env(safe-area-inset-bottom); }
    .bottom-nav a { flex: 1; display: grid; place-items: center; align-content: center; gap: 1px; font-size: .68rem; font-weight: 700; text-decoration: none; color: var(--muted); }
    .bottom-nav a .ic { font-size: 20px; line-height: 24px; position: relative; padding: 0 14px; border-radius: 999px; }
    .bottom-nav a.on { color: var(--primary); } .bottom-nav a.on .ic { background: var(--inset2); }
    .bdg { position: absolute; top: -4px; right: 0; background: var(--error); color: #fff; font-size: .6rem; min-width: 16px; height: 16px; border-radius: 8px; display: grid; place-items: center; padding: 0 4px; }
    @media (min-width: 900px) { .links { display: flex; } .bottom-nav { display: none; } .brand { flex: none; } .nav { gap: 14px; padding: 0 24px; } .who { display: inline; }
      .nav .links { flex: 1; margin-left: 16px; } }
  `,
})
export class App {
  api = inject(Api);
  ini = computed(() => initials(this.api.user()?.name));
  items = computed<NavItem[]>(() => {
    const u = this.api.user();
    if (!u) return [];
    if (u.role === 'ADMIN') return [
      { path: '/admin', icon: 'building', de: 'Mandanten', en: 'Tenants', exact: true },
      { path: '/admin/users', icon: 'users', de: 'Benutzer', en: 'Users' },
      { path: '/admin/rights', icon: 'shield', de: 'Rechte & Rollen', en: 'Rights & roles' },
      { path: '/admin/audit', icon: 'file', de: 'Audit & System', en: 'Audit & system' },
    ];
    const base: NavItem[] = [
      { path: '/recipes', icon: 'book', de: 'Rezepte', en: 'Recipes', exact: true },
      { path: '/recipes/new', icon: 'plus', de: 'Neu / OCR', en: 'New / OCR' },
      { path: '/shopping', icon: 'cart', de: 'Einkauf', en: 'Shopping', badge: true },
    ];
    if (u.role === 'TENANT_ADMIN') base.push({ path: '/team', icon: 'home', de: 'Verwaltung', en: 'Admin' });
    base.push({ path: '/settings', icon: 'settings', de: 'Einstellungen', en: 'Settings' });
    return base;
  });
}

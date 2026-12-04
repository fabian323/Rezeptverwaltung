import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { Api } from './api';
import { Role } from './types';

const need = (...roles: Role[]): CanActivateFn => () => {
  const api = inject(Api); const router = inject(Router); const u = api.user();
  if (!u) return router.parseUrl('/login');
  if (roles.length && !roles.includes(u.role)) return router.parseUrl(u.role === 'ADMIN' ? '/admin' : '/recipes');
  return true;
};
const home: CanActivateFn = () => {
  const u = inject(Api).user(); const r = inject(Router);
  return r.parseUrl(!u ? '/login' : u.role === 'ADMIN' ? '/admin' : '/recipes');
};
const member = need('TENANT_ADMIN', 'USER');

export const routes: Routes = [
  { path: 'login', loadComponent: () => import('./pages/login').then(m => m.Login) },
  { path: 'recipes', canActivate: [member], loadComponent: () => import('./pages/recipes').then(m => m.Recipes) },
  { path: 'recipes/new', canActivate: [member], loadComponent: () => import('./pages/editor').then(m => m.Editor) },
  { path: 'recipes/:id/edit', canActivate: [member], loadComponent: () => import('./pages/editor').then(m => m.Editor) },
  { path: 'recipes/:id/cook', canActivate: [member], loadComponent: () => import('./pages/cook').then(m => m.Cook) },
  { path: 'recipes/:id', canActivate: [member], loadComponent: () => import('./pages/detail').then(m => m.Detail) },
  { path: 'inbox', canActivate: [member], loadComponent: () => import('./pages/inbox').then(m => m.Inbox) },
  { path: 'shopping', canActivate: [member], loadComponent: () => import('./pages/shopping').then(m => m.Shopping) },
  { path: 'settings', canActivate: [need()], loadComponent: () => import('./pages/settings').then(m => m.Settings) },
  { path: 'admin', canActivate: [need('ADMIN')], loadComponent: () => import('./pages/admin-tenants').then(m => m.AdminTenants) },
  { path: 'admin/new', canActivate: [need('ADMIN')], loadComponent: () => import('./pages/admin-wizard').then(m => m.AdminWizard) },
  { path: 'admin/edit/:id', canActivate: [need('ADMIN')], loadComponent: () => import('./pages/admin-wizard').then(m => m.AdminWizard) },
  { path: 'admin/users', canActivate: [need('ADMIN')], loadComponent: () => import('./pages/admin-users').then(m => m.AdminUsers) },
  { path: 'admin/rights', canActivate: [need('ADMIN')], loadComponent: () => import('./pages/admin-rights').then(m => m.AdminRights) },
  { path: 'admin/audit', canActivate: [need('ADMIN')], loadComponent: () => import('./pages/admin-audit').then(m => m.AdminAudit) },
  { path: 'team', canActivate: [need('TENANT_ADMIN')], loadComponent: () => import('./pages/team').then(m => m.Team) },
  { path: '**', canActivate: [home], children: [] },
];

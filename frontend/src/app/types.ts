export type Role = 'ADMIN' | 'TENANT_ADMIN' | 'USER';
export interface UserInfo { id: number; email: string; name: string; role: Role; roleTitle: string | null; tenantId: number | null; tenantName: string | null;
  language: string; theme: string; units: string; accent: string; fontSize: string; defaultShare: boolean; canEdit: boolean; canCreate: boolean;
  allowImportExport: boolean; allowOcr: boolean; active: boolean; recipeCount: number; alias: string | null; }
export interface Policies { collaborativeEditing: boolean; defaultShare: boolean; deleteProtection: boolean; guestRestriction: boolean;
  versioning: boolean; allowImportExport: boolean; allowOcr: boolean; }
export interface TenantInfo { id: number; name: string; active: boolean; type: string; plan: string; maxUsers: number; maxRecipes: number; maxStorageMb: number;
  licenseUntil: string | null; street: string | null; zip: string | null; city: string | null; contactEmail: string | null; createdAt: string;
  userCount: number; recipeCount: number; storageMb: number; adminName: string | null; adminEmail: string | null; policies: Policies; }
export interface PublicTenant { id: number; name: string; type: string; members: number; }
export interface Category { id: number; name: string; }
export interface Ingredient { name: string; amount: number | null; unit: string | null; }
export interface Recipe { id?: number; title: string; description: string | null; categoryIds: number[]; categoryNames?: string[];
  prepMinutes: number; servings: number; language: string | null; images: string[]; ingredients: Ingredient[]; steps: string[];
  owner?: string | null; ownerId?: number | null; ownerTitle?: string | null; teamEditable?: boolean; createdAt?: string; updatedAt?: string;
  tenantName?: string; canEdit?: boolean; canDelete?: boolean;
  tags?: string[]; avgRating?: number; ratingCount?: number; myRating?: number; myNote?: string | null; }
export type ShopScope = 'personal' | 'shared';
export interface ShoppingItem { id: number; name: string; amount: number | null; unit: string; checked: boolean; note: string | null; sources: string | null; }
export interface Audit { id: number; at: string; tenant: string | null; actor: string; action: string; }
export interface SystemInfo { version: string; java: string; database: string; dbSizeMb: number; tenants: number; users: number; recipes: number; backups: string[]; }

export const PLANS: Record<string, { de: string; en: string; users: number; recipes: number; mb: number; gastro: boolean }> = {
  FREE: { de: 'Kostenlos (Familie & Freunde bis 10 Personen)', en: 'Free (family & friends up to 10 people)', users: 10, recipes: 100, mb: 100, gastro: false },
  GASTRO_STARTER: { de: 'Gastro Starter', en: 'Gastro Starter', users: 15, recipes: 300, mb: 250, gastro: true },
  GASTRO_PRO: { de: 'Gastro Pro', en: 'Gastro Pro', users: 50, recipes: 1000, mb: 500, gastro: true },
};

export interface Transfer { id: number; title: string; summary: string | null; sender: string; senderTenant: string; recipient: string;
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'REVOKED' | 'LOCKED'; createdAt: string; expiresAt: string; }

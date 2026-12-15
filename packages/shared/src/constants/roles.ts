export const USER_ROLES = ['OWNER', 'STAFF'] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  OWNER: 'Dükkan Sahibi / Yönetici',
  STAFF: 'Kasa / Satış Personeli',
};

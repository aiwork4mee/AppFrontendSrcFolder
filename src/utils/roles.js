const ADMIN_ROLES = new Set(['admin', 'globaladmin', 'owner']);
const MANAGER_ROLES = new Set(['manager']);
const STAFF_ROLES = new Set(['staff']);

export const normalizeRole = (role) => {
  const raw = String(role ?? '').trim().toLowerCase();

  if (ADMIN_ROLES.has(raw)) return 'Admin';
  if (MANAGER_ROLES.has(raw)) return 'Manager';
  if (STAFF_ROLES.has(raw)) return 'Staff';

  return null;
};

export const isAdminRole = (role) => normalizeRole(role) === 'Admin';
export const isManagerRole = (role) => normalizeRole(role) === 'Manager';
export const isStaffRole = (role) => normalizeRole(role) === 'Staff';

export const resolveUserRole = (userInfo, fallbackRole) => {
  const candidates = [
    userInfo?.role,
    userInfo?.Role,
    userInfo?.app_role,
    Array.isArray(userInfo?.roles) ? userInfo.roles[0] : null,
  ];

  for (const candidate of candidates) {
    const normalized = normalizeRole(candidate);
    if (normalized) return normalized;
  }

  const sub = typeof userInfo?.sub === 'string' ? userInfo.sub : '';
  const subRole = sub.split('-')[1];
  const normalizedSubRole = normalizeRole(subRole);
  if (normalizedSubRole) return normalizedSubRole;

  return normalizeRole(fallbackRole) || 'Admin';
};

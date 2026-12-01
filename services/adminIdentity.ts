export const MASTER_ADMIN_EMAILS = [
  'ahm.atya@gmail.com',
  'ahmed.atya.daif@gmail.com',
  'admin@shadow.com',
  'tito@shadow.com',
  'tito',
] as const;

export function isMasterAdminEmail(email?: string | null): boolean {
  const clean = String(email || '').trim().toLowerCase();
  if (!clean) return false;
  return (MASTER_ADMIN_EMAILS as readonly string[]).includes(clean);
}

export async function getAdminAuthHeaders(extra?: Record<string, string>): Promise<Record<string, string>> {
  const headers: Record<string, string> = { ...(extra || {}) };
  if (typeof window === 'undefined') return headers;

  // Prefer fresh Firebase ID Token when logged in so a stale localStorage token never overrides it
  try {
    const { getAuth } = await import('firebase/auth');
    const fbUser = getAuth().currentUser;
    if (fbUser) {
      const token = await fbUser.getIdToken();
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
        return headers;
      }
    }
  } catch {}

  try {
    const adminToken = localStorage.getItem('t2os_admin_token');
    if (adminToken) {
      if (adminToken.startsWith('t2adm_')) {
        const dotIdx = adminToken.indexOf('.');
        const payloadB64 = dotIdx > 6 ? adminToken.slice(6, dotIdx) : '';
        if (payloadB64) {
          try {
            const norm = payloadB64.replace(/-/g, '+').replace(/_/g, '/');
            const parsed = JSON.parse(atob(norm));
            if (parsed?.exp && Date.now() > Number(parsed.exp)) {
              localStorage.removeItem('t2os_admin_token');
              return headers;
            }
          } catch {}
        }
      }
      headers['Authorization'] = `Bearer ${adminToken}`;
    }
  } catch {}

  return headers;
}

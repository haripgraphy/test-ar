// Secret Admin Portal access gate.
// Note: In a static frontend without a backend auth server, this prevents
// casual client discovery and gates the hidden /studio-admin route.
// For production multi-user security, connect an identity provider (e.g., Auth0 / OAuth / API JWT).

const PASSCODE_HASH_KEY = 'product_space_admin_hash_v1';
const SESSION_KEY = 'product_space_admin_session_v1';
export const DEFAULT_ADMIN_PASSCODE = 'PS-ADMIN-2026';

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(`product-space::${input}`);
  if (window.crypto?.subtle) {
    const digest = await window.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback for non-secure HTTP contexts during local LAN testing
  let hash = 2166136261;
  for (let i = 0; i < data.length; i++) {
    hash ^= data[i];
    hash = Math.imul(hash, 16777619);
  }
  return `fallback-${(hash >>> 0).toString(16)}`;
}

async function getExpectedHash(): Promise<string> {
  const stored = localStorage.getItem(PASSCODE_HASH_KEY);
  if (stored) return stored;
  const defaultHash = await sha256Hex(DEFAULT_ADMIN_PASSCODE);
  localStorage.setItem(PASSCODE_HASH_KEY, defaultHash);
  return defaultHash;
}

export function isAdminAuthenticated(): boolean {
  return sessionStorage.getItem(SESSION_KEY) === 'unlocked';
}

export function isUsingDefaultPasscode(): boolean {
  return !localStorage.getItem(PASSCODE_HASH_KEY);
}

export async function verifyAdminPasscode(passcode: string): Promise<boolean> {
  const trimmed = passcode.trim();
  if (!trimmed) return false;
  const [candidate, expected] = await Promise.all([
    sha256Hex(trimmed),
    getExpectedHash(),
  ]);
  if (candidate === expected) {
    sessionStorage.setItem(SESSION_KEY, 'unlocked');
    return true;
  }
  return false;
}

export async function updateAdminPasscode(currentPasscode: string, newPasscode: string): Promise<{ ok: boolean; error?: string }> {
  if (newPasscode.trim().length < 6) {
    return { ok: false, error: 'New passcode must be at least 6 characters.' };
  }
  const valid = await verifyAdminPasscode(currentPasscode);
  if (!valid) {
    return { ok: false, error: 'Current passcode is incorrect.' };
  }
  const nextHash = await sha256Hex(newPasscode.trim());
  localStorage.setItem(PASSCODE_HASH_KEY, nextHash);
  return { ok: true };
}

export function lockAdminSession(): void {
  sessionStorage.removeItem(SESSION_KEY);
}

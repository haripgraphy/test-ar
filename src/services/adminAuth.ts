// Admin access for a static site (GitHub Pages has no server):
//
// * The real protection is a GitHub fine-grained token with write access to the repo.
//   Without one, nobody can change the catalog, whatever they do in the browser.
// * The shared admin passkey is stored only as a salted PBKDF2 hash in
//   public/data/admin.json, so every admin uses the same passkey on every device.
// * On a remembered device the token is kept encrypted (AES-GCM) with a key derived
//   from the passkey, so after the first sign-in admins only type the passkey.
import { ADMIN_FILE_PATH, REPO_LABEL } from '../config';
import { commitToRepo, readRepoText, verifyToken } from './githubRepo';

const VAULT_KEY = 'product_space_admin_vault_v2';
const SESSION_TOKEN_KEY = 'product_space_admin_token_v2';
const ITERATIONS = 310_000;
export const MIN_PASSKEY_LENGTH = 8;

interface AdminFile {
  version: 1;
  algorithm: 'PBKDF2-SHA256';
  iterations: number;
  salt: string;
  hash: string;
  updated_at: string;
}

interface Vault {
  v: 2;
  repo: string;
  salt: string;
  iv: string;
  data: string;
}

export type AuthResult =
  | { ok: true }
  | { ok: false; error: string; needsSetup?: boolean; needsToken?: boolean };

// Legacy per-browser passcode from the first version.
localStorage.removeItem('product_space_admin_hash_v1');
sessionStorage.removeItem('product_space_admin_session_v1');
sessionStorage.removeItem('product_space_gh_token_session');

const b64 = (buf: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(buf instanceof Uint8Array ? buf : new Uint8Array(buf))));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const randomBytes = (n: number) => crypto.getRandomValues(new Uint8Array(n));

function requireCrypto() {
  if (!window.crypto?.subtle) {
    throw new Error('The admin portal needs a secure (https) connection.');
  }
}

async function passkeyMaterial(passkey: string): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', new TextEncoder().encode(passkey), 'PBKDF2', false, [
    'deriveBits',
    'deriveKey',
  ]);
}

async function hashPasskey(passkey: string, salt: Uint8Array, iterations: number): Promise<string> {
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations },
    await passkeyMaterial(passkey),
    256
  );
  return b64(bits);
}

async function vaultKey(passkey: string, salt: Uint8Array): Promise<CryptoKey> {
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations: ITERATIONS },
    await passkeyMaterial(passkey),
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

function sameString(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function readAdminFile(token: string): Promise<AdminFile | null> {
  const text = await readRepoText(token, ADMIN_FILE_PATH);
  if (!text) return null;
  try {
    const parsed = JSON.parse(text) as AdminFile;
    return parsed.hash && parsed.salt ? parsed : null;
  } catch {
    return null;
  }
}

async function passkeyMatches(passkey: string, file: AdminFile): Promise<boolean> {
  const candidate = await hashPasskey(passkey, unb64(file.salt), file.iterations || ITERATIONS);
  return sameString(candidate, file.hash);
}

async function buildAdminFile(passkey: string): Promise<string> {
  const salt = randomBytes(16);
  const file: AdminFile = {
    version: 1,
    algorithm: 'PBKDF2-SHA256',
    iterations: ITERATIONS,
    salt: b64(salt),
    hash: await hashPasskey(passkey, salt, ITERATIONS),
    updated_at: new Date().toISOString(),
  };
  return `${JSON.stringify(file, null, 2)}\n`;
}

async function saveVault(passkey: string, token: string): Promise<void> {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const data = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    await vaultKey(passkey, salt),
    new TextEncoder().encode(token)
  );
  const vault: Vault = { v: 2, repo: REPO_LABEL, salt: b64(salt), iv: b64(iv), data: b64(data) };
  localStorage.setItem(VAULT_KEY, JSON.stringify(vault));
}

function readVault(): Vault | null {
  try {
    const vault = JSON.parse(localStorage.getItem(VAULT_KEY) || 'null') as Vault | null;
    return vault && vault.v === 2 && vault.repo === REPO_LABEL ? vault : null;
  } catch {
    return null;
  }
}

async function openVault(passkey: string, vault: Vault): Promise<string | null> {
  try {
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: unb64(vault.iv) as BufferSource },
      await vaultKey(passkey, unb64(vault.salt)),
      unb64(vault.data) as BufferSource
    );
    return new TextDecoder().decode(plain);
  } catch {
    return null;
  }
}

const errorText = (err: unknown) => (err instanceof Error ? err.message : 'Something went wrong.');

// ---------- Session ----------

export function getAdminToken(): string {
  return sessionStorage.getItem(SESSION_TOKEN_KEY) || '';
}

export function isAdminAuthenticated(): boolean {
  return Boolean(getAdminToken());
}

export function lockAdminSession(): void {
  sessionStorage.removeItem(SESSION_TOKEN_KEY);
}

export function isDeviceRemembered(): boolean {
  return Boolean(readVault());
}

export function forgetThisDevice(): void {
  localStorage.removeItem(VAULT_KEY);
}

function startSession(token: string) {
  sessionStorage.setItem(SESSION_TOKEN_KEY, token);
}

// ---------- Sign-in flows ----------

/** Remembered device: passkey only. */
export async function unlockWithPasskey(passkey: string): Promise<AuthResult> {
  try {
    requireCrypto();
    const vault = readVault();
    if (!vault) return { ok: false, error: 'This device is not remembered.', needsToken: true };
    const token = await openVault(passkey.trim(), vault);
    if (!token) return { ok: false, error: 'Incorrect passkey.' };

    let file: AdminFile | null;
    try {
      file = await readAdminFile(token);
    } catch (err) {
      forgetThisDevice();
      return { ok: false, error: `${errorText(err)} Enter a new GitHub token.`, needsToken: true };
    }
    if (!file || !(await passkeyMatches(passkey.trim(), file))) {
      forgetThisDevice();
      return {
        ok: false,
        error: 'The admin passkey was changed by another admin. Sign in again with the new passkey and your GitHub token.',
        needsToken: true,
      };
    }
    startSession(token);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorText(err) };
  }
}

/** New device: passkey + GitHub token. */
export async function unlockWithToken(passkey: string, token: string, remember: boolean): Promise<AuthResult> {
  try {
    requireCrypto();
    const cleanToken = token.trim();
    await verifyToken(cleanToken);
    const file = await readAdminFile(cleanToken);
    if (!file) {
      return { ok: false, error: 'No admin passkey has been created yet.', needsSetup: true };
    }
    if (!(await passkeyMatches(passkey.trim(), file))) {
      return { ok: false, error: 'Incorrect passkey.' };
    }
    if (remember) await saveVault(passkey.trim(), cleanToken);
    startSession(cleanToken);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorText(err) };
  }
}

/** First-time setup: creates public/data/admin.json in the repo. */
export async function createAdminPasskey(passkey: string, token: string, remember: boolean): Promise<AuthResult> {
  try {
    requireCrypto();
    const cleanPass = passkey.trim();
    const cleanToken = token.trim();
    if (cleanPass.length < MIN_PASSKEY_LENGTH) {
      return { ok: false, error: `The passkey must be at least ${MIN_PASSKEY_LENGTH} characters.` };
    }
    await verifyToken(cleanToken);
    if (await readAdminFile(cleanToken)) {
      return { ok: false, error: 'An admin passkey already exists. Sign in with it instead.' };
    }
    const content = await buildAdminFile(cleanPass);
    await commitToRepo(cleanToken, {
      message: 'admin: create admin passkey',
      prepare: async () => ({ files: [{ path: ADMIN_FILE_PATH, content }] }),
    });
    if (remember) await saveVault(cleanPass, cleanToken);
    startSession(cleanToken);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorText(err) };
  }
}

/** Changes the shared passkey for every admin. */
export async function changeAdminPasskey(currentPasskey: string, newPasskey: string): Promise<AuthResult> {
  try {
    requireCrypto();
    const token = getAdminToken();
    if (!token) return { ok: false, error: 'Your session has ended. Unlock the admin portal again.' };
    const next = newPasskey.trim();
    if (next.length < MIN_PASSKEY_LENGTH) {
      return { ok: false, error: `The new passkey must be at least ${MIN_PASSKEY_LENGTH} characters.` };
    }
    const file = await readAdminFile(token);
    if (!file || !(await passkeyMatches(currentPasskey.trim(), file))) {
      return { ok: false, error: 'The current passkey is incorrect.' };
    }
    const content = await buildAdminFile(next);
    await commitToRepo(token, {
      message: 'admin: change admin passkey',
      prepare: async () => ({ files: [{ path: ADMIN_FILE_PATH, content }] }),
    });
    if (readVault()) await saveVault(next, token);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorText(err) };
  }
}

import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  Box,
  ExternalLink,
  KeyRound,
  Lock,
  Plus,
  Settings,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { BrandMark } from './BrandMark';
import {
  MIN_PASSKEY_LENGTH,
  createAdminPasskey,
  isAdminAuthenticated,
  isDeviceRemembered,
  lockAdminSession,
  unlockWithPasskey,
  unlockWithToken,
  type AuthResult,
} from '../services/adminAuth';
import { REPO_LABEL } from '../config';

interface AdminLayoutProps {
  children: ReactNode;
}

type GateMode = 'passkey' | 'token' | 'setup';

const inputClass =
  'w-full rounded-md border border-[#E5E5E2] bg-[#F6F6F3] py-2.5 px-3 text-sm text-[#202124] focus:border-[#3478F6] focus:bg-white focus:outline-none';

const LOCK_EVENT = 'product-space-admin-lock';

/**
 * Wraps every admin route. The page inside is only mounted after an admin
 * unlocks, so pages can load data from GitHub straight away.
 */
export function AdminGate({ children }: AdminLayoutProps) {
  const [unlocked, setUnlocked] = useState<boolean>(() => isAdminAuthenticated());
  const [mode, setMode] = useState<GateMode>(() => (isDeviceRemembered() ? 'passkey' : 'token'));
  const [passkey, setPasskey] = useState('');
  const [confirmPasskey, setConfirmPasskey] = useState('');
  const [token, setToken] = useState('');
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState('');
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    const onLock = () => {
      setMode(isDeviceRemembered() ? 'passkey' : 'token');
      setUnlocked(false);
    };
    window.addEventListener(LOCK_EVENT, onLock);
    return () => window.removeEventListener(LOCK_EVENT, onLock);
  }, []);

  const handleUnlock = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (mode === 'setup' && passkey !== confirmPasskey) {
      setError('The two passkeys do not match.');
      return;
    }
    setVerifying(true);
    let result: AuthResult;
    if (mode === 'passkey') result = await unlockWithPasskey(passkey);
    else if (mode === 'token') result = await unlockWithToken(passkey, token, remember);
    else result = await createAdminPasskey(passkey, token, remember);
    setVerifying(false);

    if (result.ok) {
      setUnlocked(true);
      setPasskey('');
      setConfirmPasskey('');
      setToken('');
      return;
    }
    setError(result.error);
    if (result.needsSetup) {
      setMode('setup');
      setError('No admin passkey exists yet. Choose one below to create it for all admins.');
    } else if (result.needsToken) {
      setMode('token');
    }
  };

  if (!unlocked) {
    const title =
      mode === 'setup' ? 'Create the Admin Passkey' : 'Restricted Studio Access';
    const intro =
      mode === 'passkey'
        ? 'Enter the admin passkey to manage 3D products.'
        : mode === 'token'
        ? `Enter the admin passkey and a GitHub token with write access to ${REPO_LABEL}. You only need the token once per device.`
        : `This passkey is shared by all admins. It is saved (as a secure hash) in ${REPO_LABEL}.`;

    return (
      <div className="min-h-screen bg-[#F6F6F3] flex flex-col items-center justify-center px-4 py-10">
        <div className="w-full max-w-md rounded-lg border border-[#E5E5E2] bg-white p-6 sm:p-8 shadow-sm">
          <div className="flex items-center justify-between">
            <BrandMark />
            <span className="inline-flex items-center gap-1 rounded border border-[#E5E5E2] bg-[#F6F6F3] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#777777]">
              <Lock className="w-3 h-3" />
              Admin Portal
            </span>
          </div>

          <h1 className="mt-6 text-xl font-semibold text-[#202124]">{title}</h1>
          <p className="mt-1.5 text-xs leading-relaxed text-[#777777]">{intro}</p>

          <form onSubmit={handleUnlock} className="mt-5 space-y-4">
            <div>
              <label htmlFor="admin-passkey" className="block text-xs font-medium text-[#202124]">
                {mode === 'setup' ? `New Admin Passkey (min ${MIN_PASSKEY_LENGTH} characters)` : 'Admin Passkey'}
              </label>
              <div className="relative mt-1.5">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777777]" />
                <input
                  id="admin-passkey"
                  type="password"
                  value={passkey}
                  onChange={(e) => setPasskey(e.target.value)}
                  placeholder="Enter admin passkey"
                  autoComplete={mode === 'setup' ? 'new-password' : 'current-password'}
                  autoFocus
                  required
                  minLength={mode === 'setup' ? MIN_PASSKEY_LENGTH : undefined}
                  className={`${inputClass} pl-9`}
                />
              </div>
            </div>

            {mode === 'setup' && (
              <div>
                <label htmlFor="admin-passkey-confirm" className="block text-xs font-medium text-[#202124]">
                  Confirm Passkey
                </label>
                <input
                  id="admin-passkey-confirm"
                  type="password"
                  value={confirmPasskey}
                  onChange={(e) => setConfirmPasskey(e.target.value)}
                  autoComplete="new-password"
                  required
                  className={`mt-1.5 ${inputClass}`}
                />
              </div>
            )}

            {mode !== 'passkey' && (
              <>
                <div>
                  <label htmlFor="admin-token" className="block text-xs font-medium text-[#202124]">
                    GitHub Token
                  </label>
                  <input
                    id="admin-token"
                    type="password"
                    value={token}
                    onChange={(e) => setToken(e.target.value)}
                    placeholder="github_pat_…"
                    autoComplete="off"
                    required
                    className={`mt-1.5 ${inputClass} font-mono text-xs`}
                  />
                  <p className="mt-1.5 text-[11px] leading-relaxed text-[#777777]">
                    Fine-grained token for <strong className="text-[#202124]">{REPO_LABEL}</strong> with{' '}
                    <em>Contents: Read and write</em> (and <em>Actions: Read</em> to see deploy status).{' '}
                    <a
                      href="https://github.com/settings/personal-access-tokens/new"
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-[#3478F6] hover:underline"
                    >
                      Create one on GitHub
                    </a>
                  </p>
                </div>

                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-[#E5E5E2] accent-[#3478F6]"
                  />
                  <span className="text-xs leading-relaxed text-[#202124]">
                    Remember this device. The token is stored encrypted with the passkey, so next time you only need the passkey. Don't use this on shared computers.
                  </span>
                </label>
              </>
            )}

            {error && <p className="text-xs text-red-600">{error}</p>}

            <button
              type="submit"
              disabled={verifying}
              className="w-full rounded-md bg-[#202124] px-4 py-2.5 text-xs font-semibold tracking-wide text-white hover:bg-[#333539] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {verifying
                ? 'Checking…'
                : mode === 'setup'
                ? 'Create Passkey & Unlock'
                : 'Unlock Admin Portal'}
            </button>
          </form>

          {mode === 'passkey' && (
            <button
              type="button"
              onClick={() => {
                setMode('token');
                setError('');
              }}
              className="mt-4 w-full text-center text-[11px] font-medium text-[#777777] hover:text-[#202124] cursor-pointer"
            >
              Sign in with a GitHub token instead
            </button>
          )}
          {mode === 'setup' && (
            <button
              type="button"
              onClick={() => {
                setMode('token');
                setError('');
              }}
              className="mt-4 w-full text-center text-[11px] font-medium text-[#777777] hover:text-[#202124] cursor-pointer"
            >
              Back to sign in
            </button>
          )}

          <div className="mt-5 border-t border-[#E5E5E2] pt-4 text-center">
            <Link to="/" className="text-xs font-medium text-[#777777] hover:text-[#202124]">
              Return to Public Client Showcase
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

export function AdminLayout({ children }: AdminLayoutProps) {
  const handleLock = () => {
    lockAdminSession();
    window.dispatchEvent(new Event(LOCK_EVENT));
  };

  return (
    <div className="min-h-screen bg-[#F6F6F3] text-[#202124] flex flex-col">
      {/* Screen 01 Admin Header */}
      <header className="sticky top-0 z-30 border-b border-[#E5E5E2] bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Link to="/studio-admin" className="flex items-center gap-2.5">
              <BrandMark />
              <span className="hidden sm:inline-flex items-center gap-1 rounded border border-[#E5E5E2] bg-[#F6F6F3] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#777777]">
                <ShieldCheck className="w-3 h-3 text-[#3478F6]" />
                Admin
              </span>
            </Link>

            <nav className="hidden md:flex items-center gap-1" aria-label="Admin navigation">
              <NavLink
                to="/studio-admin"
                end
                className={({ isActive }) =>
                  `inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-[#202124] text-white'
                      : 'text-[#777777] hover:bg-[#F6F6F3] hover:text-[#202124]'
                  }`
                }
              >
                <Box className="w-3.5 h-3.5" />
                <span>Products</span>
              </NavLink>

              <NavLink
                to="/studio-admin/upload"
                className={({ isActive }) =>
                  `inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-[#202124] text-white'
                      : 'text-[#777777] hover:bg-[#F6F6F3] hover:text-[#202124]'
                  }`
                }
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Upload Product</span>
              </NavLink>

              <NavLink
                to="/studio-admin/settings"
                className={({ isActive }) =>
                  `inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-[#202124] text-white'
                      : 'text-[#777777] hover:bg-[#F6F6F3] hover:text-[#202124]'
                  }`
                }
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Settings</span>
              </NavLink>
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/"
              target="_blank"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-md border border-[#E5E5E2] bg-white px-3 py-1.5 text-xs font-medium text-[#202124] hover:bg-[#F6F6F3] transition-colors"
            >
              <span>Client Site</span>
              <ExternalLink className="w-3 h-3 text-[#777777]" />
            </Link>

            <div className="hidden lg:inline-flex items-center gap-1.5 rounded-md border border-[#E5E5E2] bg-[#F6F6F3] px-2.5 py-1.5 text-xs text-[#202124]">
              <UserCheck className="w-3.5 h-3.5 text-[#3478F6]" />
              <span className="font-medium">Studio Admin</span>
            </div>

            <button
              type="button"
              onClick={handleLock}
              title="Lock Admin Portal"
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E5E2] bg-white px-2.5 py-1.5 text-xs font-medium text-[#777777] hover:bg-[#F6F6F3] hover:text-[#202124] transition-colors cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Lock</span>
            </button>
          </div>
        </div>

        {/* Mobile Admin Subnav */}
        <div className="flex md:hidden border-t border-[#E5E5E2] px-4 py-2 gap-1 overflow-x-auto bg-[#F6F6F3]">
          <NavLink
            to="/studio-admin"
            end
            className={({ isActive }) =>
              `shrink-0 rounded-md px-3 py-1.5 text-xs font-medium ${
                isActive ? 'bg-[#202124] text-white' : 'bg-white text-[#777777] border border-[#E5E5E2]'
              }`
            }
          >
            Products
          </NavLink>
          <NavLink
            to="/studio-admin/upload"
            className={({ isActive }) =>
              `shrink-0 rounded-md px-3 py-1.5 text-xs font-medium ${
                isActive ? 'bg-[#202124] text-white' : 'bg-white text-[#777777] border border-[#E5E5E2]'
              }`
            }
          >
            Upload Product
          </NavLink>
          <NavLink
            to="/studio-admin/settings"
            className={({ isActive }) =>
              `shrink-0 rounded-md px-3 py-1.5 text-xs font-medium ${
                isActive ? 'bg-[#202124] text-white' : 'bg-white text-[#777777] border border-[#E5E5E2]'
              }`
            }
          >
            Settings
          </NavLink>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>
    </div>
  );
}

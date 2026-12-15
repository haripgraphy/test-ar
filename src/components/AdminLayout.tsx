import { useState, type FormEvent, type ReactNode } from 'react';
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
  DEFAULT_ADMIN_PASSCODE,
  isAdminAuthenticated,
  isUsingDefaultPasscode,
  lockAdminSession,
  verifyAdminPasscode,
} from '../services/adminAuth';

interface AdminLayoutProps {
  children: ReactNode;
}

export function AdminLayout({ children }: AdminLayoutProps) {
  const [unlocked, setUnlocked] = useState<boolean>(() => isAdminAuthenticated());
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState('');
  const [verifying, setVerifying] = useState(false);

  const handleUnlock = async (e: FormEvent) => {
    e.preventDefault();
    setVerifying(true);
    setError('');
    const ok = await verifyAdminPasscode(passcode);
    setVerifying(false);
    if (ok) {
      setUnlocked(true);
      setPasscode('');
    } else {
      setError('Invalid admin passcode. Please try again.');
    }
  };

  const handleLock = () => {
    lockAdminSession();
    setUnlocked(false);
  };

  if (!unlocked) {
    return (
      <div className="min-h-screen bg-[#F6F6F3] flex flex-col items-center justify-center px-4">
        <div className="w-full max-w-md rounded-lg border border-[#E5E5E2] bg-white p-6 sm:p-8 shadow-sm">
          <div className="flex items-center justify-between">
            <BrandMark />
            <span className="inline-flex items-center gap-1 rounded border border-[#E5E5E2] bg-[#F6F6F3] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#777777]">
              <Lock className="w-3 h-3" />
              Admin Portal
            </span>
          </div>

          <h1 className="mt-6 text-xl font-semibold text-[#202124]">
            Restricted Studio Access
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-[#777777]">
            Enter the administrator passcode to manage 3D product models, physical dimensions, and client sharing links.
          </p>

          <form onSubmit={handleUnlock} className="mt-5 space-y-4">
            <div>
              <label htmlFor="admin-passcode" className="block text-xs font-medium text-[#202124]">
                Admin Passcode
              </label>
              <div className="relative mt-1.5">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777777]" />
                <input
                  id="admin-passcode"
                  type="password"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Enter admin passcode"
                  autoFocus
                  required
                  className="w-full rounded-md border border-[#E5E5E2] bg-[#F6F6F3] py-2.5 pl-9 pr-3 text-sm text-[#202124] focus:border-[#3478F6] focus:bg-white focus:outline-none"
                />
              </div>
              {error && <p className="mt-1.5 text-xs text-red-600">{error}</p>}
            </div>

            <button
              type="submit"
              disabled={verifying}
              className="w-full rounded-md bg-[#202124] px-4 py-2.5 text-xs font-semibold tracking-wide text-white hover:bg-[#333539] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {verifying ? 'Verifying…' : 'Unlock Admin Portal'}
            </button>
          </form>

          {isUsingDefaultPasscode() && (
            <div className="mt-5 rounded-md border border-[#E5E5E2] bg-[#F6F6F3] p-3 text-[11px] text-[#777777]">
              <span className="font-semibold text-[#202124]">First-time setup passcode:</span>{' '}
              <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[#202124] border border-[#E5E5E2]">
                {DEFAULT_ADMIN_PASSCODE}
              </code>{' '}
              — change this in Settings after signing in.
            </div>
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

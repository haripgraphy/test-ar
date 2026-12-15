import { useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  CloudUpload,
  Download,
  KeyRound,
  RotateCcw,
  Save,
} from 'lucide-react';
import type { AppSettings, DimensionUnit } from '../types/product';
import {
  fetchProducts,
  getAppSettings,
  resetDemoCatalog,
  saveAppSettings,
  writeLocalCatalog,
} from '../services/productApi';
import { updateAdminPasscode } from '../services/adminAuth';
import {
  getSessionGithubToken,
  setSessionGithubToken,
  syncCatalogToGitHub,
} from '../services/githubSync';
import { AdminLayout } from '../components/AdminLayout';
import { ConfirmDialog } from '../components/ConfirmDialog';

export function AdminSettingsPage() {
  const [settings, setSettings] = useState<AppSettings>(() => getAppSettings());
  const [ghToken, setGhToken] = useState<string>(() => getSessionGithubToken());
  const [settingsSaved, setSettingsSaved] = useState(false);

  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [passMessage, setPassMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const [syncing, setSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState('');
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  const handleSaveSettings = (e: FormEvent) => {
    e.preventDefault();
    saveAppSettings(settings);
    setSessionGithubToken(ghToken);
    setSettingsSaved(true);
    setTimeout(() => setSettingsSaved(false), 2500);
  };

  const handlePasscodeChange = async (e: FormEvent) => {
    e.preventDefault();
    const res = await updateAdminPasscode(currentPass, newPass);
    if (res.ok) {
      setPassMessage({ ok: true, text: 'Admin passcode updated successfully.' });
      setCurrentPass('');
      setNewPass('');
    } else {
      setPassMessage({ ok: false, text: res.error || 'Could not update passcode.' });
    }
  };

  const handleSyncToGitHub = async () => {
    if (!settings.githubOwner || !settings.githubRepo || !ghToken.trim()) {
      setSyncStatus('Enter GitHub Owner, Repository, and Personal Access Token first.');
      return;
    }
    setSyncing(true);
    setSyncStatus('Preparing catalog and assets…');
    try {
      saveAppSettings(settings);
      setSessionGithubToken(ghToken);
      const products = await fetchProducts();
      const updated = await syncCatalogToGitHub(
        products,
        {
          owner: settings.githubOwner.trim(),
          repo: settings.githubRepo.trim(),
          branch: settings.githubBranch.trim() || 'main',
          token: ghToken.trim(),
        },
        setSyncStatus
      );
      writeLocalCatalog(updated);
      setSyncStatus(
        'Successfully committed 3D assets and products.json to GitHub! GitHub Pages will deploy the updated client links shortly.'
      );
    } catch (err) {
      setSyncStatus(err instanceof Error ? err.message : 'GitHub sync failed.');
    } finally {
      setSyncing(false);
    }
  };

  const handleExportCatalog = async () => {
    const products = await fetchProducts();
    const blob = new Blob([JSON.stringify(products, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'products.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleResetDemo = async () => {
    await resetDemoCatalog();
    setResetConfirmOpen(false);
    setSyncStatus('Catalog restored to the 4 initial demonstration products.');
  };

  return (
    <AdminLayout>
      <div className="max-w-3xl space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#202124]">
            Studio Settings
          </h1>
          <p className="mt-1 text-sm text-[#777777]">
            Configure default units, secret admin passcode, and GitHub repository publishing.
          </p>
        </div>

        {/* General & GitHub Sync Settings */}
        <form
          onSubmit={handleSaveSettings}
          className="rounded-lg border border-[#E5E5E2] bg-white p-5 sm:p-6 space-y-5"
        >
          <h2 className="text-sm font-semibold text-[#202124]">
            Workspace &amp; GitHub Publishing
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="company-name" className="block text-xs font-medium text-[#202124]">
                Studio / Brand Name
              </label>
              <input
                id="company-name"
                type="text"
                value={settings.companyName}
                onChange={(e) => setSettings({ ...settings, companyName: e.target.value })}
                className="mt-1 w-full rounded-md border border-[#E5E5E2] bg-[#F6F6F3] px-3 py-2 text-sm text-[#202124] focus:border-[#3478F6] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="default-unit" className="block text-xs font-medium text-[#202124]">
                Default Dimension Unit
              </label>
              <select
                id="default-unit"
                value={settings.defaultUnit}
                onChange={(e) =>
                  setSettings({ ...settings, defaultUnit: e.target.value as DimensionUnit })
                }
                className="mt-1 w-full rounded-md border border-[#E5E5E2] bg-[#F6F6F3] px-3 py-2 text-sm text-[#202124] focus:border-[#3478F6] focus:bg-white focus:outline-none"
              >
                <option value="cm">Centimetres (cm)</option>
                <option value="mm">Millimetres (mm)</option>
                <option value="m">Metres (m)</option>
              </select>
            </div>
          </div>

          <div className="border-t border-[#E5E5E2] pt-4 space-y-3">
            <div>
              <h3 className="text-xs font-semibold text-[#202124]">
                GitHub Repository Sync (Publish Uploads to Live Website)
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#777777]">
                Connect your GitHub repository with a Fine-Grained Personal Access Token (<code>Contents: Read &amp; Write</code>) so 3D models uploaded in this portal commit directly to <code>public/models/</code> and <code>public/data/products.json</code> for client smartphones. The token is held only in your current browser session.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="gh-owner" className="block text-xs font-medium text-[#202124]">
                  GitHub Owner
                </label>
                <input
                  id="gh-owner"
                  type="text"
                  value={settings.githubOwner}
                  onChange={(e) => setSettings({ ...settings, githubOwner: e.target.value })}
                  placeholder="username"
                  className="mt-1 w-full rounded-md border border-[#E5E5E2] bg-[#F6F6F3] px-3 py-2 text-xs text-[#202124]"
                />
              </div>
              <div>
                <label htmlFor="gh-repo" className="block text-xs font-medium text-[#202124]">
                  Repository Name
                </label>
                <input
                  id="gh-repo"
                  type="text"
                  value={settings.githubRepo}
                  onChange={(e) => setSettings({ ...settings, githubRepo: e.target.value })}
                  placeholder="product-space"
                  className="mt-1 w-full rounded-md border border-[#E5E5E2] bg-[#F6F6F3] px-3 py-2 text-xs text-[#202124]"
                />
              </div>
              <div>
                <label htmlFor="gh-branch" className="block text-xs font-medium text-[#202124]">
                  Branch
                </label>
                <input
                  id="gh-branch"
                  type="text"
                  value={settings.githubBranch}
                  onChange={(e) => setSettings({ ...settings, githubBranch: e.target.value })}
                  placeholder="main"
                  className="mt-1 w-full rounded-md border border-[#E5E5E2] bg-[#F6F6F3] px-3 py-2 text-xs text-[#202124]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="gh-token" className="block text-xs font-medium text-[#202124]">
                Personal Access Token (Session Only)
              </label>
              <input
                id="gh-token"
                type="password"
                value={ghToken}
                onChange={(e) => setGhToken(e.target.value)}
                placeholder="github_pat_..."
                className="mt-1 w-full rounded-md border border-[#E5E5E2] bg-[#F6F6F3] px-3 py-2 text-xs text-[#202124]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-md bg-[#202124] px-4 py-2 text-xs font-semibold text-white hover:bg-[#333539] cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Settings</span>
              </button>

              <button
                type="button"
                disabled={syncing}
                onClick={handleSyncToGitHub}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#3478F6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2567E3] disabled:opacity-50 cursor-pointer"
              >
                <CloudUpload className="w-3.5 h-3.5" />
                <span>{syncing ? 'Publishing to GitHub…' : 'Publish Catalog & 3D Assets to GitHub'}</span>
              </button>

              {settingsSaved && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Saved
                </span>
              )}
            </div>

            {syncStatus && (
              <p className="rounded-md border border-[#E5E5E2] bg-[#F6F6F3] p-3 text-xs text-[#202124]">
                {syncStatus}
              </p>
            )}
          </div>
        </form>

        {/* Secret Admin Passcode */}
        <form
          onSubmit={handlePasscodeChange}
          className="rounded-lg border border-[#E5E5E2] bg-white p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#3478F6]" />
            <h2 className="text-sm font-semibold text-[#202124]">Secret Portal Passcode</h2>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="curr-pass" className="block text-xs font-medium text-[#202124]">
                Current Passcode
              </label>
              <input
                id="curr-pass"
                type="password"
                required
                value={currentPass}
                onChange={(e) => setCurrentPass(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#E5E5E2] bg-[#F6F6F3] px-3 py-2 text-xs text-[#202124]"
              />
            </div>
            <div>
              <label htmlFor="new-pass" className="block text-xs font-medium text-[#202124]">
                New Passcode (min 6 chars)
              </label>
              <input
                id="new-pass"
                type="password"
                required
                minLength={6}
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#E5E5E2] bg-[#F6F6F3] px-3 py-2 text-xs text-[#202124]"
              />
            </div>
          </div>

          {passMessage && (
            <p className={`text-xs ${passMessage.ok ? 'text-emerald-700' : 'text-red-600'}`}>
              {passMessage.text}
            </p>
          )}

          <button
            type="submit"
            className="rounded-md border border-[#E5E5E2] bg-white px-4 py-2 text-xs font-semibold text-[#202124] hover:bg-[#F6F6F3] cursor-pointer"
          >
            Update Passcode
          </button>
        </form>

        {/* Catalog Backup & Reset */}
        <section className="rounded-lg border border-[#E5E5E2] bg-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-[#202124]">Catalog Data Tools</h2>
            <p className="mt-1 text-xs text-[#777777]">
              Export your catalog JSON metadata or restore the 4 initial demonstration products.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportCatalog}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E5E2] bg-white px-3 py-2 text-xs font-medium text-[#202124] hover:bg-[#F6F6F3] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export JSON</span>
            </button>
            <button
              type="button"
              onClick={() => setResetConfirmOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Demo Data</span>
            </button>
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={resetConfirmOpen}
        title="Reset Catalog to Demo Products"
        message="This will remove locally uploaded custom products in this browser and restore the 4 initial demonstration products."
        confirmLabel="Reset Catalog"
        destructive
        onCancel={() => setResetConfirmOpen(false)}
        onConfirm={handleResetDemo}
      />
    </AdminLayout>
  );
}

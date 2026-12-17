import { useState, type FormEvent } from 'react';
import { CheckCircle2, Download, ExternalLink, KeyRound, MonitorX, Save, Database } from 'lucide-react';
import type { AppSettings, DimensionUnit } from '../types/product';
import { fetchProducts, getAppSettings, saveAppSettings } from '../services/productApi';
import {
  MIN_PASSKEY_LENGTH,
  changeAdminPasskey,
  forgetThisDevice,
  isDeviceRemembered,
} from '../services/adminAuth';
import { REPO, REPO_LABEL } from '../config';
import { AdminLayout } from '../components/AdminLayout';
import { DeployStatusBanner } from '../components/DeployStatusBanner';

const fieldClass =
  'mt-1 w-full rounded-md border border-[#E5E5E2] bg-[#F6F6F3] px-3 py-2 text-xs text-[#202124] focus:border-[#3478F6] focus:bg-white focus:outline-none';

export function AdminSettingsPage() {
  const [settings, setSettings] = useState<AppSettings>(() => getAppSettings());
  const [settingsSaved, setSettingsSaved] = useState(false);

  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [passBusy, setPassBusy] = useState(false);
  const [passMessage, setPassMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [passSavedKey, setPassSavedKey] = useState(0);

  const [remembered, setRemembered] = useState(() => isDeviceRemembered());

  const handleSaveSettings = (e: FormEvent) => {
    e.preventDefault();
    saveAppSettings(settings);
    setSettingsSaved(true);
    setTimeout(() => setSettingsSaved(false), 2500);
  };

  const handlePasscodeChange = async (e: FormEvent) => {
    e.preventDefault();
    setPassMessage(null);
    if (newPass !== confirmPass) {
      setPassMessage({ ok: false, text: 'The new passkeys do not match.' });
      return;
    }
    setPassBusy(true);
    const res = await changeAdminPasskey(currentPass, newPass);
    setPassBusy(false);
    if (res.ok) {
      setPassMessage({
        ok: true,
        text: 'Passkey changed for all admins. Other admins will be asked for the new passkey next time they unlock.',
      });
      setCurrentPass('');
      setNewPass('');
      setConfirmPass('');
      setPassSavedKey(Date.now());
    } else {
      setPassMessage({ ok: false, text: res.error });
    }
  };

  const handleForgetDevice = () => {
    forgetThisDevice();
    setRemembered(false);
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

  return (
    <AdminLayout>
      <div className="max-w-3xl space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#202124]">Studio Settings</h1>
          <p className="mt-1 text-sm text-[#777777]">
            Where products are stored, the shared admin passkey, and this device.
          </p>
        </div>

        {/* Storage */}
        <section className="rounded-lg border border-[#E5E5E2] bg-white p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-[#3478F6]" />
            <h2 className="text-sm font-semibold text-[#202124]">Permanent Storage</h2>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[#777777]">
            Every upload, edit and delete is saved straight away as a commit to{' '}
            <a
              href={`https://github.com/${REPO_LABEL}/tree/${REPO.branch}/public`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-0.5 font-semibold text-[#3478F6] hover:underline"
            >
              {REPO_LABEL} ({REPO.branch})
              <ExternalLink className="w-3 h-3" />
            </a>
            . Files stay there until an admin deletes or replaces them. The public website updates about 1–2
            minutes after each change.
          </p>
          <DeployStatusBanner refreshKey={passSavedKey} />
        </section>

        {/* Passkey */}
        <form
          onSubmit={handlePasscodeChange}
          className="rounded-lg border border-[#E5E5E2] bg-white p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#3478F6]" />
            <h2 className="text-sm font-semibold text-[#202124]">Change Admin Passkey</h2>
          </div>
          <p className="text-xs text-[#777777]">This changes the passkey for every admin.</p>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="curr-pass" className="block text-xs font-medium text-[#202124]">
                Current Passkey
              </label>
              <input
                id="curr-pass"
                type="password"
                required
                autoComplete="current-password"
                value={currentPass}
                onChange={(e) => setCurrentPass(e.target.value)}
                className={fieldClass}
              />
            </div>
            <div>
              <label htmlFor="new-pass" className="block text-xs font-medium text-[#202124]">
                New Passkey (min {MIN_PASSKEY_LENGTH})
              </label>
              <input
                id="new-pass"
                type="password"
                required
                minLength={MIN_PASSKEY_LENGTH}
                autoComplete="new-password"
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                className={fieldClass}
              />
            </div>
            <div>
              <label htmlFor="confirm-pass" className="block text-xs font-medium text-[#202124]">
                Confirm New Passkey
              </label>
              <input
                id="confirm-pass"
                type="password"
                required
                autoComplete="new-password"
                value={confirmPass}
                onChange={(e) => setConfirmPass(e.target.value)}
                className={fieldClass}
              />
            </div>
          </div>

          {passMessage && (
            <p className={`text-xs ${passMessage.ok ? 'text-emerald-700' : 'text-red-600'}`}>{passMessage.text}</p>
          )}

          <button
            type="submit"
            disabled={passBusy}
            className="rounded-md border border-[#E5E5E2] bg-white px-4 py-2 text-xs font-semibold text-[#202124] hover:bg-[#F6F6F3] disabled:opacity-50 cursor-pointer"
          >
            {passBusy ? 'Saving…' : 'Change Passkey'}
          </button>
        </form>

        {/* This device */}
        <section className="rounded-lg border border-[#E5E5E2] bg-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <MonitorX className="w-4 h-4 text-[#3478F6]" />
              <h2 className="text-sm font-semibold text-[#202124]">This Device</h2>
            </div>
            <p className="mt-1 text-xs text-[#777777]">
              {remembered
                ? 'This device remembers your GitHub token (encrypted with the passkey).'
                : 'This device does not store your GitHub token. You will need it next time you sign in.'}
            </p>
          </div>
          {remembered && (
            <button
              type="button"
              onClick={handleForgetDevice}
              className="shrink-0 rounded-md border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 cursor-pointer"
            >
              Forget This Device
            </button>
          )}
        </section>

        {/* Local preferences */}
        <form
          onSubmit={handleSaveSettings}
          className="rounded-lg border border-[#E5E5E2] bg-white p-5 sm:p-6 space-y-4"
        >
          <div>
            <h2 className="text-sm font-semibold text-[#202124]">Upload Preferences</h2>
            <p className="mt-1 text-xs text-[#777777]">Saved in this browser only.</p>
          </div>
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
                className={fieldClass}
              />
            </div>
            <div>
              <label htmlFor="default-unit" className="block text-xs font-medium text-[#202124]">
                Default Dimension Unit
              </label>
              <select
                id="default-unit"
                value={settings.defaultUnit}
                onChange={(e) => setSettings({ ...settings, defaultUnit: e.target.value as DimensionUnit })}
                className={fieldClass}
              >
                <option value="cm">Centimetres (cm)</option>
                <option value="mm">Millimetres (mm)</option>
                <option value="m">Metres (m)</option>
              </select>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-md bg-[#202124] px-4 py-2 text-xs font-semibold text-white hover:bg-[#333539] cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Preferences</span>
            </button>
            {settingsSaved && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Saved
              </span>
            )}
          </div>
        </form>

        {/* Backup */}
        <section className="rounded-lg border border-[#E5E5E2] bg-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-[#202124]">Catalog Backup</h2>
            <p className="mt-1 text-xs text-[#777777]">
              Download the catalog as JSON. The full history of every change is also kept in GitHub.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportCatalog}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[#E5E5E2] bg-white px-3 py-2 text-xs font-medium text-[#202124] hover:bg-[#F6F6F3] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export JSON</span>
          </button>
        </section>
      </div>
    </AdminLayout>
  );
}

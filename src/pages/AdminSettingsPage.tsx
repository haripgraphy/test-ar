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
  'mt-1.5 w-full rounded-[8px] border border-[#CCCCCC] bg-[#F5F5F5] px-3.5 py-2 text-xs text-[#131313] focus:border-[#131313] focus:bg-white focus:outline-none';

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
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#385eaa]">
            Configuration
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-[#131313]">
            Studio Settings
          </h1>
          <p className="mt-1 text-sm text-[#767676]">
            Where products are stored, the shared admin passkey, and this device.
          </p>
        </div>

        {/* Storage */}
        <section className="rounded-[18px] border border-[#DDDDDD] bg-white p-6 sm:p-7 leroc-card">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-[#385eaa]" />
            <h2 className="text-sm font-semibold uppercase tracking-[0.08em] text-[#131313]">
              Permanent Storage
            </h2>
          </div>
          <p className="mt-2.5 text-xs leading-relaxed text-[#767676]">
            Every upload, edit and delete is saved straight away as a commit to{' '}
            <a
              href={`https://github.com/${REPO_LABEL}/tree/${REPO.branch}/public`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-0.5 font-semibold text-[#385eaa] hover:underline"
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
          className="rounded-[18px] border border-[#DDDDDD] bg-white p-6 sm:p-7 space-y-4 leroc-card"
        >
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#385eaa]" />
            <h2 className="text-sm font-semibold uppercase tracking-[0.08em] text-[#131313]">
              Change Admin Passkey
            </h2>
          </div>
          <p className="text-xs text-[#767676]">This changes the passkey for every admin.</p>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="curr-pass" className="block text-xs font-semibold text-[#131313]">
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
              <label htmlFor="new-pass" className="block text-xs font-semibold text-[#131313]">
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
              <label htmlFor="confirm-pass" className="block text-xs font-semibold text-[#131313]">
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
            <p className={`text-xs font-medium ${passMessage.ok ? 'text-emerald-700' : 'text-[#d92d27]'}`}>
              {passMessage.text}
            </p>
          )}

          <button
            type="submit"
            disabled={passBusy}
            className="rounded-full border border-[#CCCCCC] bg-white px-5 py-2 text-xs font-semibold uppercase tracking-[0.06em] text-[#131313] hover:border-[#131313] hover:bg-[#F5F5F5] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {passBusy ? 'Saving…' : 'Change Passkey'}
          </button>
        </form>

        {/* This device */}
        <section className="rounded-[18px] border border-[#DDDDDD] bg-white p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4 leroc-card">
          <div>
            <div className="flex items-center gap-2">
              <MonitorX className="w-4 h-4 text-[#385eaa]" />
              <h2 className="text-sm font-semibold uppercase tracking-[0.08em] text-[#131313]">
                This Device
              </h2>
            </div>
            <p className="mt-1.5 text-xs text-[#767676]">
              {remembered
                ? 'This device remembers your GitHub token (encrypted with the passkey).'
                : 'This device does not store your GitHub token. You will need it next time you sign in.'}
            </p>
          </div>
          {remembered && (
            <button
              type="button"
              onClick={handleForgetDevice}
              className="shrink-0 rounded-full border border-[#d92d27]/30 bg-white px-4 py-2 text-xs font-semibold text-[#d92d27] hover:bg-[#d92d27]/10 transition-colors cursor-pointer"
            >
              Forget This Device
            </button>
          )}
        </section>

        {/* Local preferences */}
        <form
          onSubmit={handleSaveSettings}
          className="rounded-[18px] border border-[#DDDDDD] bg-white p-6 sm:p-7 space-y-4 leroc-card"
        >
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-[0.08em] text-[#131313]">
              Upload Preferences
            </h2>
            <p className="mt-1 text-xs text-[#767676]">Saved in this browser only.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="company-name" className="block text-xs font-semibold text-[#131313]">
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
              <label htmlFor="default-unit" className="block text-xs font-semibold text-[#131313]">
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
              className="inline-flex items-center gap-1.5 rounded-full bg-[#131313] px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.06em] text-white hover:bg-[#385eaa] transition-colors cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Preferences</span>
            </button>
            {settingsSaved && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Saved
              </span>
            )}
          </div>
        </form>

        {/* Backup */}
        <section className="rounded-[18px] border border-[#DDDDDD] bg-white p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4 leroc-card">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-[0.08em] text-[#131313]">
              Catalog Backup
            </h2>
            <p className="mt-1 text-xs text-[#767676]">
              Download the catalog as JSON. The full history of every change is also kept in GitHub.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportCatalog}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#CCCCCC] bg-white px-4 py-2 text-xs font-semibold text-[#131313] hover:border-[#131313] hover:bg-[#F5F5F5] transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export JSON</span>
          </button>
        </section>
      </div>
    </AdminLayout>
  );
}

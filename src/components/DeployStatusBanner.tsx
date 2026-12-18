import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, ExternalLink, Loader2 } from 'lucide-react';
import { getAdminToken } from '../services/adminAuth';
import { getDeployStatus, type DeployStatus } from '../services/githubRepo';

interface DeployStatusBannerProps {
  /** Change this value (e.g. after saving) to re-check immediately. */
  refreshKey?: number;
}

/** Shows whether the public website has picked up the latest admin changes. */
export function DeployStatusBanner({ refreshKey = 0 }: DeployStatusBannerProps) {
  const [status, setStatus] = useState<DeployStatus | null>(null);

  useEffect(() => {
    let active = true;
    let timer: number | undefined;
    // After a save, GitHub needs a few seconds to start the deploy run; until it
    // appears, the latest run is the previous one, so treat it as "deploying".
    const savedAt = refreshKey > 0 ? Date.now() - 5000 : 0;
    const check = async () => {
      const token = getAdminToken();
      if (!token) return;
      const next = await getDeployStatus(token);
      if (!active) return;
      const waitingForRun =
        Boolean(savedAt) &&
        (!next || new Date(next.startedAt).getTime() < savedAt) &&
        Date.now() - savedAt < 90_000;
      setStatus(waitingForRun ? { state: 'deploying', url: '', startedAt: '' } : next);
      if (waitingForRun || next?.state === 'deploying') {
        timer = window.setTimeout(check, 8000);
      }
    };
    check();
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [refreshKey]);

  if (!status) return null;

  const styles = {
    deploying: 'border-[#385eaa]/30 bg-[#385eaa]/5 text-[#131313]',
    live: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    failed: 'border-[#d92d27]/30 bg-[#d92d27]/10 text-[#d92d27]',
  }[status.state];

  return (
    <div className={`mt-5 flex items-center justify-between gap-3 rounded-[14px] border px-4 py-3 text-xs ${styles}`}>
      <span className="inline-flex items-center gap-2">
        {status.state === 'deploying' && <Loader2 className="h-4 w-4 animate-spin text-[#385eaa]" />}
        {status.state === 'live' && <CheckCircle2 className="h-4 w-4" />}
        {status.state === 'failed' && <AlertCircle className="h-4 w-4" />}
        {status.state === 'deploying' &&
          'Your changes are saved. The public website is updating and will show them in about 1–2 minutes.'}
        {status.state === 'live' && 'The public website is up to date with all saved changes.'}
        {status.state === 'failed' &&
          'Your changes are saved, but the last website update failed. Open the deploy log to see why.'}
      </span>
      {status.url && (
        <a
          href={status.url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex shrink-0 items-center gap-1 font-semibold hover:underline"
        >
          Deploy log
          <ExternalLink className="h-3 w-3" />
        </a>
      )}
    </div>
  );
}

import { AlertTriangle } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  destructive = true,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="w-full max-w-md rounded-[18px] border border-[#DDDDDD] bg-white p-6 sm:p-7 shadow-[0_24px_60px_rgba(0,0,0,0.22)]">
        <div className="flex items-start gap-3.5">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
              destructive ? 'bg-[#d92d27]/10 text-[#d92d27]' : 'bg-[#385eaa]/10 text-[#385eaa]'
            }`}
          >
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <h3 id="confirm-dialog-title" className="text-base font-semibold text-[#131313]">
              {title}
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[#767676]">{message}</p>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full border border-[#CCCCCC] bg-white px-5 py-2 text-xs font-semibold uppercase tracking-[0.06em] text-[#131313] hover:border-[#131313] hover:bg-[#F5F5F5] transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`rounded-full px-5 py-2 text-xs font-semibold uppercase tracking-[0.06em] text-white transition-colors cursor-pointer ${
              destructive ? 'bg-[#d92d27] hover:bg-[#b8231e]' : 'bg-[#131313] hover:bg-[#385eaa]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

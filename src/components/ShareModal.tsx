import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, ExternalLink, Share2, X } from 'lucide-react';
import type { Product } from '../types/product';
import { formatDimensionsSummary } from '../utils/units';
import { buildClientProductUrl } from '../utils/urls';

interface ShareModalProps {
  product: Product;
  onClose: () => void;
}

export function ShareModal({ product, onClose }: ShareModalProps) {
  const shareUrl = buildClientProductUrl(product.product_id);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    QRCode.toDataURL(shareUrl, {
      width: 512,
      margin: 2,
      color: { dark: '#131313', light: '#FFFFFF' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [shareUrl, onClose]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback select
      const input = document.getElementById('share-product-url') as HTMLInputElement | null;
      input?.select();
    }
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    // Render crisp branded PNG card with product title & dimensions
    const canvas = document.createElement('canvas');
    canvas.width = 600;
    canvas.height = 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = '#DDDDDD';
    ctx.lineWidth = 2;
    ctx.strokeRect(16, 16, canvas.width - 32, canvas.height - 32);

    ctx.fillStyle = '#767676';
    ctx.font = '600 18px Archivo, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PRODUCT SPACE · 3D & AR VIEW', 300, 64);

    const img = new Image();
    img.onload = () => {
      ctx.drawImage(img, 90, 92, 420, 420);
      ctx.fillStyle = '#131313';
      ctx.font = '600 26px Archivo, system-ui, sans-serif';
      ctx.fillText(product.product_name, 300, 560);

      ctx.fillStyle = '#767676';
      ctx.font = '500 18px Archivo, system-ui, sans-serif';
      ctx.fillText(
        `${product.product_id} · ${formatDimensionsSummary(product.dimensions, product.display_unit)}`,
        300,
        598
      );

      ctx.fillStyle = '#385eaa';
      ctx.font = '600 15px Archivo, system-ui, sans-serif';
      ctx.fillText('Scan with mobile camera to view in 3D & Actual-Size AR', 300, 646);

      const link = document.createElement('a');
      link.download = `${product.product_id}-qr.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    };
    img.src = qrDataUrl;
  };

  const handleNativeShare = async () => {
    if (!navigator.share) return;
    try {
      await navigator.share({
        title: `${product.product_name} — PRODUCT SPACE`,
        text: `Explore ${product.product_name} (${formatDimensionsSummary(product.dimensions, product.display_unit)}) in 3D and Augmented Reality.`,
        url: shareUrl,
      });
    } catch {
      // Cancelled by user
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
    >
      <div className="w-full max-w-lg rounded-(--r-card) border border-(--line) bg-(--surface) p-6 sm:p-7 shadow-[0_24px_60px_rgba(0,0,0,0.24)]">
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-(--brand)">
              Client Presentation Link
            </span>
            <h2 id="share-modal-title" className="mt-1 text-xl font-semibold tracking-tight text-(--ink)">
              Share {product.product_name}
            </h2>
            <p className="mt-0.5 text-xs text-(--ink-2) tabular-nums">
              {product.product_id} · {formatDimensionsSummary(product.dimensions, product.display_unit)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-(--line) text-(--ink-2) hover:border-(--ink) hover:text-(--ink) transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Shareable URL + Copy */}
        <div className="mt-5">
          <label htmlFor="share-product-url" className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-(--ink)">
            Unique Client URL
          </label>
          <div className="mt-2 flex items-center gap-2">
            <input
              id="share-product-url"
              type="text"
              readOnly
              value={shareUrl}
              onFocus={(e) => e.target.select()}
              className="w-full rounded-[8px] border border-(--line-2) bg-(--surface-2) px-3.5 py-2.5 text-xs text-(--ink) focus:border-(--ink) focus:bg-(--surface) focus:outline-none"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-(--ink) px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.06em] text-(--on-ink) hover:bg-(--brand) hover:text-white transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>

        {/* QR Code */}
        <div className="mt-5 flex flex-col sm:flex-row items-center gap-5 rounded-[14px] border border-(--line) bg-(--surface-2) p-4">
          <div className="shrink-0 rounded-[12px] border border-[#DDDDDD] bg-white p-2.5 shadow-xs">
            {qrDataUrl ? (
              <img src={qrDataUrl} alt={`QR Code for ${product.product_id}`} className="h-36 w-36" />
            ) : (
              <div className="h-36 w-36 animate-pulse rounded bg-(--surface-2)" />
            )}
          </div>
          <div className="flex-1 text-center sm:text-left">
            <h3 className="text-sm font-semibold text-(--ink)">Mobile AR QR Code</h3>
            <p className="mt-1 text-xs leading-relaxed text-(--ink-2)">
              Clients scan this code with their phone camera to open the product directly in 3D &amp; Actual-Size AR without installing an app.
            </p>
            <div className="mt-3.5 flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <button
                type="button"
                onClick={handleDownloadQr}
                className="inline-flex items-center gap-1.5 rounded-full border border-(--line-2) bg-(--surface) px-3.5 py-1.5 text-xs font-semibold text-(--ink) hover:border-(--ink) transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download QR</span>
              </button>
              {typeof navigator.share === 'function' && (
                <button
                  type="button"
                  onClick={handleNativeShare}
                  className="inline-flex items-center gap-1.5 rounded-full border border-(--line-2) bg-(--surface) px-3.5 py-1.5 text-xs font-semibold text-(--ink) hover:border-(--ink) transition-colors cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Native Share</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Client Page Preview Link */}
        <div className="mt-5 flex items-center justify-between border-t border-(--line) pt-4">
          <span className="text-xs text-(--ink-2)">
            {product.published ? 'Published & visible to clients' : 'Draft — publish before sharing externally'}
          </span>
          <a
            href={`#/product/${encodeURIComponent(product.product_id)}`}
            target="_blank"
            rel="noreferrer"
            className="leroc-underline-btn text-xs font-semibold uppercase tracking-[0.06em] text-(--ink) hover:text-(--brand)"
          >
            <span>Open Client Preview</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
}

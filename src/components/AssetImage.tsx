import { useEffect, useState } from 'react';
import { Box } from 'lucide-react';
import { resolveAssetUrl } from '../services/blobStore';

interface AssetImageProps {
  src?: string;
  alt: string;
  className?: string;
}

export function AssetImage({ src, alt, className = '' }: AssetImageProps) {
  const [resolved, setResolved] = useState<string>('');
  const [errored, setErrored] = useState(false);

  useEffect(() => {
    let active = true;
    setErrored(false);
    if (!src) {
      setResolved('');
      return;
    }
    resolveAssetUrl(src).then((url) => {
      if (active) setResolved(url);
    });
    return () => {
      active = false;
    };
  }, [src]);

  if (!resolved || errored) {
    return (
      <div className={`flex items-center justify-center bg-[#F5F5F5] text-[#999999] ${className}`}>
        <Box className="w-8 h-8 stroke-[1.5]" />
      </div>
    );
  }

  return (
    <img
      src={resolved}
      alt={alt}
      onError={() => setErrored(true)}
      className={className}
    />
  );
}

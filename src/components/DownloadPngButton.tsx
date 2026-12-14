import { useState, type RefObject } from 'react';
import { Check, Download } from 'lucide-react';
import { exportBlueprintPng } from '../lib/export-blueprint-png';

export interface DownloadPngButtonProps {
  containerRef: RefObject<HTMLDivElement | null>;
  title: string;
  subtitle: string;
  filename: string;
}

export default function DownloadPngButton({
  containerRef,
  title,
  subtitle,
  filename,
}: DownloadPngButtonProps) {
  const [status, setStatus] = useState<'idle' | 'exporting' | 'saved'>('idle');

  const handleDownload = async () => {
    if (status === 'exporting') return;
    setStatus('exporting');
    try {
      await exportBlueprintPng({
        containerEl: containerRef.current,
        title,
        subtitle,
        filename,
      });
      setStatus('saved');
      window.setTimeout(() => setStatus('idle'), 2000);
    } catch {
      setStatus('idle');
    }
  };

  return (
    <button
      type="button"
      onClick={handleDownload}
      disabled={status === 'exporting'}
      className="inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-[8px] border border-[#DDD7CC] bg-white px-2.5 sm:px-3.5 py-2 text-[12px] sm:text-[13px] font-medium text-[#1C2520] hover:bg-[#F7F5F0] transition-colors cursor-pointer whitespace-nowrap min-w-0 disabled:opacity-60"
    >
      {status === 'saved' ? (
        <>
          <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#1E3A2F] shrink-0" />
          <span>Saved PNG</span>
        </>
      ) : (
        <>
          <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          <span>{status === 'exporting' ? 'Exporting...' : 'Download PNG'}</span>
        </>
      )}
    </button>
  );
}

import { useState } from 'react';
import { Share2, Check } from 'lucide-react';
import { getActiveShareUrl } from '../lib/tool-params';
import { useUnitSystem } from '../lib/unit-store';

export default function UnitToggle() {
  const [unit, setUnit] = useUnitSystem();
  const [copied, setCopied] = useState(false);

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(getActiveShareUrl(unit));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored if clipboard unavailable
    }
  };

  return (
    <div className="flex items-center gap-2 shrink-0">
      <div
        role="group"
        aria-label="Measurement Unit System"
        className="inline-flex items-center rounded-[8px] border border-[#DDD7CC] bg-[#FAF9F5] p-0.5"
      >
        <button
          type="button"
          onClick={() => setUnit('us')}
          aria-pressed={unit === 'us'}
          className={`px-1.5 sm:px-2.5 py-1 text-[10px] sm:text-[11px] font-mono-num font-medium rounded-[6px] transition-colors cursor-pointer whitespace-nowrap ${
            unit === 'us'
              ? 'bg-[#1E3A2F] text-white'
              : 'text-[#5A645E] hover:text-[#1C2520]'
          }`}
        >
          US (ft/in)
        </button>
        <button
          type="button"
          onClick={() => setUnit('metric')}
          aria-pressed={unit === 'metric'}
          className={`px-1.5 sm:px-2.5 py-1 text-[10px] sm:text-[11px] font-mono-num font-medium rounded-[6px] transition-colors cursor-pointer whitespace-nowrap ${
            unit === 'metric'
              ? 'bg-[#1E3A2F] text-white'
              : 'text-[#5A645E] hover:text-[#1C2520]'
          }`}
        >
          Metric (cm/L)
        </button>
      </div>

      <button
        type="button"
        onClick={handleCopyShareLink}
        title="Copy shareable link to this blueprint"
        className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[12px] font-medium rounded-[8px] border border-[#DDD7CC] bg-white text-[#1C2520] hover:border-[#1E3A2F] hover:text-[#1E3A2F] transition-colors cursor-pointer whitespace-nowrap"
      >
        {copied ? (
          <>
            <Check className="w-3.5 h-3.5 text-[#1E3A2F]" />
            <span>Link Copied</span>
          </>
        ) : (
          <>
            <Share2 className="w-3.5 h-3.5 text-[#5A645E]" />
            <span>Share</span>
          </>
        )}
      </button>
    </div>
  );
}

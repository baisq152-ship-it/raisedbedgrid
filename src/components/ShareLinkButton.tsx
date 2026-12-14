import { useState } from 'react';
import { Check, Share2 } from 'lucide-react';

export interface ShareLinkButtonProps {
  getShareUrl: () => string;
  className?: string;
}

export default function ShareLinkButton({ getShareUrl, className }: ShareLinkButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const url = getShareUrl();
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(url);
      } else {
        const ta = document.createElement('textarea');
        ta.value = url;
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard errors in restricted environments
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      title="Copy shareable link with current settings"
      className={
        className ??
        'inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-[8px] border border-[#DDD7CC] bg-white px-2.5 sm:px-3.5 py-2 text-[12px] sm:text-[13px] font-medium text-[#1C2520] hover:border-[#1E3A2F] hover:text-[#1E3A2F] transition-colors cursor-pointer whitespace-nowrap min-w-0'
      }
    >
      {copied ? (
        <>
          <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#1E3A2F] shrink-0" />
          <span>Link Copied!</span>
        </>
      ) : (
        <>
          <Share2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#5A645E] shrink-0" />
          <span>Share Link</span>
        </>
      )}
    </button>
  );
}

import { ArrowRight } from 'lucide-react';
import { buildCrossToolLinks, type CrossToolContext } from '../lib/tool-params';

export interface RelatedToolsBarProps {
  context: CrossToolContext;
  headingLabel: string;
  note?: string;
}

export default function RelatedToolsBar({
  context,
  headingLabel,
  note,
}: RelatedToolsBarProps) {
  const links = buildCrossToolLinks(context);

  return (
    <section
      aria-label="Continue Planning Across Tools"
      className="no-print rounded-[10px] border border-[#DDD7CC] bg-[#FAF9F5] p-4 sm:p-5 space-y-3"
    >
      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
        <h2 className="font-[family-name:var(--font-display)] text-[17px] sm:text-[18px] font-medium text-[#1C2520]">
          Continue Planning This {headingLabel}
        </h2>
        {note && <p className="text-[12px] font-mono-num text-[#5A645E]">{note}</p>}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
        {links.map((item) => (
          <a
            key={item.id}
            href={item.href}
            className="group flex items-center justify-between gap-2 rounded-[8px] border border-[#DDD7CC] bg-white px-3.5 py-2.5 hover:border-[#1E3A2F] transition-colors"
          >
            <div className="min-w-0">
              <div className="text-[13px] font-semibold text-[#1C2520] group-hover:text-[#1E3A2F] truncate">
                {item.label}
              </div>
              <div className="text-[11.5px] font-mono-num text-[#5A645E] truncate">
                {item.subtitle}
              </div>
            </div>
            <ArrowRight className="w-3.5 h-3.5 text-[#5A645E] group-hover:text-[#1E3A2F] shrink-0 transition-transform group-hover:translate-x-0.5" />
          </a>
        ))}
      </div>
    </section>
  );
}

import { ReactNode } from 'react';

interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  icon?: ReactNode;
}

export function SectionHeader({ title, subtitle, icon }: SectionHeaderProps) {
  return (
    <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
      <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 sm:text-lg">
        {icon && <span className="inline-flex shrink-0 items-center">{icon}</span>}
        {title}
      </h2>
      {subtitle && <span className="text-xs font-medium text-slate-500">{subtitle}</span>}
    </div>
  );
}

import clsx from 'clsx';
import type { ReactNode } from 'react';

interface CardProps {
  title?: ReactNode;
  subtitle?: ReactNode;
  /** Right-aligned header content (links, toggles). */
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  /** Remove body padding (tables and lists that run edge to edge). */
  flush?: boolean;
}

export function Card({ title, subtitle, action, children, className, bodyClassName, flush }: CardProps) {
  const hasHeader = title || subtitle || action;
  return (
    <section className={clsx('rounded-2xl border border-line bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.04)]', className)}>
      {hasHeader && (
        <header className="flex items-start justify-between gap-3 px-4 pt-4 sm:px-5">
          <div className="min-w-0">
            {title && <h2 className="text-[15px] font-semibold leading-6 text-ink">{title}</h2>}
            {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </header>
      )}
      <div className={clsx(!flush && 'p-4 sm:p-5', flush && hasHeader && 'pt-3', bodyClassName)}>{children}</div>
    </section>
  );
}

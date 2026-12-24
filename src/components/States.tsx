import type { LucideIcon } from 'lucide-react';

export function SkeletonCard({ className = '' }: { className?: string }) {
  return (
    <div
      className={`rounded-3xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-4 animate-pulse ${className}`}
      aria-hidden="true"
    >
      <div className="h-3.5 w-28 rounded-md bg-[var(--bg-elevated)] mb-3" />
      <div className="h-6 w-40 rounded-md bg-[var(--bg-elevated)] mb-2" />
      <div className="h-3 w-full rounded-md bg-[var(--bg-elevated)]" />
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-label="Loading dashboard">
      <div className="px-1 pt-1 animate-pulse">
        <div className="h-7 w-52 rounded-lg bg-[var(--bg-elevated)] mb-2" />
        <div className="h-4 w-36 rounded-md bg-[var(--bg-elevated)]" />
      </div>
      <SkeletonCard className="h-36" />
      <SkeletonCard className="h-52" />
      <SkeletonCard className="h-40" />
    </div>
  );
}

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({ icon: Icon, title, description, actionLabel, onAction }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-7 px-4">
      <div className="w-11 h-11 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center mb-3">
        <Icon className="w-5 h-5 text-[var(--text-secondary)]" aria-hidden="true" />
      </div>
      <h4 className="text-[15px] font-semibold text-[var(--text-primary)]">{title}</h4>
      <p className="text-[13px] text-[var(--text-secondary)] mt-1 max-w-[260px] leading-relaxed">
        {description}
      </p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 min-h-[44px] px-5 rounded-xl bg-[var(--accent-primary)] text-white text-[13.5px] font-semibold active:scale-[0.98] transition-transform"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

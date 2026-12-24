import type { ReactNode } from 'react';

interface MobileShellProps {
  children: ReactNode;
  bottomNav?: ReactNode;
  hideBanners?: boolean;
}

export function MobileShell({ children, bottomNav }: MobileShellProps) {
  return (
    <div className="min-h-[100dvh] w-full flex justify-center bg-[var(--bg-shell-outer)]">
      <div className="relative w-full max-w-[430px] min-h-[100dvh] bg-[var(--bg-primary)] text-[var(--text-primary)] flex flex-col sm:border-x sm:border-[var(--border-subtle)] overflow-x-clip">
        <main className={`flex-1 w-full px-4 pt-safe ${bottomNav ? 'pb-24' : 'pb-6'}`}>
          {children}
        </main>

        {bottomNav}
      </div>
    </div>
  );
}

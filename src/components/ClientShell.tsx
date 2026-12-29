import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Moon, Sun } from 'lucide-react';
import { useClientTheme } from '../hooks/useClientTheme';
import { BrandMark } from './BrandMark';

interface ClientShellProps {
  children: ReactNode;
  /** Shown next to the brand */
  headerLeft?: ReactNode;
  /** Shown before the theme toggle */
  headerRight?: ReactNode;
}

/** Frame for every client page: portfolio colours, glass header, paper grain and footer. */
export function ClientShell({ children, headerLeft, headerRight }: ClientShellProps) {
  const { theme, toggleTheme } = useClientTheme();
  const nextTheme = theme === 'dark' ? 'light' : 'dark';

  return (
    <div data-theme={theme} className="client-shell flex min-h-screen flex-col">
      <div className="client-grain" aria-hidden="true" />

      <header className="client-header sticky top-0 z-30">
        <div className="client-gutter flex h-[68px] items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-4">
            <Link to="/" className="transition-opacity hover:opacity-80">
              <BrandMark />
            </Link>
            {headerLeft}
          </div>
          <div className="flex shrink-0 items-center gap-2.5">
            {headerRight}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${nextTheme} mode`}
              title={`Switch to ${nextTheme} mode`}
              className="client-theme-btn"
            >
              {theme === 'dark' ? <Sun className="h-[15px] w-[15px]" /> : <Moon className="h-[15px] w-[15px]" />}
            </button>
          </div>
        </div>
      </header>

      {children}

      <footer className="client-gutter flex flex-col items-center gap-2.5 border-t border-(--line) bg-(--surface) py-14 text-center sm:py-20">
        <p className="text-[clamp(2rem,3.8vw,2.75rem)] font-extrabold leading-[1.05] tracking-[-0.035em] text-(--brand)">
          Product Space
        </p>
        <p className="text-sm font-medium tracking-[-0.02em] text-(--ink-2)">
          Custom products in 3D and actual-size AR
        </p>
      </footer>
    </div>
  );
}

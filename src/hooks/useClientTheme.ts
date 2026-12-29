import { useEffect, useState } from 'react';

export type ClientTheme = 'light' | 'dark';

// Same key as the portfolio (haripgraphy.github.io/Hariprakash). Both sites share one origin,
// so a visitor's light/dark choice carries across, including when this page is embedded there.
const THEME_KEY = 'hariprakash-theme';
const DARK_QUERY = '(prefers-color-scheme: dark)';

function readTheme(): ClientTheme {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Storage blocked: follow the system setting
  }
  return window.matchMedia(DARK_QUERY).matches ? 'dark' : 'light';
}

export function useClientTheme() {
  const [theme, setTheme] = useState<ClientTheme>(readTheme);

  useEffect(() => {
    const sync = () => setTheme(readTheme());
    const media = window.matchMedia(DARK_QUERY);
    window.addEventListener('storage', sync);
    media.addEventListener('change', sync);
    return () => {
      window.removeEventListener('storage', sync);
      media.removeEventListener('change', sync);
    };
  }, []);

  // Colour the area outside the page (overscroll, browser bar); admin pages stay light.
  useEffect(() => {
    const colour = theme === 'dark' ? '#0a0a0a' : '#ffffff';
    const meta = document.querySelector('meta[name="theme-color"]');
    document.documentElement.style.backgroundColor = colour;
    document.documentElement.style.colorScheme = theme; // dark scrollbars
    document.body.style.backgroundColor = colour;
    meta?.setAttribute('content', colour);
    return () => {
      document.documentElement.style.backgroundColor = '';
      document.documentElement.style.colorScheme = '';
      document.body.style.backgroundColor = '';
      meta?.setAttribute('content', '#ffffff');
    };
  }, [theme]);

  const toggleTheme = () => {
    const next: ClientTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // Storage blocked: the choice lasts until the page closes
    }
  };

  return { theme, toggleTheme };
}

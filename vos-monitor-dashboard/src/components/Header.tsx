import { useState, useRef, useEffect } from 'react';
import { useTheme } from '../ThemeContext';

interface HeaderProps {
  onSignOut: () => void;
}

export function Header({ onSignOut }: HeaderProps) {
  const { mode, setMode } = useTheme();
  const [showMenu, setShowMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowMenu(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header className="header">
      <div className="header-left">
        <svg className="header-logo" viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
          <path fill="currentColor" d="M12 2L2 7v10l10 5 10-5V7L12 2zm0 2.18l7.5 3.75L12 11.68 4.5 7.93 12 4.18zM4 9.07l7 3.5v7.36l-7-3.5V9.07zm9 10.86v-7.36l7-3.5v7.36l-7 3.5z"/>
        </svg>
        <span className="header-divider"></span>
        <h1 className="header-title">VOS Monitor Dashboard</h1>
      </div>
      <div className="header-right">
        <div className="theme-switcher" ref={menuRef}>
          <button
            className="theme-btn"
            onClick={() => setShowMenu(!showMenu)}
            aria-label="Theme wechseln"
            title="Theme wechseln"
          >
            <span className="icon">contrast</span>
          </button>
          {showMenu && (
            <div className="theme-menu">
              <button
                className={`theme-option ${mode === 'light' ? 'active' : ''}`}
                onClick={() => { setMode('light'); setShowMenu(false); }}
              >
                <span className="icon">light_mode</span> Hell
              </button>
              <button
                className={`theme-option ${mode === 'dark' ? 'active' : ''}`}
                onClick={() => { setMode('dark'); setShowMenu(false); }}
              >
                <span className="icon">dark_mode</span> Dunkel
              </button>
              <button
                className={`theme-option ${mode === 'system' ? 'active' : ''}`}
                onClick={() => { setMode('system'); setShowMenu(false); }}
              >
                <span className="icon">desktop_windows</span> System
              </button>
            </div>
          )}
        </div>
        <button className="signout-btn" onClick={onSignOut} title="Abmelden">
          <span className="icon">logout</span>
        </button>
      </div>
    </header>
  );
}

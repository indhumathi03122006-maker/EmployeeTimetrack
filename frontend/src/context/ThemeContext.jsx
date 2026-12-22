import React, { createContext, useState, useEffect, useContext, useCallback } from 'react';
import { AuthContext } from './AuthContext';

export const ThemeContext = createContext();

const THEME_STORAGE_PREFIX = 'employeeTrack_theme_';
const VALID_THEMES = ['light', 'dark', 'system'];

const getThemeStorageKey = (userId) => `${THEME_STORAGE_PREFIX}${userId}`;

const getStoredTheme = (userId) => {
  if (!userId) return 'system';
  const saved = localStorage.getItem(getThemeStorageKey(userId));
  return VALID_THEMES.includes(saved) ? saved : 'system';
};

export const ThemeProvider = ({ children }) => {
  const auth = useContext(AuthContext);
  const userId = auth?.user?._id || auth?.user?.id || null;

  const [themePreference, setThemePreferenceState] = useState(() => getStoredTheme(userId));

  // Sync theme state whenever the authenticated user changes (login, logout, account switch)
  useEffect(() => {
    setThemePreferenceState(getStoredTheme(userId));
  }, [userId]);

  const setThemePreference = useCallback(
    (nextTheme) => {
      const validTheme = VALID_THEMES.includes(nextTheme) ? nextTheme : 'system';
      setThemePreferenceState(validTheme);
      if (userId) {
        localStorage.setItem(getThemeStorageKey(userId), validTheme);
      }
    },
    [userId],
  );

  useEffect(() => {
    const applyTheme = () => {
      let activeTheme = themePreference;
      if (themePreference === 'system') {
        activeTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      }

      if (activeTheme === 'dark') {
        document.documentElement.setAttribute('data-theme', 'dark');
        document.documentElement.style.colorScheme = 'dark';
      } else {
        document.documentElement.removeAttribute('data-theme');
        document.documentElement.style.colorScheme = 'light';
      }
    };

    applyTheme();

    if (themePreference === 'system') {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      const handleChange = () => applyTheme();
      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    }
  }, [themePreference]);

  return (
    <ThemeContext.Provider value={{ themePreference, setThemePreference }}>
      {children}
    </ThemeContext.Provider>
  );
};

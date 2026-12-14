import { useEffect, useLayoutEffect, useState } from "react";

const storageKey = "zephyr-theme";
const systemTheme = window.matchMedia("(prefers-color-scheme: dark)");

function readPreference() {
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved === "dark" || saved === "light") return saved;
  } catch {
    // Storage can be unavailable in private browsing.
  }
  return null;
}

export default function useTheme() {
  const [preference, setPreference] = useState(readPreference);
  const [systemDark, setSystemDark] = useState(systemTheme.matches);
  const theme = preference ?? (systemDark ? "dark" : "light");

  useLayoutEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  useEffect(() => {
    function onSystemChange(event) {
      setSystemDark(event.matches);
    }

    function onStorage(event) {
      if (event.key === storageKey || event.key === null) setPreference(readPreference());
    }

    systemTheme.addEventListener("change", onSystemChange);
    window.addEventListener("storage", onStorage);
    return () => {
      systemTheme.removeEventListener("change", onSystemChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setPreference(next);
    try {
      localStorage.setItem(storageKey, next);
    } catch {
      // Keep the manual choice for the current page.
    }
  }

  return { theme, toggleTheme };
}

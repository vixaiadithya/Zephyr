import { useEffect, useRef, useState } from "react";
import { Bookmark, ChartNoAxesCombined, LayoutGrid, Moon, Sun, Wind } from "lucide-react";
import useTheme from "../hooks/useTheme";
import LocationBar from "./LocationBar";

const sections = [
  { id: "overview", label: "Overview", icon: LayoutGrid },
  { id: "forecast", label: "Forecast", icon: ChartNoAxesCombined },
  { id: "saved", label: "Saved", icon: Bookmark },
];

export default function AppHeader({ location, onSelectLocation }) {
  const hasLocation = Boolean(location);
  const { theme, toggleTheme } = useTheme();
  const themeLabel = theme === "dark" ? "Switch to light theme" : "Switch to dark theme";
  const [active, setActive] = useState("overview");
  const header = useRef(null);

  useEffect(() => {
    function updateSection() {
      const nearBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
      if (nearBottom) {
        // On tall screens several anchors can share the same scroll position.
        const hash = window.location.hash;
        const target = sections.find(({ id }) => hash === `#${id}`);
        const top = target && document.getElementById(target.id)?.getBoundingClientRect().top;
        const fallback = window.scrollY > 0 || hash === "#request" ? "saved" : "overview";
        setActive(target && top >= header.current.offsetHeight ? target.id : fallback);
        return;
      }
      const section = sections.findLast(({ id }) => {
        const top = document.getElementById(id)?.getBoundingClientRect().top;
        return top <= Math.max(150, window.innerHeight * 0.28);
      });
      setActive(section?.id ?? "overview");
    }

    updateSection();
    window.addEventListener("scroll", updateSection, { passive: true });
    window.addEventListener("resize", updateSection);
    window.addEventListener("hashchange", updateSection);
    return () => {
      window.removeEventListener("scroll", updateSection);
      window.removeEventListener("resize", updateSection);
      window.removeEventListener("hashchange", updateSection);
    };
  }, [location]);

  return (
    <header ref={header} className="sticky top-0 z-20 border-b border-line bg-surface">
      <div className="mx-auto flex max-w-7xl items-center gap-1.5 px-2 py-2 sm:px-gutter md:gap-4 md:py-3 lg:gap-8">
        <a href="#overview" aria-label="Zephyr overview" className="flex min-h-control min-w-control shrink-0 items-center justify-center gap-2 rounded-control text-xl font-bold tracking-tight sm:text-2xl">
          <span className="grid h-9 w-9 place-items-center rounded-control bg-accent text-on-accent sm:h-10 sm:w-10">
            <Wind className="h-6 w-6" aria-hidden="true" />
          </span>
          <span className={hasLocation ? "hidden md:inline" : ""}>Zephyr</span>
        </a>

        <nav aria-label="Dashboard" className="dashboard-nav">
          {sections.map(({ id, label, icon: Icon }) => {
            if (id === "forecast" && !hasLocation) return null;
            return (
              <a
                key={id}
                href={`#${id}`}
                aria-current={active === id ? "location" : undefined}
                className="flex min-h-control flex-1 flex-col items-center justify-center gap-1 whitespace-nowrap rounded-control px-2 text-xs font-semibold text-muted hover:bg-subtle hover:text-ink aria-[current]:bg-accent-soft aria-[current]:text-accent sm:flex-none sm:flex-row sm:gap-2 sm:text-sm lg:px-3"
              >
                <Icon className="h-5 w-5 sm:hidden lg:block lg:h-4 lg:w-4" aria-hidden="true" />
                {label}
              </a>
            );
          })}
        </nav>

        {hasLocation && (
          <div className="ml-auto min-w-0 max-w-md flex-1">
            <LocationBar key={`${location.lat},${location.lon}`} onSelectLocation={onSelectLocation} />
          </div>
        )}
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={themeLabel}
          title={themeLabel}
          className={`btn btn-icon ${hasLocation ? "" : "ml-auto"}`}
        >
          {theme === "dark" ? <Sun className="h-5 w-5 text-weather-sun" /> : <Moon className="h-5 w-5" />}
        </button>
      </div>
    </header>
  );
}

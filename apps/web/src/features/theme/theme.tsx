import { useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { cn } from "../../lib/cn";

export type ThemePref = "system" | "light" | "dark";
const KEY = "ms-theme";

export function readThemePref(): ThemePref {
  const v = typeof localStorage !== "undefined" ? localStorage.getItem(KEY) : null;
  return v === "light" || v === "dark" ? v : "system";
}

const systemDark = () => typeof window.matchMedia === "function" && window.matchMedia("(prefers-color-scheme: dark)").matches;

export function applyTheme(pref: ThemePref) {
  document.documentElement.classList.toggle("dark", pref === "dark" || (pref === "system" && systemDark()));
}

/** Light / Dark / System, saved per browser. "System" follows the OS setting live. */
export function useTheme() {
  const [pref, setPref] = useState<ThemePref>(readThemePref);
  useEffect(() => {
    applyTheme(pref);
    if (pref === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, pref);
    if (pref !== "system" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme("system");
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [pref]);
  return [pref, setPref] as const;
}

const OPTIONS: { value: ThemePref; label: string; Icon: typeof Sun }[] = [
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
  { value: "system", label: "System", Icon: Monitor },
];

export function ThemeSwitch() {
  const [pref, setPref] = useTheme();
  return (
    <div role="radiogroup" aria-label="Colour theme" className="inline-flex rounded-control border border-border-strong p-0.5">
      {OPTIONS.map(({ value, label, Icon }) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={pref === value}
          aria-label={`${label} theme`}
          title={`${label} theme`}
          onClick={() => setPref(value)}
          className={cn("rounded-[0.375rem] p-1.5", pref === value ? "bg-primary-soft text-primary" : "text-fg-muted hover:text-fg")}
        >
          <Icon aria-hidden className="size-4" />
        </button>
      ))}
    </div>
  );
}

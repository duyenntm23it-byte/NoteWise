"use client";

import { useEffect, useState } from "react";

export function ThemeSwitch() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    let preference: string | null = null;
    try {
      preference = localStorage.getItem("notewise.theme");
    } catch {
      // Use the browser preference when storage is unavailable.
    }
    const enabled = preference ? preference === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.dataset.theme = enabled ? "dark" : "light";
    const frame = requestAnimationFrame(() => setDark(enabled));
    return () => cancelAnimationFrame(frame);
  }, []);

  function toggle() {
    const next = !dark;
    const value = next ? "dark" : "light";
    document.documentElement.dataset.theme = value;
    setDark(next);
    try {
      localStorage.setItem("notewise.theme", value);
    } catch {
      // The theme still applies until the page reloads.
    }
  }

  return (
    <button type="button" title={dark ? "Bật chế độ sáng" : "Bật chế độ tối"}
      className="fixed right-3 top-3 z-[60] rounded-full border border-line bg-white px-3 py-2 text-xs font-semibold text-brand shadow-sm"
      onClick={toggle}>
      <span aria-hidden="true">{dark ? "☀ " : "☾ "}</span>{dark ? "Sáng" : "Tối"}
    </button>
  );
}

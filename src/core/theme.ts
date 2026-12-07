import type { PixllerTheme, PixllerThemeInput, ThemeColors } from "./types";

export const defaultTheme: PixllerTheme = {
  brand: { name: "Gift Store" },
  mode: "light",
  colors: {
    primary: "#5b4bff", secondary: "#0f172a", background: "#ffffff", surface: "#f6f7fb",
    text: "#0f172a", muted: "#64748b", border: "#e5e7ef", accent: "#eeebff",
  },
  typography: { fontFamily: "Inter, ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif", headingWeight: 750, bodyWeight: 400 },
  shape: { radius: "medium" },
  components: { button: "solid", brandCard: "image-first", brandGridColumns: 4, checkout: "bottom-sheet" },
  content: {
    heroTitle: "Give something they'll love.",
    heroSubtitle: "Gift cards from the brands you already enjoy, delivered instantly.",
    featuredBrandIds: [], categoryOrder: [], showHero: true, legalLinks: [], hideBranding: false,
  },
  behavior: { showPoints: true, showCash: true, showHistory: true, showGifting: true, defaultSort: "popular" },
};

export const defaultDarkColors: Partial<ThemeColors> = {
  background: "#0b0f1a", surface: "#131929", text: "#f1f5f9", muted: "#94a3b8", border: "#243049", accent: "#231f4d",
};

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** Deep merge that ignores undefined/null, so a partial or half-broken theme never breaks the UI. */
export function mergeTheme(...layers: (PixllerThemeInput | undefined)[]): PixllerTheme {
  const merge = (base: Record<string, unknown>, over: unknown): Record<string, unknown> => {
    if (!isObj(over)) return base;
    const out: Record<string, unknown> = { ...base };
    for (const [k, v] of Object.entries(over)) {
      if (v === undefined || v === null) continue;
      out[k] = isObj(v) && isObj(base[k]) ? merge(base[k] as Record<string, unknown>, v) : v;
    }
    return out;
  };
  return layers.reduce<Record<string, unknown>>((acc, l) => merge(acc, l), defaultTheme as unknown as Record<string, unknown>) as unknown as PixllerTheme;
}

const RADIUS = { none: [0, 0, 0], small: [6, 8, 12], medium: [10, 14, 20], large: [14, 20, 28], pill: [999, 18, 28] } as const;

const parseHex = (hex: string): [number, number, number] | null => {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/** Readable text colour for a given background. */
export function onColor(bg: string): string {
  const rgb = parseHex(bg);
  if (!rgb) return "#ffffff";
  const [r, g, b] = rgb.map((c) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.45 ? "#0b0f1a" : "#ffffff";
}

export function resolveMode(theme: PixllerTheme): "light" | "dark" {
  if (theme.mode === "auto") {
    return typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return theme.mode === "dark" ? "dark" : "light";
}

export function themeToCssVars(theme: PixllerTheme, mode: "light" | "dark"): Record<string, string> {
  const c = mode === "dark" ? { ...theme.colors, ...defaultDarkColors, ...theme.darkColors } : theme.colors;
  const [rs, rm, rl] = RADIUS[theme.shape.radius] ?? RADIUS.medium;
  return {
    "--px-primary": c.primary, "--px-on-primary": onColor(c.primary), "--px-secondary": c.secondary,
    "--px-bg": c.background, "--px-surface": c.surface, "--px-text": c.text, "--px-muted": c.muted,
    "--px-border": c.border, "--px-accent": c.accent,
    "--px-font": theme.typography.fontFamily, "--px-hw": String(theme.typography.headingWeight), "--px-bw": String(theme.typography.bodyWeight),
    "--px-r-sm": rs + "px", "--px-r-md": rm + "px", "--px-r-lg": rl + "px",
    "--px-cols": String(theme.components.brandGridColumns),
  };
}

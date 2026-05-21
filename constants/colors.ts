export const Colors = {
  primary: "#7C3AED",
  secondary: "#06B6D4",
  accent: "#F59E0B",
  success: "#10B981",
  danger: "#EF4444",

  background: "#0A0A0F",
  surface: "#13131A",
  surface2: "#1C1C27",
  border: "#2D2D3D",

  text: {
    primary: "#F8F8FF",
    secondary: "#9CA3AF",
    muted: "#6B7280",
  },

  gradients: {
    brand: ["#7C3AED", "#06B6D4"] as [string, string],
    dark: ["#0A0A0F", "#13131A"] as [string, string],
    surface: ["#1C1C27", "#13131A"] as [string, string],
    accent: ["#F59E0B", "#EF4444"] as [string, string],
    success: ["#10B981", "#06B6D4"] as [string, string],
  },

  withAlpha(hex: string, alpha: number): string {
    const a = Math.max(0, Math.min(1, alpha));
    const aHex = Math.round(a * 255)
      .toString(16)
      .padStart(2, "0");
    return `${hex}${aHex}`;
  },
} as const;

export type ColorPalette = typeof Colors;

/**
 * MedMesh palette — a clean, lightweight medical look built around a calm teal.
 *
 * Screens mostly use literal hex values today, but new styles should read from
 * here so the palette stays in one place. Light mode is the primary design;
 * dark mode keeps the same accents with a deep teal-black surface.
 */

export const Palette = {
  /** Primary brand / action colour. */
  primary: '#0F8B8D',
  /** Body text. */
  text: '#12343B',
  /** Secondary text, labels, placeholders. */
  mutedText: '#5A7378',
  /** Borders and dividers. */
  border: '#D6E6E8',
  /** Screen background. */
  background: '#F3F9F9',
  /** Soft teal wash for chips, highlight rows and info blocks. */
  softAccent: '#E6F5F5',
  /** Destructive actions and errors. */
  danger: '#D64545',
  /** Success and confirmation. */
  success: '#16A085',
  /** Cards and inputs sitting on the background. */
  surface: '#FFFFFF',
} as const;

export const Colors = {
  light: {
    text: Palette.text,
    mutedText: Palette.mutedText,
    background: Palette.background,
    surface: Palette.surface,
    border: Palette.border,
    tint: Palette.primary,
    icon: Palette.mutedText,
    tabIconDefault: Palette.mutedText,
    tabIconSelected: Palette.primary,
  },
  dark: {
    text: '#E8F4F4',
    mutedText: '#9DBFC2',
    background: '#0E1A1C',
    surface: '#14262A',
    border: '#22403F',
    tint: '#5FD3D0',
    icon: '#9DBFC2',
    tabIconDefault: '#9DBFC2',
    tabIconSelected: '#5FD3D0',
  },
};

export default Colors;

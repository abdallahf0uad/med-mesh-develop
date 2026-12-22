import { Platform, useWindowDimensions } from 'react-native';

/** Width above which we treat the device as a tablet / wide web viewport. */
export const TABLET_BREAKPOINT = 768;

/** Never let a single column of content grow beyond this on wide screens. */
export const CONTENT_MAX_WIDTH = 600;

/**
 * Baseline design width (iPhone 13 / small Android). Scaling is clamped so
 * text never becomes huge on tablets and never shrinks to unreadable on tiny
 * phones.
 */
const BASELINE_WIDTH = 375;
const MIN_SCALE = 0.9;
const MAX_SCALE = 1.3;

export interface ResponsiveInfo {
  width: number;
  height: number;
  isTablet: boolean;
  isWide: boolean;
  scale: number;
}

export function useResponsive(): ResponsiveInfo {
  const { width, height } = useWindowDimensions();
  const raw = width / BASELINE_WIDTH;
  const scale = Math.min(Math.max(raw, MIN_SCALE), MAX_SCALE);
  return {
    width,
    height,
    isTablet: width >= 600,
    isWide: width >= TABLET_BREAKPOINT,
    scale,
  };
}

/** Scale a spacing/pixel value moderately. */
export function scaleSize(size: number, scale: number): number {
  return Math.round(size * scale);
}

/** Scale a font size, but never grow it as aggressively as spacing. */
export function scaleFont(size: number, scale: number): number {
  const fontScale = Math.min(scale, 1.15);
  return Math.round(size * fontScale);
}

/** Inline style that caps a container's width on wide screens and centers it. */
export function centeredContentStyle(width: number) {
  return {
    width: '100%' as const,
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: 'center' as const,
  };
}

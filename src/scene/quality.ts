export type QualityTier = 'high' | 'medium' | 'low';

export interface QualitySettings {
  tier: QualityTier;
  maxDpr: number;
  bloom: boolean;
  bloomStrength: number;
  bloomScale: number;
  shadows: boolean;
  shadowMapSize: number;
  particles: number;
}

const PRESETS: Record<QualityTier, QualitySettings> = {
  high: {
    tier: 'high',
    maxDpr: 2.0,
    bloom: true,
    bloomStrength: 0.40,
    bloomScale: 0.5,
    shadows: true,
    shadowMapSize: 1024,
    particles: 1.0,
  },
  medium: {
    tier: 'medium',
    maxDpr: 1.5,
    bloom: true,
    bloomStrength: 0.28,
    bloomScale: 0.35,
    shadows: false,
    shadowMapSize: 512,
    particles: 0.65,
  },
  low: {
    tier: 'low',
    maxDpr: 1.0,
    bloom: false,
    bloomStrength: 0,
    bloomScale: 0.25,
    shadows: false,
    shadowMapSize: 256,
    particles: 0.35,
  },
};

export function resolveQualityTier(override?: QualityTier | 'auto'): QualitySettings {
  if (typeof window !== 'undefined') {
    const q = new URLSearchParams(window.location.search).get('quality');
    if (q === 'high' || q === 'medium' || q === 'low') return PRESETS[q];
  }
  if (override && override !== 'auto') return PRESETS[override];
  if (typeof window !== 'undefined') {
    const shortSide = Math.min(window.innerWidth, window.innerHeight);
    const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    if (hasTouch && shortSide <= 820) return PRESETS.medium;
  }
  return PRESETS.high;
}

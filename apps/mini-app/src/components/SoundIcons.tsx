import {
  AudioWaveform,
  Bird,
  Bug,
  CloudLightning,
  CloudRain,
  Droplets,
  Flame,
  Moon,
  Mountain,
  Sunrise,
  TreePine,
  Trees,
  Umbrella,
  Waves,
  Wind,
  type LucideIcon,
} from "lucide-react";
import type { SoundIcon } from "../audio-tracks";

/**
 * Стилизованная поющая чаша — «красивое тематическое изображение» для кнопок
 * плеера. В lucide нет ни чаши, ни сколько-нибудь узнаваемого медитативного
 * символа, поэтому рисуем сами. В активном состоянии под кромкой появляются
 * волны — вода «звенит».
 */
export function BowlGlyph({ active, size = 22 }: { active: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 11.5c0-3 3.6-5.5 8-5.5s8 2.5 8 5.5"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <path
        d="M3.5 11.5c0 2.2 3.8 4 8.5 4s8.5-1.8 8.5-4"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <line x1="12" y1="6" x2="12" y2="3.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <circle cx="12" cy="2.8" r="1.2" fill="currentColor" />
      {active ? (
        <g className="bowl-waves">
          <path d="M8 16.5c1 0 1 1 2 1s1-1 2-1 1 1 2 1 1-1 2-1" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" opacity="0.7" />
        </g>
      ) : null}
    </svg>
  );
}

/** Иконки разделов каталога. Ключ совпадает с полем icon в audio-tracks.ts. */
export const SOUND_ICONS: Record<SoundIcon, LucideIcon> = {
  sunrise: Sunrise,
  mountain: Mountain,
  waves: Waves,
  droplets: Droplets,
  "audio-waveform": AudioWaveform,
  flame: Flame,
  "cloud-rain": CloudRain,
  umbrella: Umbrella,
  "cloud-lightning": CloudLightning,
  trees: Trees,
  bird: Bird,
  bug: Bug,
  moon: Moon,
  wind: Wind,
  "tree-pine": TreePine,
};

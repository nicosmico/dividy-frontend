import {
  EllipsisVertical,
  Share,
  SquarePlus,
  type LucideIcon,
} from 'lucide-react';

import type { InstallPlatform } from './platform';

export interface GuideImage {
  /** Under `public/`, e.g. `/install/ios-safari-1.webp`. */
  src: string;
  /** Intrinsic size, so the page does not jump when it loads. */
  width: number;
  height: number;
  /** In Spanish: what the screenshot shows. */
  alt: string;
}

export interface GuideStep {
  text: string;
  /** The button to look for, drawn as on the phone. */
  icon?: LucideIcon;
  image?: GuideImage;
}

export interface Guide {
  /** The browser as people call it, e.g. "Safari". */
  browser: string;
  steps: GuideStep[];
}

/**
 * The install guide per browser. Screenshots are added by filling `image`
 * (put the file in `public/install/`), e.g.
 * `image: { src: '/install/ios-safari-1.webp', width: 390, height: 520, alt: '…' }`.
 * They only load when the guide is open (`loading="lazy"` inside the dialog).
 */
export const GUIDES: Partial<Record<InstallPlatform, Guide>> = {
  'ios-safari': {
    browser: 'Safari',
    steps: [
      {
        text: 'Toca el botón Compartir. Si no lo ves, toca primero ⋯ al lado de la dirección.',
        icon: Share,
      },
      {
        text: 'Desliza hacia abajo y toca «Agregar a inicio».',
        icon: SquarePlus,
      },
      {
        text: 'Deja activado «Abrir como app web» si aparece, y toca «Agregar».',
      },
    ],
  },
  'ios-chrome': {
    browser: 'Chrome',
    steps: [
      {
        text: 'Toca el botón Compartir, en la barra de la dirección.',
        icon: Share,
      },
      {
        text: 'Toca «Agregar a la pantalla de inicio». Si no aparece, toca «Ver más».',
        icon: SquarePlus,
      },
      { text: 'Toca «Agregar».' },
    ],
  },
  'ios-other': {
    browser: 'tu navegador',
    steps: [
      {
        text: 'Toca el botón Compartir (o el menú del navegador).',
        icon: Share,
      },
      {
        text: 'Toca «Agregar a inicio» o «Agregar a la pantalla de inicio».',
        icon: SquarePlus,
      },
      { text: 'Toca «Agregar».' },
    ],
  },
  'android-other': {
    browser: 'tu navegador',
    steps: [
      { text: 'Abre el menú del navegador.', icon: EllipsisVertical },
      { text: 'Toca «Instalar» o «Agregar a la pantalla de inicio».' },
    ],
  },
};

/** The guide for a platform; the prompt platform falls back to the Android one. */
export function guideFor(platform: InstallPlatform): Guide | undefined {
  if (platform === 'android-prompt') return GUIDES['android-other'];
  return GUIDES[platform];
}

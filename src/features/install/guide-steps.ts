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
  image?: GuideImage;
}

/**
 * The steps of the install guide. Screenshots are added by filling `image`
 * (put the file in `public/install/`), e.g.
 * `image: { src: '/install/ios-safari-1.webp', width: 390, height: 520, alt: '…' }`.
 * They only load when the guide is open (`loading="lazy"` inside the dialog).
 */
export const GUIDE_STEPS: Partial<Record<InstallPlatform, GuideStep[]>> = {
  'ios-safari': [
    { text: 'Toca el botón Compartir (o el menú ⋯ y luego Compartir).' },
    { text: 'Elige «Agregar a inicio».' },
    { text: 'Toca «Agregar». Divizy queda en tu pantalla de inicio.' },
  ],
  'ios-chrome': [
    { text: 'Toca el botón Compartir, al lado de la dirección.' },
    {
      text: 'Elige «Agregar a la pantalla de inicio» (si no aparece, toca «Ver más»).',
    },
    { text: 'Toca «Agregar».' },
  ],
  'ios-other': [
    { text: 'Toca el botón Compartir (o el menú del navegador).' },
    { text: 'Elige «Agregar a inicio» o «Agregar a la pantalla de inicio».' },
    { text: 'Toca «Agregar».' },
  ],
  'android-other': [
    { text: 'Abre el menú ⋮ del navegador.' },
    { text: 'Elige «Instalar» o «Agregar a la pantalla de inicio».' },
  ],
};

/** Steps for a platform; the prompt platform falls back to the Android ones. */
export function stepsFor(platform: InstallPlatform): GuideStep[] {
  if (platform === 'android-prompt') return GUIDE_STEPS['android-other'] ?? [];
  return GUIDE_STEPS[platform] ?? [];
}

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { STORAGE_KEY } from '@/data/local-storage-store';
import { RETURNING_USER_HEAD } from '../../scripts/prerender-lib.mjs';
import { holdPrerenderedPage } from './prerendered';

let root: HTMLElement;

beforeEach(() => {
  document.body.innerHTML =
    '<div id="root"><header>Divizy</header><main><h1>Hola</h1></main></div>';
  root = document.getElementById('root')!;
});
afterEach(() => {
  document.documentElement.removeAttribute('data-returning');
  document.body.innerHTML = '';
  vi.useRealTimers();
});

const cover = () => document.querySelector('[data-prerendered]');
const flush = () => Promise.resolve(); // MutationObserver callbacks run as microtasks

describe('holdPrerenderedPage', () => {
  it('mueve la página a una cubierta inerte y deja #root vacío para React', () => {
    holdPrerenderedPage(root);
    expect(root.childElementCount).toBe(0);
    expect(cover()?.textContent).toBe('DivizyHola');
    expect(cover()?.getAttribute('aria-hidden')).toBe('true');
    expect((cover() as HTMLElement).inert).toBe(true);
  });

  it('no hace nada si #root está vacío (el shell limpio)', () => {
    root.replaceChildren();
    holdPrerenderedPage(root);
    expect(cover()).toBeNull();
  });

  it('la cubierta sigue mientras la app muestra un esqueleto y sale con el contenido', async () => {
    holdPrerenderedPage(root);
    root.innerHTML =
      '<main><div role="status" aria-label="Cargando"></div></main>';
    await flush();
    expect(cover()).not.toBeNull();
    root.innerHTML = '<main><h1>Hola</h1></main>';
    await flush();
    expect(cover()).toBeNull();
  });

  it('un esqueleto con aria-busy (Mis grupos cargando) también la mantiene', async () => {
    holdPrerenderedPage(root);
    root.innerHTML = '<main><div aria-busy="true"></div></main>';
    await flush();
    expect(cover()).not.toBeNull();
    root.querySelector('div')!.removeAttribute('aria-busy');
    await flush();
    expect(cover()).toBeNull();
  });

  it('si la app nunca termina de cargar, la cubierta se va sola', () => {
    vi.useFakeTimers();
    holdPrerenderedPage(root);
    vi.advanceTimersByTime(5000);
    expect(cover()).toBeNull();
  });

  it('quien tiene grupos guardados no ve la bienvenida: se descarta sin cubierta', () => {
    document.documentElement.setAttribute('data-returning', '');
    holdPrerenderedPage(root);
    expect(cover()).toBeNull();
    expect(root.childElementCount).toBe(0);
    // Otherwise the CSS that hid the prerendered page would hide the app too.
    expect(document.documentElement.hasAttribute('data-returning')).toBe(false);
  });
});

describe('guardia de quien ya usa Divizy (en el head de /)', () => {
  const run = (stored: string | null) => {
    localStorage.clear();
    if (stored !== null) localStorage.setItem(STORAGE_KEY, stored);
    const script = /<script>([\s\S]*?)<\/script>/.exec(RETURNING_USER_HEAD)![1];
    new Function(script)();
    return document.documentElement.hasAttribute('data-returning');
  };
  afterEach(() => localStorage.clear());

  it('usa la misma clave que el almacenamiento', () => {
    expect(RETURNING_USER_HEAD).toContain(`getItem('${STORAGE_KEY}')`);
  });

  it.each([
    [null, false],
    ['{not json', false],
    [JSON.stringify({ version: 4, groups: [], snapshots: [] }), false],
    [JSON.stringify({ version: 4, groups: [{}], snapshots: [] }), true],
    [JSON.stringify({ version: 4, groups: [], snapshots: [{}] }), true],
    [JSON.stringify({ version: 3, groups: [{}] }), true],
  ])('almacenamiento %s -> data-returning %s', (stored, returning) => {
    expect(run(stored)).toBe(returning);
  });

  it('esconde el contenido prerenderizado con CSS antes del primer pintado', () => {
    expect(RETURNING_USER_HEAD).toContain('html[data-returning] #root > *');
  });
});

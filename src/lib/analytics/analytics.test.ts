import type { PostHog, PostHogConfig } from 'posthog-js';
import { describe, expect, it, vi } from 'vitest';

import { createAnalytics, MAX_QUEUED, type AnalyticsDeps } from './analytics';

function setup(overrides: Partial<AnalyticsDeps> = {}) {
  const posthog = {
    init: vi.fn(),
    capture: vi.fn(),
    captureException: vi.fn(),
    register: vi.fn(),
  };
  const idle: (() => void)[] = [];
  const loadPosthog = vi.fn(async () => posthog as unknown as PostHog);
  const analytics = createAnalytics({
    version: '2026.12.01.2',
    key: 'phc_abc',
    host: 'https://eu.i.posthog.com',
    webdriver: undefined,
    loadPosthog,
    whenIdle: (callback) => idle.push(callback),
    getLocation: () => ({
      origin: 'https://divizy.web.app',
      pathname: '/groups/abc_-X/balances',
    }),
    ...overrides,
  });
  /** Runs the idle callback and lets the load finish. */
  const loadNow = async () => {
    idle.forEach((callback) => callback());
    await vi.waitFor(() => expect(analytics.state).not.toBe('waiting'));
  };
  return { analytics, posthog, idle, loadPosthog, loadNow };
}

describe('desactivado', () => {
  it.each([
    ['clave vacía', { key: '' }],
    ['versión de desarrollo', { version: 'desarrollo' }],
    ['versión de vista previa', { version: 'Vista previa · PR 3' }],
    ['navegador automatizado', { webdriver: true }],
  ])('%s: nada se descarga ni se envía', async (_name, override) => {
    const { analytics, idle, loadPosthog, posthog } = setup(override);
    expect(analytics.init()).toBe(false);
    analytics.track('payment_recorded');
    analytics.captureError(new Error('x'));
    expect(idle).toHaveLength(0);
    expect(loadPosthog).not.toHaveBeenCalled();
    expect(posthog.capture).not.toHaveBeenCalled();
    expect(posthog.captureException).not.toHaveBeenCalled();
    expect(analytics.queued).toBe(0);
  });

  it('track y captureError no hacen nada si nunca se llamó a init', () => {
    const { analytics, posthog } = setup();
    analytics.track('payment_recorded');
    analytics.captureError(new Error('x'));
    expect(analytics.queued).toBe(0);
    expect(posthog.capture).not.toHaveBeenCalled();
  });
});

describe('activado', () => {
  it('carga posthog solo cuando el navegador está ocioso', async () => {
    const { analytics, idle, loadPosthog } = setup();
    expect(analytics.init()).toBe(true);
    expect(loadPosthog).not.toHaveBeenCalled();
    expect(idle).toHaveLength(1);
  });

  it('init se puede llamar dos veces sin cargar dos veces', () => {
    const { analytics, idle } = setup();
    analytics.init();
    analytics.init();
    expect(idle).toHaveLength(1);
  });

  it('los eventos anteriores a la carga esperan en una cola y se envían en orden', async () => {
    const { analytics, posthog, loadNow } = setup();
    analytics.init(() => ({ visit_number: '3', standalone: true }));
    analytics.track('group_created', { currency: 'CLP', member_count: 3 });
    analytics.captureError(new Error('boom'));
    analytics.track('payment_recorded');
    expect(analytics.queued).toBe(3);
    expect(posthog.capture).not.toHaveBeenCalled();

    await loadNow();

    expect(analytics.state).toBe('ready');
    expect(analytics.queued).toBe(0);
    expect(posthog.capture.mock.calls).toEqual([
      [
        'group_created',
        {
          currency: 'CLP',
          member_count: 3,
          visit_number: '3',
          standalone: true,
        },
      ],
      ['payment_recorded', { visit_number: '3', standalone: true }],
    ]);
    expect(posthog.captureException).toHaveBeenCalledWith(expect.any(Error));
  });

  it('después de la carga envía al tiro', async () => {
    const { analytics, posthog, loadNow } = setup();
    analytics.init();
    await loadNow();
    analytics.track('summary_shared');
    expect(posthog.capture).toHaveBeenCalledWith('summary_shared', {});
  });

  it('la cola tiene tope: se pierden los más antiguos', async () => {
    const { analytics, posthog, loadNow } = setup();
    analytics.init();
    for (let i = 0; i < MAX_QUEUED + 5; i++) {
      analytics.track('expense_added', {
        split_mode: 'equal',
        member_count: i,
      });
    }
    expect(analytics.queued).toBe(MAX_QUEUED);
    await loadNow();
    expect(posthog.capture).toHaveBeenCalledTimes(MAX_QUEUED);
    expect(posthog.capture.mock.calls[0][1]).toMatchObject({ member_count: 5 });
  });

  it('el $pageview lleva la ruta del momento en que ocurrió, como template y sin hash', async () => {
    let pathname = '/groups/abc_-X/balances';
    const { analytics, posthog, loadNow } = setup({
      getLocation: () => ({ origin: 'https://divizy.web.app', pathname }),
    });
    analytics.init();
    analytics.track('$pageview');
    pathname = '/preguntas';
    await loadNow();
    expect(posthog.capture).toHaveBeenCalledWith('$pageview', {
      $current_url: 'https://divizy.web.app/groups/[id]/balances',
      $pathname: '/groups/[id]/balances',
    });
  });

  it('si el contexto falla, el evento igual se envía', async () => {
    const { analytics, posthog, loadNow } = setup();
    analytics.init(() => {
      throw new Error('sin storage');
    });
    analytics.track('payment_recorded');
    await loadNow();
    expect(posthog.capture).toHaveBeenCalledWith('payment_recorded', {});
  });

  it('si posthog falla al enviar, la app no se entera', async () => {
    const { analytics, posthog, loadNow } = setup();
    analytics.init();
    await loadNow();
    posthog.capture.mockImplementation(() => {
      throw new Error('red');
    });
    expect(() => analytics.track('payment_recorded')).not.toThrow();
  });

  it('si no se puede descargar (bloqueador, sin conexión), se apaga en silencio', async () => {
    const { analytics, loadNow } = setup({
      loadPosthog: () => Promise.reject(new Error('blocked')),
    });
    analytics.init();
    analytics.track('payment_recorded');
    await loadNow();
    expect(analytics.state).toBe('off');
    expect(analytics.queued).toBe(0);
    expect(() => analytics.track('payment_recorded')).not.toThrow();
  });
});

describe('configuración de posthog-js', () => {
  async function initConfig() {
    const { analytics, posthog, loadNow } = setup();
    analytics.init();
    await loadNow();
    const [key, config] = posthog.init.mock.calls[0] as [
      string,
      Partial<PostHogConfig>,
    ];
    return { key, config, posthog };
  }

  it('sin cookies, sin id persistente, sin perfiles y sin captura automática', async () => {
    const { key, config } = await initConfig();
    expect(key).toBe('phc_abc');
    expect(config).toMatchObject({
      api_host: 'https://eu.i.posthog.com',
      persistence: 'memory',
      person_profiles: 'never',
      autocapture: false,
      capture_pageview: false,
      capture_pageleave: false,
      capture_heatmaps: false,
      capture_dead_clicks: false,
      capture_performance: false,
      disable_session_recording: true,
      disable_surveys: true,
      advanced_disable_flags: true,
      disable_external_dependency_loading: true,
    });
  });

  it('captura las excepciones no atrapadas, no los console.error', async () => {
    const { config } = await initConfig();
    expect(config.capture_exceptions).toMatchObject({
      capture_unhandled_errors: true,
      capture_unhandled_rejections: true,
      capture_console_errors: false,
    });
  });

  it('before_send sanitiza, y registra app y version como propiedades globales', async () => {
    const { config, posthog } = await initConfig();
    const sent = config.before_send as (cr: unknown) => {
      properties: Record<string, unknown>;
    } | null;
    expect(
      sent({
        uuid: '1',
        event: '$pageview',
        properties: { $current_url: 'https://a.app/shared#v3.S' },
      })?.properties.$current_url
    ).toBe('https://a.app/shared');
    expect(
      sent({ uuid: '2', event: '$autocapture', properties: {} })
    ).toBeNull();

    const loaded = config.loaded as (ph: unknown) => void;
    loaded(posthog);
    expect(posthog.register).toHaveBeenCalledWith({
      app: 'divizy',
      version: '2026.12.01.2',
    });
  });

  it('nunca se llama a identify', async () => {
    const { posthog } = await initConfig();
    expect('identify' in posthog).toBe(false);
  });
});

describe('tipos', () => {
  it('solo acepta los eventos y propiedades permitidos', () => {
    const { analytics } = setup();
    analytics.track('payment_recorded');
    analytics.track('group_created', { currency: 'CLP', member_count: 2 });
    analytics.track('expense_added', { split_mode: 'exact', member_count: 4 });
    analytics.track('install_clicked', {
      platform: 'ios-safari',
      source: 'card',
    });
    analytics.track('install_prompt_answered', {
      outcome: 'accepted',
      source: 'header',
    });
    analytics.track('first_opened_as_app');

    // @ts-expect-error: no existe ese evento
    analytics.track('algo_inventado');
    // @ts-expect-error: un evento sin propiedades no admite ninguna
    analytics.track('payment_recorded', { amount: 5000 });
    analytics.track('group_created', {
      currency: 'CLP',
      member_count: 2,
      // @ts-expect-error: no hay dónde poner nombres de grupos
      name: 'Casa',
    });
    analytics.track('expense_added', {
      split_mode: 'equal',
      member_count: 2,
      // @ts-expect-error: tampoco descripciones ni montos
      description: 'Asado',
      amount: 9000,
    });
    // @ts-expect-error: la moneda es un código válido
    analytics.track('group_created', { currency: 'Pesos', member_count: 2 });
    // @ts-expect-error: faltan propiedades
    analytics.track('install_clicked', { platform: 'ios-safari' });
  });
});

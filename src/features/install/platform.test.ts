import { describe, expect, it } from 'vitest';

import {
  canInvite,
  detectInstallPlatform,
  type InstallPlatform,
} from './platform';

const IPHONE_SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const IPAD_DESKTOP_MODE =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15';
const IPHONE_CHROME =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.6478.153 Mobile/15E148 Safari/604.1';
const IPAD_CHROME =
  'Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.6478.153 Mobile/15E148 Safari/604.1';
const IPHONE_FIREFOX =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/127.0 Mobile/15E148 Safari/605.1.15';
const IPHONE_EDGE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 EdgiOS/126.2592.87 Mobile/15E148 Safari/605.1.15';
const IPHONE_INSTAGRAM =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 330.0.0.20.113 (iPhone14,5; iOS 17_5; es_CL; es; scale=3.00; 1170x2532; 570876830)';
const IPHONE_FACEBOOK =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/460.0.0.40.108;FBBV/591253422;FBDV/iPhone14,5;FBMD/iPhone;FBSN/iOS;FBSV/17.5;FBSS/3;FBID/phone;FBLC/es_LA]';
const IPHONE_WEBVIEW =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148';
const IPHONE_LINE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari Line/14.8.0';
const ANDROID_CHROME =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.6478.122 Mobile Safari/537.36';
const ANDROID_FIREFOX =
  'Mozilla/5.0 (Android 14; Mobile; rv:127.0) Gecko/127.0 Firefox/127.0';
const ANDROID_INSTAGRAM =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP1A.240505.005; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.6478.122 Mobile Safari/537.36 Instagram 330.0.0.40.109 Android (34/14; 420dpi; 1080x2400; Google/google; Pixel 8; shiba; shiba; es_CL; 590000000)';
const ANDROID_WEBVIEW =
  'Mozilla/5.0 (Linux; Android 14; SM-S911B Build/UP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.6478.122 Mobile Safari/537.36';
const WINDOWS_CHROME =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
const MAC_SAFARI =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15';

interface Case {
  name: string;
  userAgent: string;
  maxTouchPoints?: number;
  isStandalone?: boolean;
  hasInstallPrompt?: boolean;
  expected: InstallPlatform;
}

const CASES: Case[] = [
  {
    name: 'iPhone Safari',
    userAgent: IPHONE_SAFARI,
    maxTouchPoints: 5,
    expected: 'ios-safari',
  },
  {
    name: 'iPad Safari como Mac (modo escritorio)',
    userAgent: IPAD_DESKTOP_MODE,
    maxTouchPoints: 5,
    expected: 'ios-safari',
  },
  {
    name: 'Mac con Safari (sin pantalla táctil)',
    userAgent: MAC_SAFARI,
    maxTouchPoints: 0,
    expected: 'unsupported',
  },
  {
    name: 'iPhone Chrome',
    userAgent: IPHONE_CHROME,
    maxTouchPoints: 5,
    expected: 'ios-chrome',
  },
  {
    name: 'iPad Chrome',
    userAgent: IPAD_CHROME,
    maxTouchPoints: 5,
    expected: 'ios-chrome',
  },
  {
    name: 'iPhone Firefox',
    userAgent: IPHONE_FIREFOX,
    maxTouchPoints: 5,
    expected: 'ios-other',
  },
  {
    name: 'iPhone Edge',
    userAgent: IPHONE_EDGE,
    maxTouchPoints: 5,
    expected: 'ios-other',
  },
  {
    name: 'Instagram en iPhone',
    userAgent: IPHONE_INSTAGRAM,
    maxTouchPoints: 5,
    expected: 'in-app',
  },
  {
    name: 'Facebook en iPhone',
    userAgent: IPHONE_FACEBOOK,
    maxTouchPoints: 5,
    expected: 'in-app',
  },
  {
    name: 'LINE en iPhone',
    userAgent: IPHONE_LINE,
    maxTouchPoints: 5,
    expected: 'in-app',
  },
  {
    name: 'webview de iOS sin Safari/',
    userAgent: IPHONE_WEBVIEW,
    maxTouchPoints: 5,
    expected: 'in-app',
  },
  {
    name: 'Instagram en Android',
    userAgent: ANDROID_INSTAGRAM,
    maxTouchPoints: 5,
    expected: 'in-app',
  },
  {
    name: 'WebView de Android',
    userAgent: ANDROID_WEBVIEW,
    maxTouchPoints: 5,
    expected: 'in-app',
  },
  {
    name: 'Android Chrome sin evento',
    userAgent: ANDROID_CHROME,
    maxTouchPoints: 5,
    expected: 'android-other',
  },
  {
    name: 'Android Firefox',
    userAgent: ANDROID_FIREFOX,
    maxTouchPoints: 5,
    expected: 'android-other',
  },
  {
    name: 'Android Chrome con evento capturado',
    userAgent: ANDROID_CHROME,
    maxTouchPoints: 5,
    hasInstallPrompt: true,
    expected: 'android-prompt',
  },
  {
    name: 'Chrome de escritorio con evento capturado (no invitamos en computador)',
    userAgent: WINDOWS_CHROME,
    hasInstallPrompt: true,
    expected: 'unsupported',
  },
  {
    name: 'Windows Chrome sin evento',
    userAgent: WINDOWS_CHROME,
    expected: 'unsupported',
  },
  { name: 'userAgent vacío', userAgent: '', expected: 'unsupported' },
  {
    name: 'iPhone Safari ya instalada',
    userAgent: IPHONE_SAFARI,
    maxTouchPoints: 5,
    isStandalone: true,
    expected: 'installed',
  },
  {
    name: 'Android ya instalada, aunque quede un evento',
    userAgent: ANDROID_CHROME,
    maxTouchPoints: 5,
    isStandalone: true,
    hasInstallPrompt: true,
    expected: 'installed',
  },
];

describe('detectInstallPlatform', () => {
  it.each(CASES)('$name → $expected', (c) => {
    expect(
      detectInstallPlatform({
        userAgent: c.userAgent,
        maxTouchPoints: c.maxTouchPoints ?? 0,
        isStandalone: c.isStandalone ?? false,
        hasInstallPrompt: c.hasInstallPrompt ?? false,
      })
    ).toBe(c.expected);
  });
});

describe('canInvite', () => {
  it.each([
    ['installed', false],
    ['unsupported', false],
    ['android-prompt', true],
    ['ios-safari', true],
    ['ios-chrome', true],
    ['ios-other', true],
    ['in-app', true],
    ['android-other', true],
  ] as const)('%s → %s', (platform, expected) => {
    expect(canInvite(platform)).toBe(expected);
  });
});

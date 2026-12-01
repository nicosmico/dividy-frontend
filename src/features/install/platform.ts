/**
 * Which way (if any) the person has to put Divizy on their home screen.
 * Pure: everything comes in as arguments, so it is table-tested with real
 * user agents.
 */
export type InstallPlatform =
  /** Already running as an installed app. */
  | 'installed'
  /** The browser gave us `beforeinstallprompt`: one tap installs. */
  | 'android-prompt'
  | 'ios-safari'
  | 'ios-chrome'
  /** Firefox, Edge, Opera... on iOS: generic steps. */
  | 'ios-other'
  /** Instagram, Facebook, etc.: they cannot install; open it in a browser. */
  | 'in-app'
  /** Android without a captured prompt (Firefox, or the prompt was used). */
  | 'android-other'
  /** Desktop or anything else: show nothing, anywhere. */
  | 'unsupported';

export interface InstallPlatformInput {
  userAgent: string;
  maxTouchPoints: number;
  isStandalone: boolean;
  hasInstallPrompt: boolean;
}

/**
 * In-app browsers (webviews inside another app) we are sure about; their user
 * agents carry these markers: Instagram, Facebook (`FBAN`, `FBAV`, `FB_IAB`),
 * LINE (`Line/`), WeChat (`MicroMessenger`) and Snapchat. On Android, any
 * WebView says `; wv)`; on iOS, a webview has no `Safari/` token. WhatsApp and
 * Telegram open links in the real browser, so they need no entry. Not listed
 * on purpose (unsure of their user agent): TikTok, X, Gmail, Google app.
 */
const IN_APP = /Instagram|FBAN|FBAV|FB_IAB|Line\/|MicroMessenger|Snapchat/;
const ANDROID_WEBVIEW = /; wv\)/;
const IOS_OTHER_BROWSER = /FxiOS|EdgiOS|OPiOS|OPT\//;

function isIos(userAgent: string, maxTouchPoints: number): boolean {
  if (/iPhone|iPad|iPod/.test(userAgent)) return true;
  // iPadOS asks for desktop sites by default and reports a Mac.
  return /Macintosh/.test(userAgent) && maxTouchPoints > 1;
}

export function detectInstallPlatform({
  userAgent,
  maxTouchPoints,
  isStandalone,
  hasInstallPrompt,
}: InstallPlatformInput): InstallPlatform {
  if (isStandalone) return 'installed';
  // Only phones: a computer's browser can install too, but we don't invite there.
  if (hasInstallPrompt && /Android/.test(userAgent)) return 'android-prompt';
  if (IN_APP.test(userAgent) || ANDROID_WEBVIEW.test(userAgent)) {
    return 'in-app';
  }
  if (isIos(userAgent, maxTouchPoints)) {
    if (/CriOS/.test(userAgent)) return 'ios-chrome';
    if (IOS_OTHER_BROWSER.test(userAgent)) return 'ios-other';
    return /Safari\//.test(userAgent) ? 'ios-safari' : 'in-app';
  }
  if (/Android/.test(userAgent)) return 'android-other';
  return 'unsupported';
}

/** `true` when there is something to offer (an install, steps, or "open in a browser"). */
export function canInvite(platform: InstallPlatform): boolean {
  return platform !== 'installed' && platform !== 'unsupported';
}

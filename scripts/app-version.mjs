import { execFileSync } from 'node:child_process';

const TIME_ZONE = 'America/Santiago';
const DEV_VERSION = 'desarrollo';
// How many commits of history are read; more than the commits of one day.
const HISTORY_DEPTH = 200;

/** `YYYY-MM-DD` of an instant, seen on the wall clock of `timeZone`. */
function calendarDate(isoDate, timeZone) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(isoDate));
  const get = (type) => parts.find((p) => p.type === type).value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/**
 * `YYYY.MM.DD.N`: the date of HEAD in `timeZone` and N, the number of
 * first-parent commits (HEAD included) made that same day there.
 */
export function formatVersion({
  headDate,
  firstParentDates,
  timeZone = TIME_ZONE,
}) {
  const day = calendarDate(headDate, timeZone);
  const count = firstParentDates.filter(
    (date) => calendarDate(date, timeZone) === day
  ).length;
  return `${day.replaceAll('-', '.')}.${Math.max(count, 1)}`;
}

function readFirstParentDates() {
  const output = execFileSync(
    'git',
    [
      'log',
      '--first-parent',
      '--format=%cI',
      '-n',
      String(HISTORY_DEPTH),
      'HEAD',
    ],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
  );
  return output.split('\n').filter(Boolean);
}

/** The version shown in the app, from the build environment. Never throws. */
export function getAppVersion(env = process.env) {
  if (env.APP_VERSION) return env.APP_VERSION;
  if (
    env.GITHUB_EVENT_NAME === 'push' &&
    env.GITHUB_REF === 'refs/heads/main'
  ) {
    try {
      const dates = readFirstParentDates();
      if (dates.length === 0) return DEV_VERSION;
      return formatVersion({
        headDate: dates[0],
        firstParentDates: dates,
        timeZone: TIME_ZONE,
      });
    } catch {
      return DEV_VERSION;
    }
  }
  if (env.GITHUB_EVENT_NAME === 'pull_request') {
    const match = /^refs\/pull\/(\d+)\//.exec(env.GITHUB_REF ?? '');
    if (match) return `Vista previa · PR ${match[1]}`;
  }
  return DEV_VERSION;
}

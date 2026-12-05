// Which file of dist/ answers each path. firebase.json says the same with
// rewrites (scripts/hosting.test.mjs checks they agree); `vite preview` and the
// test server (e2e/dist-server.ts) use this function. See ADR 0015.

/** Public pages that are prerendered at build: path -> file in dist/. */
export const PRERENDERED_FILES = {
  '/': 'index.html',
  '/preguntas': 'preguntas.html',
};

/** The clean app shell: React Router decides everything else. */
export const SHELL_FILE = 'app.html';

/**
 * File of dist/ for a pathname, or `undefined` when it is a real file (has a
 * dot: assets, sw.js, the manifest...). `exists(file)` says whether a
 * prerendered file was built; without it the path gets the shell.
 */
export function fileForPath(pathname, exists = () => true) {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (path.includes('.')) return undefined;
  const prerendered = PRERENDERED_FILES[path];
  if (prerendered && exists(prerendered)) return prerendered;
  return SHELL_FILE;
}

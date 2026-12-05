export const PRERENDERED_FILES: Record<string, string>;
export const SHELL_FILE: string;
export function fileForPath(
  pathname: string,
  exists?: (file: string) => boolean
): string | undefined;

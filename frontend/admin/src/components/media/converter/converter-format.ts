/** "82 KB", "4.0 MB", "174 MB": one decimal below 10, whole numbers above. */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const shown = value < 10 && unit > 0 ? value.toFixed(1) : Math.round(value).toString();
  return `${shown} ${units[unit]}`;
}

/** "−98%" (true minus sign), or null when nothing was saved. */
export function formatSaving(originalBytes: number, outputBytes: number): string | null {
  if (originalBytes <= 0 || outputBytes >= originalBytes) return null;
  return `−${Math.round((1 - outputBytes / originalBytes) * 100)}%`;
}

/**
 * Areas (thanas/upazilas) that match the typed text: case-insensitive, anywhere in the name,
 * names that start with the text first. Empty text, or text that already is one of the areas,
 * lists them all so the admin can still change the pick.
 */
export function filterAreas(areas: readonly string[], text: string): string[] {
  const query = text.trim().toLowerCase();
  if (!query || areas.some((area) => area.toLowerCase() === query)) return [...areas];
  const starts: string[] = [];
  const contains: string[] = [];
  for (const area of areas) {
    const name = area.toLowerCase();
    if (name.startsWith(query)) starts.push(area);
    else if (name.includes(query)) contains.push(area);
  }
  return [...starts, ...contains];
}

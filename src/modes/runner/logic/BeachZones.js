// The harbor starts at the first river segment, which carries the coastal portal.
export const BEACH_PORTAL_SECTION = 6;

export function beachZone(section) {
  if (section >= BEACH_PORTAL_SECTION && section < 10) return 'harbor';
  return 'beach';
}

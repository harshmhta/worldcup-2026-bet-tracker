// Real, verified team + group data for the North America 2026 tournament.
// Group draw held Dec 5 2025; all 48 slots resolved. ISO 3166-1 alpha-2 codes
// drive flag images via FlagCDN (public-domain national flags).
// Source: Wikipedia per-group articles (verified during grounding research).

export interface Team {
  name: string;
  iso2: string; // lowercase, for https://flagcdn.com/{size}/{iso2}.png
  group: string;
  note?: string; // host / holders, etc.
}

export const TEAMS: Team[] = [
  // Group A
  { name: "Mexico", iso2: "mx", group: "A", note: "Co-host" },
  { name: "South Africa", iso2: "za", group: "A" },
  { name: "South Korea", iso2: "kr", group: "A" },
  { name: "Czech Republic", iso2: "cz", group: "A" },
  // Group B
  { name: "Canada", iso2: "ca", group: "B", note: "Co-host" },
  { name: "Bosnia and Herzegovina", iso2: "ba", group: "B" },
  { name: "Qatar", iso2: "qa", group: "B" },
  { name: "Switzerland", iso2: "ch", group: "B" },
  // Group C
  { name: "Brazil", iso2: "br", group: "C" },
  { name: "Morocco", iso2: "ma", group: "C" },
  { name: "Haiti", iso2: "ht", group: "C" },
  { name: "Scotland", iso2: "gb-sct", group: "C" },
  // Group D
  { name: "United States", iso2: "us", group: "D", note: "Co-host" },
  { name: "Paraguay", iso2: "py", group: "D" },
  { name: "Australia", iso2: "au", group: "D" },
  { name: "Turkey", iso2: "tr", group: "D" },
  // Group E
  { name: "Germany", iso2: "de", group: "E" },
  { name: "Curacao", iso2: "cw", group: "E" },
  { name: "Ivory Coast", iso2: "ci", group: "E" },
  { name: "Ecuador", iso2: "ec", group: "E" },
  // Group F
  { name: "Netherlands", iso2: "nl", group: "F" },
  { name: "Japan", iso2: "jp", group: "F" },
  { name: "Sweden", iso2: "se", group: "F" },
  { name: "Tunisia", iso2: "tn", group: "F" },
  // Group G
  { name: "Belgium", iso2: "be", group: "G" },
  { name: "Egypt", iso2: "eg", group: "G" },
  { name: "Iran", iso2: "ir", group: "G" },
  { name: "New Zealand", iso2: "nz", group: "G" },
  // Group H
  { name: "Spain", iso2: "es", group: "H" },
  { name: "Cape Verde", iso2: "cv", group: "H" },
  { name: "Saudi Arabia", iso2: "sa", group: "H" },
  { name: "Uruguay", iso2: "uy", group: "H" },
  // Group I
  { name: "France", iso2: "fr", group: "I" },
  { name: "Senegal", iso2: "sn", group: "I" },
  { name: "Iraq", iso2: "iq", group: "I" },
  { name: "Norway", iso2: "no", group: "I" },
  // Group J
  { name: "Argentina", iso2: "ar", group: "J", note: "Holders" },
  { name: "Algeria", iso2: "dz", group: "J" },
  { name: "Austria", iso2: "at", group: "J" },
  { name: "Jordan", iso2: "jo", group: "J" },
  // Group K
  { name: "Portugal", iso2: "pt", group: "K" },
  { name: "DR Congo", iso2: "cd", group: "K" },
  { name: "Uzbekistan", iso2: "uz", group: "K" },
  { name: "Colombia", iso2: "co", group: "K" },
  // Group L
  { name: "England", iso2: "gb-eng", group: "L" },
  { name: "Croatia", iso2: "hr", group: "L" },
  { name: "Ghana", iso2: "gh", group: "L" },
  { name: "Panama", iso2: "pa", group: "L" },
];

export const GROUPS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L"] as const;

const BY_NAME = new Map(TEAMS.map((t) => [t.name, t]));

export function teamByName(name: string): Team | undefined {
  return BY_NAME.get(name);
}

export function iso2For(name: string): string | null {
  return BY_NAME.get(name)?.iso2 ?? null;
}

export function teamsInGroup(group: string): Team[] {
  return TEAMS.filter((t) => t.group === group);
}

/**
 * FlagCDN URL for a team. England/Scotland use the GB sub-region codes
 * (gb-eng, gb-sct) which FlagCDN supports; everything else is alpha-2.
 */
export function flagUrl(iso2: string, size: "w20" | "w40" | "w80" | "w160" = "w80"): string {
  return `https://flagcdn.com/${size}/${iso2}.png`;
}

import { daysUntil, type Hackathon } from "./hackathons";

export type SkillFilter = "All" | Hackathon["skill_level"];
export type ModeFilter = "All" | Hackathon["mode"];
export type SortKey = "deadline" | "newest";

export type HackathonFilters = {
  skill: SkillFilter;
  mode: ModeFilter;
  location: string;
  platforms: string[];
  sort: SortKey;
};

const lc = (v: string | null | undefined) => (v ?? "").toLowerCase();

/** Free-text search across title, description, tags and location. */
export function matchesSearch(h: Hackathon, search: string): boolean {
  const q = search.trim().toLowerCase();
  if (!q) return true;
  return (
    lc(h.title).includes(q) ||
    lc(h.description).includes(q) ||
    (h.tags ?? []).some((t) => lc(t).includes(q)) ||
    lc(h.city).includes(q) ||
    lc(h.country).includes(q)
  );
}

export function filterBySkill(list: Hackathon[], skill: SkillFilter): Hackathon[] {
  if (skill === "All") return list;
  return list.filter((h) => h.skill_level === skill);
}

export function filterByMode(list: Hackathon[], mode: ModeFilter): Hackathon[] {
  if (mode === "All") return list;
  return list.filter((h) => h.mode === mode);
}

/**
 * Location filter. Online hackathons have no physical location, so they are
 * excluded whenever a location query is present.
 */
export function filterByLocation(list: Hackathon[], location: string): Hackathon[] {
  const q = location.trim().toLowerCase();
  if (!q) return list;
  return list.filter(
    (h) => h.mode !== "Online" && (lc(h.city).includes(q) || lc(h.country).includes(q)),
  );
}

export function filterByPlatforms(list: Hackathon[], platforms: string[]): Hackathon[] {
  if (!platforms.length) return list;
  return list.filter((h) => platforms.includes(h.source_platform));
}

/** A hackathon is expired once its registration deadline is in the past. */
export function isExpired(h: Hackathon, now: Date = new Date()): boolean {
  if (!h.registration_deadline) return false;
  const d = daysUntil(h.registration_deadline, now);
  return d !== null && d < 0;
}

export function excludeExpired(list: Hackathon[], now: Date = new Date()): Hackathon[] {
  return list.filter((h) => !isExpired(h, now));
}

/** Soonest deadline first; entries without a deadline sort last. */
export function sortByDeadline(list: Hackathon[]): Hackathon[] {
  return [...list].sort((a, b) =>
    (a.registration_deadline ?? "9999-12-31").localeCompare(
      b.registration_deadline ?? "9999-12-31",
    ),
  );
}

/** Most recently added first. */
export function sortByNewest(list: Hackathon[]): Hackathon[] {
  return [...list].sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""));
}

/** Stable key used to detect the same event arriving from multiple sources. */
export function dedupeKey(h: Pick<Hackathon, "title" | "event_start">): string {
  return `${h.title.trim().toLowerCase().replace(/\s+/g, " ")}|${h.event_start ?? ""}`;
}

/** Keeps the first occurrence of each title + start date pair. */
export function dedupeHackathons(list: Hackathon[]): Hackathon[] {
  const seen = new Set<string>();
  return list.filter((h) => {
    const key = dedupeKey(h);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Full pipeline used by the listing UI. */
export function applyHackathonFilters(
  list: Hackathon[],
  filters: HackathonFilters,
  search = "",
): Hackathon[] {
  let out = list.filter((h) => matchesSearch(h, search));
  out = filterBySkill(out, filters.skill);
  out = filterByMode(out, filters.mode);
  out = filterByLocation(out, filters.location);
  out = filterByPlatforms(out, filters.platforms);
  return filters.sort === "deadline" ? sortByDeadline(out) : sortByNewest(out);
}

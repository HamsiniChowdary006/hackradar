import { describe, it, expect } from "vitest";
import type { Hackathon } from "./hackathons";
import {
  applyHackathonFilters,
  dedupeHackathons,
  dedupeKey,
  excludeExpired,
  filterByLocation,
  filterByMode,
  filterByPlatforms,
  filterBySkill,
  isExpired,
  matchesSearch,
  sortByDeadline,
  sortByNewest,
  type HackathonFilters,
} from "./hackathon-filters";

const NOW = new Date("2026-09-23T10:00:00Z");

function make(p: Partial<Hackathon> & { id: string }): Hackathon {
  return {
    title: "Untitled",
    description: null,
    source_platform: "Devpost",
    source_url: "https://example.com",
    skill_level: "Beginner",
    mode: "Online",
    city: null,
    country: null,
    registration_deadline: null,
    event_start: null,
    event_end: null,
    tags: null,
    fee: null,
    is_active: true,
    scraped_at: null,
    created_at: "2026-01-01T00:00:00Z",
    ...p,
  } as Hackathon;
}

const beginnerOnline = make({
  id: "1",
  title: "AI Starter Jam",
  skill_level: "Beginner",
  mode: "Online",
  registration_deadline: "2026-10-01",
  created_at: "2026-09-01T00:00:00Z",
  tags: ["ai", "beginner"],
  source_platform: "Devpost",
});
const mediumOfflineBLR = make({
  id: "2",
  title: "Bangalore Build Fest",
  skill_level: "Medium",
  mode: "Offline",
  city: "Bangalore",
  country: "India",
  registration_deadline: "2026-09-25",
  created_at: "2026-09-10T00:00:00Z",
  source_platform: "Unstop",
});
const advancedHybridBerlin = make({
  id: "3",
  title: "Berlin Deep Hack",
  skill_level: "Advanced",
  mode: "Hybrid",
  city: "Berlin",
  country: "Germany",
  registration_deadline: "2026-12-15",
  created_at: "2026-09-20T00:00:00Z",
  source_platform: "MLH",
});
const expiredOne = make({
  id: "4",
  title: "Past Event",
  mode: "Offline",
  city: "Delhi",
  country: "India",
  registration_deadline: "2026-09-01",
  created_at: "2026-08-01T00:00:00Z",
});
const noDeadline = make({ id: "5", title: "Rolling Hack", registration_deadline: null });

const all = [beginnerOnline, mediumOfflineBLR, advancedHybridBerlin, expiredOne, noDeadline];

const baseFilters: HackathonFilters = {
  skill: "All",
  mode: "All",
  location: "",
  platforms: [],
  sort: "deadline",
};

describe("filterBySkill", () => {
  it("returns everything for All", () => {
    expect(filterBySkill(all, "All")).toHaveLength(all.length);
  });

  it.each([
    ["Beginner", ["1", "4", "5"]],
    ["Medium", ["2"]],
    ["Advanced", ["3"]],
  ] as const)("filters %s", (skill, ids) => {
    expect(filterBySkill(all, skill).map((h) => h.id)).toEqual(ids);
  });

  it("handles an empty list", () => {
    expect(filterBySkill([], "Advanced")).toEqual([]);
  });
});

describe("filterByMode", () => {
  it("returns everything for All", () => {
    expect(filterByMode(all, "All")).toHaveLength(all.length);
  });

  it.each([
    ["Online", ["1", "5"]],
    ["Offline", ["2", "4"]],
    ["Hybrid", ["3"]],
  ] as const)("filters %s", (mode, ids) => {
    expect(filterByMode(all, mode).map((h) => h.id)).toEqual(ids);
  });
});

describe("filterByLocation", () => {
  it("is a no-op when blank or whitespace only", () => {
    expect(filterByLocation(all, "")).toHaveLength(all.length);
    expect(filterByLocation(all, "   ")).toHaveLength(all.length);
  });

  it("matches city case-insensitively", () => {
    expect(filterByLocation(all, "bangalore").map((h) => h.id)).toEqual(["2"]);
  });

  it("matches country and partial input", () => {
    expect(filterByLocation(all, "Indi").map((h) => h.id)).toEqual(["2", "4"]);
  });

  it("matches hybrid events too", () => {
    expect(filterByLocation(all, "berlin").map((h) => h.id)).toEqual(["3"]);
  });

  it("excludes online events with null city/country instead of crashing", () => {
    expect(filterByLocation(all, "a").some((h) => h.mode === "Online")).toBe(false);
  });
});

describe("filterByPlatforms", () => {
  it("returns everything when no platform is selected", () => {
    expect(filterByPlatforms(all, [])).toHaveLength(all.length);
  });

  it("keeps only the selected platforms", () => {
    expect(filterByPlatforms(all, ["Unstop", "MLH"]).map((h) => h.id)).toEqual(["2", "3"]);
  });
});

describe("sorting", () => {
  it("sorts by soonest deadline first and pushes missing deadlines last", () => {
    expect(sortByDeadline(all).map((h) => h.id)).toEqual(["4", "2", "1", "3", "5"]);
  });

  it("does not mutate the input array", () => {
    const input = [...all];
    sortByDeadline(input);
    expect(input.map((h) => h.id)).toEqual(all.map((h) => h.id));
  });

  it("sorts newest first by created_at", () => {
    expect(sortByNewest(all).map((h) => h.id)).toEqual(["3", "2", "1", "4", "5"]);
  });

  it("handles an empty list", () => {
    expect(sortByDeadline([])).toEqual([]);
    expect(sortByNewest([])).toEqual([]);
  });
});

describe("expiry", () => {
  it("marks past deadlines as expired", () => {
    expect(isExpired(expiredOne, NOW)).toBe(true);
  });

  it("treats today's deadline as still open", () => {
    expect(isExpired(make({ id: "t", registration_deadline: "2026-09-23" }), NOW)).toBe(false);
  });

  it("treats a missing deadline as not expired", () => {
    expect(isExpired(noDeadline, NOW)).toBe(false);
  });

  it("excludes only expired entries", () => {
    expect(excludeExpired(all, NOW).map((h) => h.id)).toEqual(["1", "2", "3", "5"]);
  });
});

describe("search", () => {
  it("matches title, tags, description and location", () => {
    expect(matchesSearch(beginnerOnline, "starter")).toBe(true);
    expect(matchesSearch(beginnerOnline, "AI")).toBe(true);
    expect(matchesSearch(mediumOfflineBLR, "india")).toBe(true);
    expect(matchesSearch(mediumOfflineBLR, "quantum")).toBe(false);
  });

  it("matches everything for an empty query and tolerates null fields", () => {
    expect(matchesSearch(noDeadline, "")).toBe(true);
    expect(matchesSearch(noDeadline, "  ")).toBe(true);
    expect(matchesSearch(noDeadline, "berlin")).toBe(false);
  });
});

describe("dedupe", () => {
  it("builds a normalised key from title and start date", () => {
    expect(dedupeKey({ title: "  Hack   Day ", event_start: "2026-10-01" })).toBe(
      "hack day|2026-10-01",
    );
  });

  it("drops later duplicates sharing title and start date", () => {
    const a = make({ id: "a", title: "Hack Day", event_start: "2026-10-01" });
    const b = make({ id: "b", title: "hack  day", event_start: "2026-10-01" });
    const c = make({ id: "c", title: "Hack Day", event_start: "2026-11-01" });
    expect(dedupeHackathons([a, b, c]).map((h) => h.id)).toEqual(["a", "c"]);
  });

  it("handles an empty list", () => {
    expect(dedupeHackathons([])).toEqual([]);
  });
});

describe("applyHackathonFilters", () => {
  it("returns everything sorted by deadline with default filters", () => {
    expect(applyHackathonFilters(all, baseFilters).map((h) => h.id)).toEqual([
      "4",
      "2",
      "1",
      "3",
      "5",
    ]);
  });

  it("combines skill and mode", () => {
    const out = applyHackathonFilters(all, {
      ...baseFilters,
      skill: "Medium",
      mode: "Offline",
    });
    expect(out.map((h) => h.id)).toEqual(["2"]);
  });

  it("returns nothing when combined filters conflict", () => {
    const out = applyHackathonFilters(all, {
      ...baseFilters,
      skill: "Advanced",
      mode: "Online",
    });
    expect(out).toEqual([]);
  });

  it("combines location, platform and search", () => {
    const out = applyHackathonFilters(
      all,
      { ...baseFilters, mode: "Offline", location: "india", platforms: ["Unstop"] },
      "build",
    );
    expect(out.map((h) => h.id)).toEqual(["2"]);
  });

  it("honours the newest sort key", () => {
    const out = applyHackathonFilters(all, { ...baseFilters, sort: "newest" });
    expect(out.map((h) => h.id)).toEqual(["3", "2", "1", "4", "5"]);
  });

  it("handles an empty source list", () => {
    expect(applyHackathonFilters([], baseFilters)).toEqual([]);
  });
});

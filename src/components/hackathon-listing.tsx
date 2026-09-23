import { useMemo, useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { hackathonsQuery, type Hackathon } from "@/lib/hackathons";
import { applyHackathonFilters } from "@/lib/hackathon-filters";
import { HackathonCard } from "./hackathon-card";
import { FilterBar, defaultFilters, type Filters } from "./filter-bar";
import { HackathonDetailModal } from "./hackathon-detail-modal";

export function HackathonListing({
  search,
  filterFn,
  emptyLabel = "No hackathons match your filters.",
}: {
  search: string;
  filterFn?: (h: Hackathon) => boolean;
  emptyLabel?: string;
}) {
  const { data } = useSuspenseQuery(hackathonsQuery);
  const [filters, setFilters] = useState<Filters>(defaultFilters);
  const [selected, setSelected] = useState<Hackathon | null>(null);

  const filtered = useMemo(() => {
    const base = filterFn ? data.filter(filterFn) : data;
    return applyHackathonFilters(base, filters, search);
  }, [data, filters, search, filterFn]);

  return (
    <div className="space-y-6">
      <FilterBar filters={filters} onChange={setFilters} />
      {filtered.length === 0 ? (
        <div className="neu-card p-12 text-center text-muted-foreground">{emptyLabel}</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5 md:gap-6">
          {filtered.map((h) => (
            <HackathonCard key={h.id} h={h} onOpen={setSelected} />
          ))}
        </div>
      )}
      <HackathonDetailModal
        hackathon={selected}
        onOpenChange={(o) => !o && setSelected(null)}
      />
    </div>
  );
}

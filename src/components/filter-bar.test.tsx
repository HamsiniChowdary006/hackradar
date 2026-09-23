import { describe, it, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { FilterBar, defaultFilters, type Filters } from "./filter-bar";
import { SOURCE_PLATFORMS } from "@/lib/hackathons";

function renderStatic(overrides: Partial<Filters> = {}) {
  const onChange = vi.fn();
  render(<FilterBar filters={{ ...defaultFilters, ...overrides }} onChange={onChange} />);
  return { onChange };
}

/** Stateful harness so combined selections accumulate like in the app. */
function StatefulFilterBar({ onState }: { onState: (f: Filters) => void }) {
  const [filters, setFilters] = useState<Filters>(defaultFilters);
  return (
    <FilterBar
      filters={filters}
      onChange={(f) => {
        setFilters(f);
        onState(f);
      }}
    />
  );
}

describe("FilterBar rendering", () => {
  it("renders every skill level option", () => {
    renderStatic();
    for (const label of ["All", "Beginner", "Medium", "Advanced"]) {
      expect(screen.getAllByRole("button", { name: label }).length).toBeGreaterThan(0);
    }
  });

  it("renders every mode option", () => {
    renderStatic();
    for (const label of ["Online", "Offline", "Hybrid"]) {
      expect(screen.getByRole("button", { name: label })).toBeInTheDocument();
    }
  });

  it("renders both sort options", () => {
    renderStatic();
    expect(screen.getByRole("button", { name: "Deadline" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Newest" })).toBeInTheDocument();
  });

  it("renders every source platform", () => {
    renderStatic();
    for (const p of SOURCE_PLATFORMS) {
      expect(screen.getByRole("button", { name: p })).toBeInTheDocument();
    }
  });

  it("shows the location input by default", () => {
    renderStatic();
    expect(screen.getByPlaceholderText(/city or country/i)).toBeInTheDocument();
  });

  it("hides the location input when mode is Online", () => {
    renderStatic({ mode: "Online" });
    expect(screen.queryByPlaceholderText(/city or country/i)).not.toBeInTheDocument();
  });

  it("keeps the location input for Offline and Hybrid", () => {
    renderStatic({ mode: "Hybrid" });
    expect(screen.getByPlaceholderText(/city or country/i)).toBeInTheDocument();
  });
});

describe("FilterBar interactions", () => {
  it("reports the selected skill level", async () => {
    const { onChange } = renderStatic();
    const skillGroup = screen.getByText("Skill").parentElement!;
    await userEvent.click(within(skillGroup).getByRole("button", { name: "Advanced" }));
    expect(onChange).toHaveBeenCalledWith({ ...defaultFilters, skill: "Advanced" });
  });

  it("reports the selected mode", async () => {
    const { onChange } = renderStatic();
    await userEvent.click(screen.getByRole("button", { name: "Offline" }));
    expect(onChange).toHaveBeenCalledWith({ ...defaultFilters, mode: "Offline" });
  });

  it("reports location text", async () => {
    const { onChange } = renderStatic();
    await userEvent.type(screen.getByPlaceholderText(/city or country/i), "B");
    expect(onChange).toHaveBeenCalledWith({ ...defaultFilters, location: "B" });
  });

  it("reports the selected sort key", async () => {
    const { onChange } = renderStatic();
    await userEvent.click(screen.getByRole("button", { name: "Newest" }));
    expect(onChange).toHaveBeenCalledWith({ ...defaultFilters, sort: "newest" });
  });

  it("toggles a source platform on and back off", async () => {
    const onState = vi.fn();
    render(<StatefulFilterBar onState={onState} />);
    const devpost = screen.getByRole("button", { name: "Devpost" });
    await userEvent.click(devpost);
    expect(onState).toHaveBeenLastCalledWith(
      expect.objectContaining({ platforms: ["Devpost"] }),
    );
    await userEvent.click(devpost);
    expect(onState).toHaveBeenLastCalledWith(expect.objectContaining({ platforms: [] }));
  });

  it("accumulates multiple platforms", async () => {
    const onState = vi.fn();
    render(<StatefulFilterBar onState={onState} />);
    await userEvent.click(screen.getByRole("button", { name: "Devpost" }));
    await userEvent.click(screen.getByRole("button", { name: "MLH" }));
    expect(onState).toHaveBeenLastCalledWith(
      expect.objectContaining({ platforms: ["Devpost", "MLH"] }),
    );
  });

  it("combines skill and mode without losing either", async () => {
    const onState = vi.fn();
    render(<StatefulFilterBar onState={onState} />);
    const skillGroup = screen.getByText("Skill").parentElement!;
    await userEvent.click(within(skillGroup).getByRole("button", { name: "Medium" }));
    await userEvent.click(screen.getByRole("button", { name: "Hybrid" }));
    expect(onState).toHaveBeenLastCalledWith(
      expect.objectContaining({ skill: "Medium", mode: "Hybrid" }),
    );
  });

  it("resets everything back to defaults via Clear all filters", async () => {
    const onState = vi.fn();
    render(<StatefulFilterBar onState={onState} />);
    const skillGroup = screen.getByText("Skill").parentElement!;
    await userEvent.click(within(skillGroup).getByRole("button", { name: "Advanced" }));
    await userEvent.click(screen.getByRole("button", { name: "Hybrid" }));
    await userEvent.type(screen.getByPlaceholderText(/city or country/i), "Berlin");
    await userEvent.click(screen.getByRole("button", { name: "Devpost" }));
    await userEvent.click(screen.getByRole("button", { name: /clear all filters/i }));
    expect(onState).toHaveBeenLastCalledWith(defaultFilters);
  });
});

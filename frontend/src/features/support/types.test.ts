import { expect, it } from "vitest";
import { selectDoses, type Dose } from "./types";
const dose: Dose = {
  id: "x",
  due: "2029-12-31T18:30:00Z",
  name: "Demo",
  instructions: "Example",
  release: "v",
  dose: "Unit",
  strength: "Example",
  route: "Synthetic",
  report: null,
  cancelled: false,
  valid: true,
  notified: true,
  seen: false,
};
const data = { consent: true, enabled: true, now: "2030-01-01T00:00:00Z", items: [dose] };
it("uses India's calendar boundary and separates delivery from reporting", () => {
  expect(selectDoses(data, "Today")).toEqual([dose]);
  expect(selectDoses(data, "Notifications")).toHaveLength(1);
  expect(selectDoses(data, "History")).toHaveLength(0);
});
it("keeps historical reports but excludes invalid sources from active lists", () => {
  const past = { ...data, items: [{ ...dose, report: "taken" as const, valid: false }] };
  expect(selectDoses(past, "History")).toHaveLength(1);
  expect(selectDoses(past, "Notifications")).toHaveLength(0);
  expect(selectDoses(past, "Today")).toHaveLength(0);
});

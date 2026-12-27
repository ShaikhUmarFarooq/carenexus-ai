import { expect, it } from "vitest";
import { validSchedule, phase } from "./types";
const m = {
  name: "Sample",
  dosage: "A",
  route: "B",
  instructions: "Synthetic",
  strength: "C",
  frequency: 2,
  times: ["09:00", "15:00"],
  days: 2,
  start: "2030-01-01",
  end: "2030-01-02",
};
it("requires exact daily times and inclusive dates", () => {
  expect(validSchedule(m)).toBe(true);
  for (const patch of [
    { days: 3 },
    { frequency: 1 },
    { times: ["10:00", "10:00"] },
    { times: ["morning", "night"] },
  ])
    expect(validSchedule({ ...m, ...patch })).toBe(false);
});
it("groups medicines on IST calendar boundaries", () => {
  expect([phase(m, "2029-12-31"), phase(m, m.start), phase(m, m.end), phase(m, "2030-01-03")]).toEqual([
    "Upcoming",
    "Current",
    "Current",
    "Past",
  ]);
});

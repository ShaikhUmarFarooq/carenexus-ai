import { day } from "../visits/api";
export type Dose = {
  id: string;
  due: string;
  name: string;
  dose: string;
  strength: string;
  route: string;
  instructions: string;
  release: string;
  report: "taken" | "missed" | "skipped" | null;
  cancelled: boolean;
  valid: boolean;
  notified: boolean;
  seen: boolean;
};
export type Plan = { consent: boolean; enabled: boolean; now: string; items: Dose[] };
export const views = ["Today", "Upcoming", "History", "Notifications"] as const;
export function selectDoses(plan: Plan, view: (typeof views)[number]) {
  const today = day(plan.now);
  const current = plan.items.filter((d) => d.valid);
  switch (view) {
    case "Today":
      return current.filter((d) => day(d.due) === today);
    case "Upcoming":
      return current.filter((d) => !d.report && Date.parse(d.due) > Date.parse(plan.now));
    case "Notifications":
      return current.filter((d) => d.notified).reverse();
    case "History":
      return plan.items.filter((d) => d.report || (d.valid && day(d.due) < today)).reverse();
  }
}

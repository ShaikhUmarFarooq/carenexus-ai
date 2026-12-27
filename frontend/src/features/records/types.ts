export const fields = {
  symptoms: "Patient-reported symptoms",
  notes: "Consultation notes",
  assessment: "Clinical assessment",
  treatment: "Treatment instructions",
  precautions: "Additional precautions",
};
export const labels = {
  name: "Medicine name",
  strength: "Strength",
  dosage: "Dosage",
  route: "Route of administration",
  instructions: "Medicine instructions",
};
export type Medicine = Record<keyof typeof labels, string> & {
  frequency: number;
  times: string[];
  start: string;
  end: string;
  days: number;
};
export type Content = Record<keyof typeof fields, string> & {
  follow_up: string | null;
  medicines: Medicine[];
};
export type Sheet = {
  visit: string;
  draft: string;
  release: string | null;
  status: "draft" | "valid" | "revoked" | "superseded";
  reason: string | null;
  issued: string | null;
  revision: number;
  patient: string;
  doctor: string;
  clinic: string;
  date: string;
  content: Content;
  shared_with: string[];
};
export type DocumentData = { record: Sheet; url: string; qr: string };
export function validSchedule(m: Medicine) {
  return (
    m.frequency === m.times.length &&
    new Set(m.times).size === m.frequency &&
    m.times.every((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)) &&
    Date.parse(m.end) - Date.parse(m.start) === (m.days - 1) * 86400000
  );
}
export function phase(m: Medicine, today: string) {
  return m.start > today ? "Upcoming" : m.end < today ? "Past" : "Current";
}

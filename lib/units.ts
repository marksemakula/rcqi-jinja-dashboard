import type { BaseRec } from './types';
import { latestBy } from './format';

/**
 * Units in the IPC assessments (request of 1 Dec 2026). Each submission covers the whole facility or one ward or
 * unit, so every chart works on the latest assessment of each facility and unit, and a facility's own figure is the
 * average over its units, as on the 5S page.
 */
export const WHOLE_FACILITY = 'Whole facility';
export const UNIT_NOT_RECORDED = 'Not recorded';

type WithUnit = BaseRec & { unit?: string | null };

const unitText = (r: { unit?: string | null }) => (r.unit || '').trim();

/** The unit as shown in tables: Not recorded for entries made before the question was asked. */
export const unitOf = (r: { unit?: string | null }) => unitText(r) || UNIT_NOT_RECORDED;

/**
 * Facility and unit as one label for charts, such as "Jinja Regional Referral Hospital (Pharmacy)"; the facility alone
 * for a whole-facility assessment. Each facility and unit has its own label.
 */
export const unitLabel = (r: WithUnit) => {
  const f = r.facility || 'Unknown';
  const u = unitText(r);
  return u === WHOLE_FACILITY ? f : `${f} (${u || 'unit not recorded'})`;
};

const unitRank = (r: { unit?: string | null }) => (!unitText(r) || unitText(r) === WHOLE_FACILITY ? 0 : 1);

/** The latest assessment of each facility and unit, by facility, then the whole facility before its units, then unit name. */
export function latestByUnit<T extends WithUnit>(rows: T[]): T[] {
  return latestBy(rows, (r) => (r.facility ? `${r.facility}|${unitText(r)}` : null)).sort((a, b) =>
    (a.facility || '').localeCompare(b.facility || '') || unitRank(a) - unitRank(b) || unitText(a).localeCompare(unitText(b)));
}

/** Each facility's figure: the average, over its units, of each unit's latest score (scores that cannot be calculated are left out). */
export function facilityAverages<T extends WithUnit>(rows: T[], score: (r: T) => number | null | undefined): Map<string, number | null> {
  const by = new Map<string, number[]>();
  for (const r of latestByUnit(rows)) {
    const s = score(r);
    const list = by.get(r.facility as string) || [];
    if (s !== null && s !== undefined && !Number.isNaN(s)) list.push(s);
    by.set(r.facility as string, list);
  }
  const out = new Map<string, number | null>();
  for (const [f, list] of by) out.set(f, list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);
  return out;
}

/** The units named in IPC assessments, for the Department or ward filter (Whole facility is not a unit). */
export const namedUnits = (rows: { unit?: string | null }[]) =>
  Array.from(new Set(rows.map(unitText).filter((u) => u && u !== WHOLE_FACILITY)));

/**
 * Unit Work Improvement Team (WIT) meetings in the four weeks before an IPC assessment. WITs are expected to sit
 * weekly, so 4 or more is on track. Returns the count (4 for "4 or more"), or null when the unit has no WIT or the
 * question was not answered.
 */
export const WIT_EXPECTED = 4;
export function witCount(answer?: string | null): number | null {
  const a = (answer || '').trim();
  if (!a || /no wit/i.test(a)) return null;
  if (/^none$/i.test(a)) return 0;
  const n = parseInt(a, 10);
  return Number.isNaN(n) ? null : Math.min(n, WIT_EXPECTED);
}
export const hasNoWit = (answer?: string | null) => /no wit/i.test(answer || '');

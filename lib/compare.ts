/**
 * Self-assessment against external assessment, facility by facility (request of 29 Nov 2026). For each facility the
 * latest self-assessment score sits beside its latest external score; the difference shows how far the facility's own
 * view runs ahead of (or behind) the external one.
 */
import { assessmentKind, EXTERNAL, SELF } from './filters';
import type { BaseRec } from './types';

export interface Side { score: number; date: string | null; n: number }

export interface FacilityComparison {
  facility: string;
  district: string | null;
  self: Side | null;
  external: Side | null;
  /** Self minus external, in percentage points, when the facility has both. */
  gap: number | null;
}

const byDateDesc = <T extends { date?: string | null }>(a: T, b: T) => (b.date || '').localeCompare(a.date || '');

/**
 * One row per facility. score gives each assessment's score (null when it cannot be scored). With unit (the 5S
 * department), a side is the average of the latest score of each unit, and n counts the units; otherwise a side is the
 * single latest assessment.
 */
export function compareByFacility<T extends BaseRec & { assessType?: string | null }>(
  rows: T[], score: (r: T) => number | null, unit?: (r: T) => string
): FacilityComparison[] {
  const facilities = new Map<string, T[]>();
  for (const r of rows) {
    if (!r.facility) continue;
    facilities.set(r.facility, [...(facilities.get(r.facility) || []), r]);
  }
  const side = (list: T[], kind: string): Side | null => {
    const scored = list.filter((r) => assessmentKind(r.assessType) === kind).map((r) => ({ r, s: score(r) })).filter((x) => x.s !== null && !Number.isNaN(x.s)) as { r: T; s: number }[];
    if (!scored.length) return null;
    scored.sort((a, b) => byDateDesc(a.r, b.r));
    if (!unit) return { score: scored[0].s, date: scored[0].r.date || null, n: 1 };
    const latest = new Map<string, { r: T; s: number }>();
    for (const x of scored) if (!latest.has(unit(x.r))) latest.set(unit(x.r), x);
    const vals = Array.from(latest.values());
    return { score: vals.reduce((a, x) => a + x.s, 0) / vals.length, date: scored[0].r.date || null, n: vals.length };
  };
  const out: FacilityComparison[] = [];
  for (const [facility, list] of facilities) {
    const self = side(list, SELF);
    const external = side(list, EXTERNAL);
    if (!self && !external) continue;
    const district = list.slice().sort(byDateDesc).find((r) => r.district)?.district || null;
    out.push({ facility, district, self, external, gap: self && external ? self.score - external.score : null });
  }
  // Facilities with both first, the widest gap at the top; then the rest by name.
  return out.sort((a, b) => (a.gap === null ? 1 : 0) - (b.gap === null ? 1 : 0) || (b.gap ?? 0) - (a.gap ?? 0) || a.facility.localeCompare(b.facility));
}

/**
 * Hand hygiene: compliance pooled over every session of each kind in the selected period, since one observation
 * session is too small to stand for the facility. n counts sessions.
 */
export function compareHandHygiene<T extends BaseRec & { assessType?: string | null; opp?: number | null; hr?: number | null; hw?: number | null }>(rows: T[]): FacilityComparison[] {
  const pooled = (list: T[], kind: string): Side | null => {
    const mine = list.filter((r) => assessmentKind(r.assessType) === kind);
    let opp = 0; let actions = 0;
    for (const r of mine) {
      const o = Math.max(0, Number(r.opp) || 0);
      opp += o;
      actions += Math.min(o, Math.max(0, Number(r.hr) || 0) + Math.max(0, Number(r.hw) || 0));
    }
    if (!opp) return null;
    return { score: (actions / opp) * 100, date: mine.map((r) => r.date || '').sort().pop() || null, n: mine.length };
  };
  const facilities = new Map<string, T[]>();
  for (const r of rows) if (r.facility) facilities.set(r.facility, [...(facilities.get(r.facility) || []), r]);
  const out: FacilityComparison[] = [];
  for (const [facility, list] of facilities) {
    const self = pooled(list, SELF);
    const external = pooled(list, EXTERNAL);
    if (!self && !external) continue;
    out.push({ facility, district: list.find((r) => r.district)?.district || null, self, external, gap: self && external ? self.score - external.score : null });
  }
  return out.sort((a, b) => (a.gap === null ? 1 : 0) - (b.gap === null ? 1 : 0) || (b.gap ?? 0) - (a.gap ?? 0) || a.facility.localeCompare(b.facility));
}

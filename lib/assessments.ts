import type { Dataset, BaseRec } from './types';
import { assessmentKind, EXTERNAL, SELF } from './filters';
import { hhTotals, scoreBasicIpc, scoreFiveS, scoreHfqap, scoreMohIpc } from './scoring';
import { unitOf, WHOLE_FACILITY } from './units';

/**
 * The line list of assessments done (request of 6 Dec 2026): one row for every entry of the five facility assessment
 * tools, newest first, each with its type of assessment (internal or external) and its headline result.
 */
export type AssessmentTool = 'fives' | 'hh' | 'ipcBasic' | 'ipcMoh' | 'hfqap';

export const ASSESSMENT_TOOLS: { key: AssessmentTool; label: string; tab: 'fives' | 'hand' | 'ipc' | 'hfqap' }[] = [
  { key: 'fives', label: '5S-CQI-TQM', tab: 'fives' },
  { key: 'hh', label: 'Hand hygiene', tab: 'hand' },
  { key: 'ipcBasic', label: 'Basic IPC', tab: 'ipc' },
  { key: 'ipcMoh', label: 'IPC tool (MoH 2024)', tab: 'ipc' },
  { key: 'hfqap', label: 'HFQAP', tab: 'hfqap' }
];

/** How the line list names the two kinds: the forms ask "Internal (self-assessment)" or "External (...)". */
export const INTERNAL = 'Internal';
export const EXTERNAL_LABEL = 'External';
export const KIND_NOT_RECORDED = 'Not recorded';

export function kindLabel(answer?: string | null): string {
  const k = assessmentKind(answer);
  return k === SELF ? INTERNAL : k === EXTERNAL ? EXTERNAL_LABEL : KIND_NOT_RECORDED;
}

export interface AssessmentRow {
  id: string;
  tool: AssessmentTool;
  toolLabel: string;
  date: string | null;
  ts: string | null;
  district: string;
  facility: string;
  /** The department (5S), ward (hand hygiene), unit (IPC) or the whole facility (HFQAP). */
  unit: string;
  kind: string;
  /** Headline score as a whole percentage, or null where it cannot be calculated. */
  score: number | null;
  result: string;
}

const round = (v: number | null | undefined) => (v === null || v === undefined || !Number.isFinite(v) ? null : Math.round(v));
const dateOf = (r: BaseRec) => r.date || (r.ts ? r.ts.slice(0, 10) : null);
const textOr = (v: string | null | undefined, fallback: string) => (v || '').trim() || fallback;

function rowFor(tool: AssessmentTool, r: BaseRec & { assessType?: string | null }, unit: string, score: number | null, result: string): AssessmentRow {
  return {
    id: r.id,
    tool,
    toolLabel: ASSESSMENT_TOOLS.find((t) => t.key === tool)!.label,
    date: dateOf(r),
    ts: r.ts || null,
    district: textOr(r.district, 'Not recorded'),
    facility: textOr(r.facility, 'Unknown'),
    unit,
    kind: kindLabel(r.assessType),
    score: round(score),
    result
  };
}

/** Every assessment in the dataset, newest first (by date, then by the time the form was submitted). */
export function assessmentList(data: Dataset): AssessmentRow[] {
  const out: AssessmentRow[] = [];
  for (const r of data.fives) {
    const s = scoreFiveS(r);
    out.push(rowFor('fives', r, textOr(r.department, 'Not recorded'), s.pct, `${s.total} of ${s.max} marks`));
  }
  for (const r of data.hh) {
    const t = hhTotals([r]);
    out.push(rowFor('hh', r, textOr(r.ward, 'Not recorded'), t.compliance, t.opp ? `${t.actions} of ${t.opp} opportunities` : 'No opportunities recorded'));
  }
  for (const r of data.ipcBasic) {
    const s = scoreBasicIpc(r);
    out.push(rowFor('ipcBasic', r, unitOf(r), s.pct, s.overall ? `Rated ${s.overall}` : 'Not rated'));
  }
  for (const r of data.ipcMoh) {
    const s = scoreMohIpc(r);
    const points = s.areas.reduce((n, a) => n + a.points, 0);
    const applicable = s.areas.reduce((n, a) => n + a.applicable, 0);
    // Some items score half a point, so the result is given in points (one per applicable item).
    out.push(rowFor('ipcMoh', r, unitOf(r), s.pct, applicable ? `${Math.round(points * 10) / 10} of ${applicable} points` : 'No items scored'));
  }
  for (const r of data.hfqap) {
    const s = scoreHfqap(r);
    out.push(rowFor('hfqap', r, WHOLE_FACILITY, s.pct, s.star === null ? 'Not rated' : `Star ${s.star} of 5`));
  }
  return out.sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.ts || '').localeCompare(a.ts || ''));
}

export const LINE_LIST_COLUMNS = ['Date', 'Tool', 'District', 'Facility', 'Unit, ward or department', 'Type of assessment', 'Score (%)', 'Result'];

export const lineListRow = (a: AssessmentRow) => [a.date, a.toolLabel, a.district, a.facility, a.unit, a.kind, a.score, a.result];

/** What each tool's own page calls the unit column; HFQAP covers the whole facility, so its page leaves the column out. */
const UNIT_HEADING: Record<AssessmentTool, string | null> = {
  fives: 'Department or unit',
  hh: 'Ward or unit',
  ipcBasic: 'Unit assessed',
  ipcMoh: 'Unit assessed',
  hfqap: null
};

/**
 * The columns and rows of a line list for a set of tools: every column for several tools (the Overview); on a tool's own
 * page the Tool column is left out and the unit column takes that page's name for it.
 */
export function lineListTable(rows: AssessmentRow[], tools: AssessmentTool[]) {
  if (tools.length !== 1) return { columns: LINE_LIST_COLUMNS, rows: rows.map(lineListRow) };
  const heading = UNIT_HEADING[tools[0]];
  const keep = (cells: (string | number | null)[]) => cells.filter((_, i) => i !== 1 && (heading !== null || i !== 4));
  const columns = keep(LINE_LIST_COLUMNS).map((c) => (c === 'Unit, ward or department' ? heading as string : c)) as string[];
  return { columns, rows: rows.map((r) => keep(lineListRow(r))) };
}

/** Counts for the summary line and the switch: every assessment, internal, external and not recorded. */
export function kindCounts(rows: AssessmentRow[]) {
  const n = (k: string) => rows.filter((r) => r.kind === k).length;
  return { all: rows.length, internal: n(INTERNAL), external: n(EXTERNAL_LABEL), notRecorded: n(KIND_NOT_RECORDED) };
}

'use client';

import { useMemo, useState } from 'react';
import { ChartCard, DataTable, Segmented, Select, type Cell } from './ui';
import type { TabProps } from './tabs/shared';
import { ALL, EXTERNAL, filterDataset, SELF } from '@/lib/filters';
import { ASSESSMENT_TOOLS, assessmentList, EXTERNAL_LABEL, INTERNAL, kindCounts, lineListTable, type AssessmentRow, type AssessmentTool } from '@/lib/assessments';

type KindChoice = 'All' | typeof INTERNAL | typeof EXTERNAL_LABEL;

interface Props extends Pick<TabProps, 'all' | 'filters' | 'setFilters'> {
  /** The tools listed: all five on the Overview, one on each tool's page. */
  tools: AssessmentTool[];
  subtitle: string;
  /** What selecting a row does; rows are not selectable without it. */
  onRow?: (row: AssessmentRow) => void;
  emptyText?: string;
}

/**
 * Assessments done (requests of 6 Dec 2026): every assessment of the chosen tools for the selected period, place and
 * department, newest first. The switch sets the dashboard's Type of assessment filter, so the page follows the list.
 */
export default function AssessmentList({ all, filters, setFilters, tools, subtitle, onRow, emptyText }: Props) {
  const [toolChoice, setToolChoice] = useState<string>(ALL);
  const several = tools.length > 1;
  // Both kinds are read here, so the switch can show how many of each there are whichever one is chosen.
  const listed = useMemo(() => assessmentList(filterDataset(all, { ...filters, assessment: ALL })).filter((r) => tools.includes(r.tool)), [all, filters, tools]);
  const ofTool = useMemo(() => {
    const t = several ? ASSESSMENT_TOOLS.find((x) => x.label === toolChoice) : null;
    return t ? listed.filter((r) => r.tool === t.key) : listed;
  }, [listed, toolChoice, several]);
  const kinds = kindCounts(ofTool);
  const kind: KindChoice = filters.assessment === SELF ? INTERNAL : filters.assessment === EXTERNAL ? EXTERNAL_LABEL : 'All';
  const shown = kind === 'All' ? ofTool : ofTool.filter((r) => r.kind === kind);
  const table = useMemo(() => lineListTable(shown, tools), [shown, tools]);
  // The table sorts copies of its rows, so a selected row is matched back to its assessment by identity.
  const byCells = useMemo(() => new Map<Cell[], AssessmentRow>(table.rows.map((cells, i) => [cells as Cell[], shown[i]])), [table, shown]);
  const chooseKind = (v: KindChoice) => setFilters?.({ assessment: v === INTERNAL ? SELF : v === EXTERNAL_LABEL ? EXTERNAL : ALL });
  const summary = kind === 'All'
    ? `${kinds.all} assessment${kinds.all === 1 ? '' : 's'}: ${kinds.internal} internal, ${kinds.external} external${kinds.notRecorded ? `, ${kinds.notRecorded} with the type not recorded` : ''}.`
    : `${shown.length} ${kind.toLowerCase()} assessment${shown.length === 1 ? '' : 's'} of ${kinds.all} in all.`;
  const none = kind === 'All' ? 'No assessments with this tool match the current filters.' : `No ${kind.toLowerCase()} assessments match the current filters.`;

  return (
    <ChartCard id="assessments-done" span={3} title="Assessments done" subtitle={subtitle} table={table} empty={!listed.length} emptyText={emptyText || 'No assessments match the current filters.'}>
      <div className="toolbar list-tools">
        <div className="toolbar-field"><span>Type of assessment</span>
          <Segmented<KindChoice> label="Type of assessment" value={kind} onChange={chooseKind}
            options={[{ id: 'All', label: `All (${kinds.all})` }, { id: INTERNAL, label: `Internal (${kinds.internal})` }, { id: EXTERNAL_LABEL, label: `External (${kinds.external})` }]} />
        </div>
        {several && <Select label="Tool" value={toolChoice} options={ASSESSMENT_TOOLS.filter((t) => tools.includes(t.key)).map((t) => t.label)} onChange={setToolChoice} allLabel="All tools" />}
      </div>
      <p className="card-sub list-summary" role="status">{summary}</p>
      {shown.length
        ? <DataTable table={table} maxRows={500} onRowClick={onRow ? (cells) => { const r = byCells.get(cells); if (r) onRow(r); } : undefined} />
        : <p className="card-sub pad">{none}</p>}
    </ChartCard>
  );
}

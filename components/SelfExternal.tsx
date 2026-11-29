'use client';

import { useMemo } from 'react';
import { ChartCard, type TableData } from './ui';
import { axisTooltip, categoryAxis, FONT, grid, hBarSeries, legend, pctAxis, type Opt } from '@/lib/chart';
import type { FacilityComparison } from '@/lib/compare';
import { fmtDate } from '@/lib/format';
import { palette } from '@/lib/palette';

const r0 = (v: number | null | undefined) => (v === null || v === undefined ? null : Math.round(v));
const signed = (v: number) => `${v > 0 ? '+' : ''}${Math.round(v)}`;

/**
 * Each facility's latest self-assessment score beside its latest external score, widest gap first. Only facilities with
 * both appear in the chart; the table lists every facility with either. The comparison ignores the Type of assessment
 * filter, since it needs both kinds; the period, district and facility filters still apply.
 */
export default function SelfExternalCard({ title, subtitle, rows, score, countLabel, perFacilityNote }: {
  title?: string;
  subtitle?: string;
  rows: FacilityComparison[];
  /** What the percentage is, as a column heading, e.g. "Overall score". */
  score: string;
  /** How n is counted on each side: "assessment", "department", "session". */
  countLabel: string;
  /** How a side is formed, e.g. "Latest assessment of each kind". */
  perFacilityNote: string;
}) {
  const both = rows.filter((r) => r.self && r.external);
  const chart = useMemo(() => {
    const list = both.slice().reverse();
    const label = (color: string) => ({ show: true, position: 'right', formatter: (x: { value: number | null }) => (x.value === null ? '' : `${x.value}%`), color, fontFamily: FONT, fontSize: 11 });
    const option: Opt = {
      tooltip: axisTooltip({
        axisPointer: { type: 'shadow' },
        formatter: (ps: { dataIndex: number }[]) => {
          const r = list[ps[0].dataIndex];
          return `<b>${r.facility}</b><br/>Self-assessment: ${r0(r.self!.score)}% (${fmtDate(r.self!.date)})<br/>External assessment: ${r0(r.external!.score)}% (${fmtDate(r.external!.date)})<br/>Difference: ${signed(r.gap!)} points`;
        }
      }),
      legend: legend(),
      grid: grid({ top: 34, right: 44 }),
      xAxis: pctAxis(),
      yAxis: categoryAxis(list.map((r) => r.facility), { axisLabel: { color: palette.inkSoft, fontFamily: FONT, fontSize: 11, width: 200, overflow: 'truncate' } }),
      series: [
        hBarSeries({
          name: 'Self-assessment', data: list.map((r) => r0(r.self!.score)), barMaxWidth: 14, barGap: '15%', itemStyle: { color: palette.khaki, borderRadius: 0 },
          // The difference sits beside the self-assessment bar: +4 means the facility rated itself 4 points higher.
          label: { ...label(palette.khakiDark), formatter: (x: { value: number | null; dataIndex: number }) => (x.value === null ? '' : `${x.value}%  (${signed(list[x.dataIndex].gap!)})`) }
        }),
        hBarSeries({ name: 'External assessment', data: list.map((r) => r0(r.external!.score)), barMaxWidth: 14, itemStyle: { color: palette.ag600, borderRadius: 0 }, label: label(palette.ag700) })
      ]
    };
    return { option, height: Math.max(220, 70 + list.length * 46) };
  }, [both]);

  const table: TableData = useMemo(() => ({
    columns: ['Facility', 'District', `Self-assessment: ${score} (%)`, 'Self-assessment date', `Self-assessment ${countLabel}s`, `External: ${score} (%)`, 'External date', `External ${countLabel}s`, 'Difference (points)'],
    rows: rows.map((r) => [
      r.facility, r.district,
      r0(r.self?.score), r.self ? fmtDate(r.self.date) : 'None in this period', r.self?.n ?? 0,
      r0(r.external?.score), r.external ? fmtDate(r.external.date) : 'None in this period', r.external?.n ?? 0,
      r.gap === null ? null : r0(r.gap)
    ])
  }), [rows, score, countLabel]);

  const onlyOne = rows.length - both.length;
  const higher = both.filter((r) => Math.round(r.gap!) > 0).length;
  const lower = both.filter((r) => Math.round(r.gap!) < 0).length;
  const meanGap = both.length ? both.reduce((a, r) => a + r.gap!, 0) / both.length : 0;
  const pattern = both.length
    ? ` Self-assessment higher at ${higher} of ${both.length} ${both.length === 1 ? 'facility' : 'facilities'}${lower ? `, lower at ${lower}` : ''}; on average ${Math.abs(Math.round(meanGap))} ${Math.abs(Math.round(meanGap)) === 1 ? 'point' : 'points'} ${meanGap >= 0 ? 'above' : 'below'} the external score.`
    : '';
  return (
    <ChartCard
      span={3}
      title={title || 'Self-assessment and external assessment'}
      subtitle={`${subtitle || ''}${subtitle ? ' ' : ''}${perFacilityNote}. Facilities with both kinds, the widest difference first, with the difference in points beside each self-assessment${onlyOne ? `; the table also lists ${onlyOne} ${onlyOne === 1 ? 'facility' : 'facilities'} with only one kind` : ''}. Uses both kinds whatever the Type of assessment filter.${pattern}`}
      option={chart.option}
      table={table}
      height={chart.height}
      empty={!both.length}
      emptyText={rows.length ? 'No facility has both a self-assessment and an external assessment in the selected period. Open the table to see which kind each facility has.' : 'No assessments in the selected period.'}
    />
  );
}

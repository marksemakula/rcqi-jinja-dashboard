'use client';

import { useEffect, useMemo, useState } from 'react';
import { ChartCard, DataTable, Drawer, Kpi, RagPill, SectionTitle, Segmented, Select, StatusTag } from '../ui';
import type { TabProps } from './shared';
import { BASIC_IPC_DOMAINS, MOH_IPC_AREAS, PPE_ITEMS } from '@/lib/catalogue';
import { bandSwatch, categoryAxis, FONT, grid, hBarSeries, keyLegend, keySeries, legend, lineSeries, pctAxis, scoreColour, scoreLegend, scoreLegendSeries, shadeBetween, tooltip, valueAxis, axisTooltip, type Opt } from '@/lib/chart';
import { fmtDate, fmtPct, mean, quarterKey } from '@/lib/format';
import { ALL, assessmentKind, filterDataset } from '@/lib/filters';
import SelfExternalCard from '../SelfExternal';
import AssessmentList from '../AssessmentList';
import { compareByFacility, compareHandHygiene } from '@/lib/compare';
import { pair, palette, rag as ragColour } from '@/lib/palette';
import { scoreBasicIpc, scoreMohIpc, type Rag } from '@/lib/scoring';
import { hasNoWit, latestByUnit, unitLabel, unitOf, WIT_EXPECTED, witCount } from '@/lib/units';

const RAG_VALUE: Record<Rag, number> = { Red: 1, Amber: 2, Green: 3 };
const BASIC_TOOLS = ['ipcBasic' as const];
const MOH_TOOLS = ['ipcMoh' as const];
/** A line list row as the chart label of its facility and unit. */
const rowLabel = (r: { facility: string; unit: string }) => unitLabel({ id: '', items: {}, facility: r.facility, unit: r.unit === 'Not recorded' ? '' : r.unit });

type WitRow = { rec: { facility?: string | null; unit?: string | null; date?: string | null; witMeetings?: string | null }; label: string };

/** WIT meetings coloured like scores: green weekly (4 of 4), yellow 2 or 3, red 1 or none; grey where the unit has no WIT. */
const WIT_KEY = [
  { name: 'Weekly (4 of 4)', color: palette.perfGreen },
  { name: '2 or 3 meetings', color: palette.perfYellow },
  { name: '1 or none', color: palette.perfRed },
  { name: 'No WIT', color: palette.border }
];
function witColour(answer?: string | null) {
  if (hasNoWit(answer)) return WIT_KEY[3].color;
  const n = witCount(answer) ?? 0;
  return n >= WIT_EXPECTED ? WIT_KEY[0].color : n >= 2 ? WIT_KEY[1].color : WIT_KEY[2].color;
}

/** Unit Work Improvement Team meetings in the four weeks before each unit's latest assessment (WITs sit weekly). */
function witMeetingsCard(rows: WitRow[]) {
  const answered = rows.filter((r) => (r.rec.witMeetings || '').trim());
  const sorted = answered.slice().sort((a, b) => (witCount(a.rec.witMeetings) ?? -1) - (witCount(b.rec.witMeetings) ?? -1) || a.label.localeCompare(b.label));
  const withWit = answered.filter((r) => !hasNoWit(r.rec.witMeetings));
  const onTrack = withWit.filter((r) => (witCount(r.rec.witMeetings) ?? 0) >= WIT_EXPECTED).length;
  const noWit = answered.length - withWit.length;
  const option: Opt = {
    tooltip: tooltip({ formatter: (p: { dataIndex: number }) => { const w = sorted[p.dataIndex]; return `<b>${w.label}</b><br/>WIT meetings in the 4 weeks before ${fmtDate(w.rec.date)}: ${w.rec.witMeetings}`; } }),
    grid: grid({ right: 72, bottom: 36 }),
    legend: keyLegend(WIT_KEY.map((k) => k.name)),
    xAxis: valueAxis({ min: 0, max: WIT_EXPECTED, interval: 1 }),
    yAxis: categoryAxis(sorted.map((w) => w.label), { axisLabel: { color: palette.inkSoft, fontFamily: FONT, fontSize: 11, width: 230, overflow: 'truncate' } }),
    series: [
      hBarSeries({
        data: sorted.map((w) => { const n = witCount(w.rec.witMeetings) ?? 0; return { value: n, itemStyle: { color: witColour(w.rec.witMeetings) } }; }),
        label: { show: true, position: 'right', color: palette.inkSoft, fontFamily: FONT, fontSize: 11, formatter: (p: { dataIndex: number; value: number }) => (hasNoWit(sorted[p.dataIndex].rec.witMeetings) ? 'No WIT' : `${p.value} of ${WIT_EXPECTED}`) }
      }),
      ...keySeries(WIT_KEY)
    ]
  };
  const summary = withWit.length
    ? `${onTrack} of ${withWit.length} unit${withWit.length === 1 ? '' : 's'} met weekly (${WIT_EXPECTED} or more meetings in 4 weeks)${noWit ? `; ${noWit} had no WIT` : ''}.`
    : noWit ? `${noWit} unit${noWit === 1 ? '' : 's'} had no WIT.` : '';
  return {
    option, summary, empty: !answered.length, height: Math.max(230, 90 + sorted.length * 32),
    table: { columns: ['Facility', 'Unit assessed', 'Date', 'WIT meetings in the last 4 weeks', 'Met weekly'], rows: sorted.map((w) => [w.rec.facility, unitOf(w.rec), fmtDate(w.rec.date), w.rec.witMeetings, hasNoWit(w.rec.witMeetings) ? 'No WIT' : (witCount(w.rec.witMeetings) ?? 0) >= WIT_EXPECTED ? 'Yes' : 'No']) }
  };
}
const WIT_SUBTITLE = 'Unit Work Improvement Teams sit weekly: meetings in the 4 weeks before each unit\'s latest assessment. Green met weekly, yellow 2 or 3 times, red once or not at all.';
const WIT_EMPTY = 'No unit assessment has recorded its WIT meetings yet (asked on both IPC forms from 1 December 2026).';
const RAG_LETTER = ['', 'R', 'A', 'G'];

/**
 * A standard's average across assessments, rated with the tool's own Green and Amber thresholds for that standard
 * (as in the RAG matrix) and shaded deeper the higher it sits within that rating. No average can pass 100%, so no blue.
 */
type BasicDomain = (typeof BASIC_IPC_DOMAINS)[number];
function domainRating(d: BasicDomain, v: number | null): string {
  if (v === null) return 'Not rated';
  const scaled = (v / 100) * d.items;
  return scaled >= d.green - 1e-9 ? 'Green' : scaled >= d.amber - 1e-9 ? 'Amber' : 'Red';
}
const DOMAIN_KEY = [
  { name: 'Red', color: bandSwatch('red') },
  { name: 'Amber', color: bandSwatch('yellow') },
  { name: 'Green', color: bandSwatch('green') }
];
function domainColour(d: BasicDomain, v: number | null) {
  if (v === null) return palette.ag100;
  const amber = (d.amber / d.items) * 100;
  const green = (d.green / d.items) * 100;
  const r = domainRating(d, v);
  return r === 'Green' ? shadeBetween('green', v, green, 100) : r === 'Amber' ? shadeBetween('yellow', v, amber, green) : shadeBetween('red', v, 0, amber);
}

export default function Ipc({ data, all, filters, forms, focus, setFilters }: TabProps) {
  // Both kinds of assessment, whatever the Type of assessment filter, for the self against external comparison.
  const both = useMemo(() => filterDataset(all, { ...filters, assessment: ALL }), [all, filters]);
  // A facility assessed unit by unit: each side is the average of its units' latest scores, as on the 5S page.
  const basicVersus = useMemo(() => compareByFacility(both.ipcBasic, (r) => scoreBasicIpc(r).pct, unitOf), [both.ipcBasic]);
  const mohVersus = useMemo(() => compareByFacility(both.ipcMoh, (r) => scoreMohIpc(r).pct, unitOf), [both.ipcMoh]);
  const [view, setView] = useState<'basic' | 'moh'>('basic');
  const [drawer, setDrawer] = useState<string | null>(null);
  const [mohFacility, setMohFacility] = useState<string>('All');

  // The latest assessment of each facility and unit (or the whole facility); charts label each as "Facility (Unit)".
  const basicLatest = useMemo(() => latestByUnit(data.ipcBasic), [data.ipcBasic]);
  const basicScores = useMemo(() => basicLatest.map((r) => ({ rec: r, label: unitLabel(r), s: scoreBasicIpc(r) })), [basicLatest]);
  const mohLatest = useMemo(() => latestByUnit(data.ipcMoh), [data.ipcMoh]);
  const mohScores = useMemo(() => mohLatest.map((r) => ({ rec: r, label: unitLabel(r), s: scoreMohIpc(r) })), [mohLatest]);
  const basicFacilities = new Set(basicScores.map((b) => b.rec.facility)).size;
  const mohFacilities = new Set(mohScores.map((m) => m.rec.facility)).size;
  const assessedSub = (n: number, facilities: number) => (n === facilities ? 'Latest assessment each' : `${n} facility or unit assessments, the latest of each`);

  useEffect(() => { if (focus) setDrawer(focus); }, [focus]);

  /* Basic IPC ------------------------------------------------------------------ */
  const counts = { Green: 0, Amber: 0, Red: 0 } as Record<Rag, number>;
  basicScores.forEach(({ s }) => { if (s.overall) counts[s.overall] += 1; });

  const matrix = useMemo(() => {
    const facilities = basicScores.map((b) => b.label);
    const cells = basicScores.flatMap((b, fi) => b.s.domains.map((d, di) => {
      const v = d.rag ? RAG_VALUE[d.rag] : 0;
      return { value: [di, fi, v], label: { color: v === 2 ? palette.ink : palette.onDark } };
    }));
    const option: Opt = {
      tooltip: tooltip({ formatter: (p: { value: number[] }) => { const b = basicScores[p.value[1]]; const d = b.s.domains[p.value[0]]; return `<b>${b.label}</b><br/>${d.name}: ${d.score} of ${d.applicable} applicable<br/>RAG: ${d.rag || 'Not rated'}${d.core ? '' : ' (not in overall)'}`; } }),
      grid: grid({ top: 8, bottom: 40 }),
      xAxis: categoryAxis(BASIC_IPC_DOMAINS.map((d) => d.name), { position: 'top', axisLabel: { color: palette.inkMuted, fontFamily: FONT, fontSize: 10, interval: 0, rotate: 35 } }),
      yAxis: categoryAxis(facilities, { inverse: true, axisLabel: { color: palette.inkSoft, fontFamily: FONT, fontSize: 11, width: 230, overflow: 'truncate' } }),
      visualMap: {
        type: 'piecewise', itemSymbol: 'rect', orient: 'horizontal', left: 'center', bottom: 0, itemWidth: 14, itemHeight: 10,
        textStyle: { fontFamily: FONT, color: palette.inkSoft, fontSize: 11 },
        pieces: [{ value: 3, label: 'G  Green', color: ragColour.Green }, { value: 2, label: 'A  Amber', color: ragColour.Amber }, { value: 1, label: 'R  Red', color: ragColour.Red }, { value: 0, label: 'Not rated', color: palette.ag50 }]
      },
      series: [{
        type: 'heatmap', data: cells,
        label: { show: true, fontFamily: FONT, fontSize: 11, fontWeight: 700, formatter: (p: { value: number[] }) => RAG_LETTER[p.value[2]] },
        itemStyle: { borderColor: palette.card, borderWidth: 3, borderRadius: 0 },
        emphasis: { itemStyle: { borderColor: palette.ag900, borderWidth: 2 } }
      }]
    };
    return { facilities, option, table: { columns: ['Facility', 'Unit assessed', 'Date', 'Type of assessment', 'Overall', ...BASIC_IPC_DOMAINS.map((d) => d.name)], rows: basicScores.map((b) => [b.rec.facility, unitOf(b.rec), fmtDate(b.rec.date), assessmentKind(b.rec.assessType) || 'Not recorded', b.s.overall || 'Not rated', ...b.s.domains.map((d) => d.rag || 'Not rated')]) } };
  }, [basicScores]);

  const domainAvg = useMemo(() => {
    const vals = BASIC_IPC_DOMAINS.map((d) => ({ d, v: mean(basicScores.map((b) => b.s.domains.find((x) => x.code === d.code)!).filter((x) => x.applicable).map((x) => (x.score / x.applicable) * 100)) }))
      .sort((a, b) => (a.v ?? 0) - (b.v ?? 0));
    const option: Opt = {
      tooltip: tooltip({ formatter: (p: { dataIndex: number }) => `<b>${vals[p.dataIndex].d.name}</b><br/>Average ${fmtPct(vals[p.dataIndex].v)} across ${basicScores.length} latest assessments` }),
      grid: grid({ right: 48, bottom: 36 }),
      legend: keyLegend(DOMAIN_KEY.map((k) => k.name)),
      xAxis: pctAxis(),
      yAxis: categoryAxis(vals.map((x) => x.d.name + (x.d.core ? '' : ' (not core)'))),
      series: [
        hBarSeries({ data: vals.map((x) => ({ value: x.v === null ? 0 : Math.round(x.v), itemStyle: { color: domainColour(x.d, x.v) } })), label: { show: true, position: 'right', formatter: '{c}%', color: palette.inkSoft, fontFamily: FONT, fontSize: 11 } }),
        ...keySeries(DOMAIN_KEY)
      ]
    };
    return { option, table: { columns: ['Standard', 'Average score (%)', 'Rating at the average', 'Core standard'], rows: vals.map((x) => [x.d.name, x.v === null ? null : Math.round(x.v), domainRating(x.d, x.v), x.d.core ? 'Yes' : 'No']) } };
  }, [basicScores]);

  const basicTrend = useMemo(() => {
    const quarters = Array.from(new Set(data.ipcBasic.map((r) => quarterKey(r.date)))).filter(Boolean).sort();
    const avg = quarters.map((q) => mean(data.ipcBasic.filter((r) => quarterKey(r.date) === q).map((r) => scoreBasicIpc(r).pct ?? 0)));
    const option: Opt = {
      tooltip: axisTooltip({ valueFormatter: (v: number) => fmtPct(v) }),
      grid: grid({ top: 28 }),
      xAxis: categoryAxis(quarters),
      yAxis: pctAxis(),
      series: [lineSeries({ name: 'Average core score', data: avg.map((v) => (v === null ? null : Math.round(v))), label: { show: true, formatter: '{c}%', position: 'top', color: palette.inkSoft, fontFamily: FONT, fontSize: 11 } })]
    };
    return { option, table: { columns: ['Quarter', 'Average core score (%)', 'Assessments'], rows: quarters.map((q, i) => [q, avg[i] === null ? null : Math.round(avg[i]!), data.ipcBasic.filter((r) => quarterKey(r.date) === q).length]) } };
  }, [data.ipcBasic]);

  const drawerData = useMemo(() => {
    if (!drawer) return null;
    // The drawer opens on a facility and unit; a link that names only the facility opens its most recent unit.
    const byDate = (a: { date?: string | null }, b: { date?: string | null }) => (a.date || '').localeCompare(b.date || '');
    let hist = all.ipcBasic.filter((r) => unitLabel(r) === drawer).sort(byDate);
    if (!hist.length) {
      const mine = all.ipcBasic.filter((r) => r.facility === drawer).sort(byDate);
      const last = mine[mine.length - 1];
      hist = last ? mine.filter((r) => unitLabel(r) === unitLabel(last)) : [];
    }
    const latest = hist[hist.length - 1];
    if (!latest) return null;
    const s = scoreBasicIpc(latest);
    const option: Opt = {
      tooltip: axisTooltip({ valueFormatter: (v: number) => fmtPct(v) }),
      grid: grid({ top: 24 }),
      xAxis: categoryAxis(hist.map((h) => fmtDate(h.date))),
      yAxis: pctAxis(),
      series: [lineSeries({ name: 'Core score', data: hist.map((h) => Math.round(scoreBasicIpc(h).pct ?? 0)) })]
    };
    return { latest, s, option, hist, label: unitLabel(latest) };
  }, [drawer, all.ipcBasic]);

  /* MoH IPC tool ---------------------------------------------------------------- */
  const mohOptions = mohScores.map((m) => m.label);
  const selectedMoh = mohScores.find((m) => m.label === mohFacility) || null;
  const regionalAreas = MOH_IPC_AREAS.map((a) => mean(mohScores.map((m) => m.s.areas.find((x) => x.id === a.id)!.pct).filter((v): v is number => v !== null)));

  const radar = useMemo(() => {
    const series: Opt[] = [{
      type: 'radar',
      data: [
        { name: 'Regional average', value: regionalAreas.map((v) => Math.round(v ?? 0)), lineStyle: { color: pair[1], width: 2, type: 'dashed' }, itemStyle: { color: pair[1] }, areaStyle: { color: 'rgba(194,165,90,0.12)' } },
        ...(selectedMoh ? [{ name: selectedMoh.label, value: selectedMoh.s.areas.map((a) => Math.round(a.pct ?? 0)), lineStyle: { color: pair[0], width: 2 }, itemStyle: { color: pair[0] }, areaStyle: { color: 'rgba(63,90,30,0.18)' } }] : [])
      ]
    }];
    return {
      option: {
        tooltip: tooltip(),
        legend: legend({ top: 'auto', bottom: 0, left: 'center', right: 'auto' }),
        radar: {
          radius: '58%', center: ['50%', '48%'], indicator: MOH_IPC_AREAS.map((a) => ({ name: a.short, max: 100 })),
          axisName: { color: palette.inkSoft, fontFamily: FONT, fontSize: 11 }, splitLine: { lineStyle: { color: palette.grid } },
          splitArea: { areaStyle: { color: [palette.card, palette.ag50] } }, axisLine: { lineStyle: { color: palette.border } }
        },
        series
      } as Opt,
      table: { columns: ['Thematic area', 'Regional average (%)', ...(selectedMoh ? [`${selectedMoh.label} (%)`] : [])], rows: MOH_IPC_AREAS.map((a, i) => [a.name, regionalAreas[i] === null ? null : Math.round(regionalAreas[i]!), ...(selectedMoh ? [Math.round(selectedMoh.s.areas[i].pct ?? 0)] : [])]) }
    };
  }, [mohScores, selectedMoh]); // eslint-disable-line react-hooks/exhaustive-deps

  const mohRank = useMemo(() => {
    const sorted = mohScores.slice().sort((a, b) => (a.s.pct ?? 0) - (b.s.pct ?? 0));
    const option: Opt = {
      tooltip: tooltip({ formatter: (p: { dataIndex: number }) => { const m = sorted[p.dataIndex]; return `<b>${m.label}</b><br/>Overall ${fmtPct(m.s.pct)}<br/>Assessed ${fmtDate(m.rec.date)}`; } }),
      grid: grid({ right: 48, bottom: 36 }),
      legend: scoreLegend(),
      xAxis: pctAxis(),
      yAxis: categoryAxis(sorted.map((m) => m.label), { axisLabel: { color: palette.inkSoft, fontFamily: FONT, fontSize: 11, width: 220, overflow: 'truncate' } }),
      series: [
        hBarSeries({ data: sorted.map((m) => ({ value: Math.round(m.s.pct ?? 0), itemStyle: { color: mohFacility === 'All' || mohFacility === m.label ? scoreColour(Math.round(m.s.pct ?? 0)) : palette.ag150 } })), label: { show: true, position: 'right', formatter: '{c}%', color: palette.inkSoft, fontFamily: FONT, fontSize: 11 } }),
        ...scoreLegendSeries()
      ]
    };
    return { option, sorted, height: Math.max(230, 80 + sorted.length * 30), table: { columns: ['Facility', 'Unit assessed', 'Date', 'Type of assessment', 'Overall (%)', ...MOH_IPC_AREAS.map((a) => a.name)], rows: mohScores.map((m) => [m.rec.facility, unitOf(m.rec), fmtDate(m.rec.date), assessmentKind(m.rec.assessType) || 'Not recorded', Math.round(m.s.pct ?? 0), ...m.s.areas.map((a) => (a.pct === null ? null : Math.round(a.pct)))]) } };
  }, [mohScores, mohFacility]);

  const ppe = useMemo(() => {
    const keys = Object.keys(PPE_ITEMS);
    const cells = mohScores.flatMap((m, fi) => keys.map((k, ki) => {
      const v = m.rec.items[`B8${k}`];
      const val = v === 'Yes' ? 2 : v === 'No' ? 1 : v === 'N/A' ? 3 : 0;
      return { value: [ki, fi, val], label: { color: val === 1 || val === 2 ? palette.onDark : palette.ink } };
    }));
    const option: Opt = {
      tooltip: tooltip({ formatter: (p: { value: number[] }) => `<b>${mohScores[p.value[1]].label}</b><br/>${PPE_ITEMS[keys[p.value[0]]]}: ${['not recorded', 'not available', 'available', 'not applicable'][p.value[2]]}` }),
      grid: grid({ top: 8, bottom: 40 }),
      xAxis: categoryAxis(keys.map((k) => PPE_ITEMS[k]), { position: 'top', axisLabel: { color: palette.inkMuted, fontFamily: FONT, fontSize: 10, interval: 0, rotate: 35 } }),
      yAxis: categoryAxis(mohOptions, { inverse: true, axisLabel: { color: palette.inkSoft, fontFamily: FONT, fontSize: 11, width: 210, overflow: 'truncate' } }),
      visualMap: { type: 'piecewise', itemSymbol: 'rect', orient: 'horizontal', left: 'center', bottom: 0, itemWidth: 14, itemHeight: 10, textStyle: { fontFamily: FONT, color: palette.inkSoft, fontSize: 11 }, pieces: [{ value: 2, label: 'Available', color: palette.perfGreen }, { value: 1, label: 'Not available', color: palette.perfRed }, { value: 3, label: 'Not applicable', color: palette.border }, { value: 0, label: 'Not recorded', color: palette.ag50 }] },
      series: [{ type: 'heatmap', data: cells, label: { show: true, fontFamily: FONT, fontSize: 10, formatter: (p: { value: number[] }) => ['', 'No', 'Yes', 'N/A'][p.value[2]] }, itemStyle: { borderColor: palette.card, borderWidth: 3, borderRadius: 0 } }]
    };
    return { option, table: { columns: ['Facility', 'Unit assessed', ...keys.map((k) => PPE_ITEMS[k])], rows: mohScores.map((m) => [m.rec.facility, unitOf(m.rec), ...keys.map((k) => m.rec.items[`B8${k}`] || '')]) } };
  }, [mohScores, mohOptions]);

  const coverage = useMemo(() => {
    const rows = mohScores.filter((m) => m.s.hhCoverage !== null || m.s.binCoverage !== null);
    const option: Opt = {
      tooltip: axisTooltip({ axisPointer: { type: 'shadow' }, valueFormatter: (v: number) => fmtPct(v) }),
      legend: legend(),
      grid: grid({ top: 32, right: 40 }),
      xAxis: pctAxis(),
      yAxis: categoryAxis(rows.map((m) => m.label), { axisLabel: { color: palette.inkSoft, fontFamily: FONT, fontSize: 11, width: 210, overflow: 'truncate' } }),
      series: [
        hBarSeries({ name: 'Hand hygiene stations', data: rows.map((m) => Math.round(m.s.hhCoverage ?? 0)), itemStyle: { color: pair[0], borderRadius: 0 } }),
        hBarSeries({ name: 'Colour-coded bins', data: rows.map((m) => Math.round(m.s.binCoverage ?? 0)), itemStyle: { color: pair[1], borderRadius: 0 } })
      ]
    };
    return { option, height: Math.max(220, 60 + rows.length * 44), empty: !rows.length, table: { columns: ['Facility', 'Unit assessed', 'Service points', 'Hand hygiene station coverage (%)', 'Bin coverage (%)', 'Self-reported HH compliance (%)'], rows: rows.map((m) => [m.rec.facility, unitOf(m.rec), m.rec.sdp ?? null, Math.round(m.s.hhCoverage ?? 0), Math.round(m.s.binCoverage ?? 0), m.rec.hhRate ?? null]) } };
  }, [mohScores]);

  const disposal = useMemo(() => {
    const methods = ['Incinerator', 'Autoclave', 'Placenta pit', 'Burn pit', 'Transported offsite for disposal'];
    const counts = methods.map((m) => mohScores.filter((x) => (x.rec.disposal || []).includes(m)).length);
    const option: Opt = {
      tooltip: tooltip({ formatter: (p: { name: string; value: number }) => `<b>${p.name}</b><br/>${p.value} of ${mohScores.length} latest assessments` }),
      grid: grid({ right: 32 }),
      xAxis: valueAxis({ minInterval: 1 }),
      yAxis: categoryAxis(methods),
      series: [hBarSeries({ data: counts, label: { show: true, position: 'right', color: palette.inkSoft, fontFamily: FONT, fontSize: 11 } })]
    };
    return { option, table: { columns: ['Disposal method', 'Latest assessments'], rows: methods.map((m, i) => [m, counts[i]]) } };
  }, [mohScores]);

  const basicEmpty = !basicScores.length;
  const mohEmpty = !mohScores.length;
  const basicWit = useMemo(() => witMeetingsCard(basicScores), [basicScores]);
  const mohWit = useMemo(() => witMeetingsCard(mohScores), [mohScores]);

  return (
    <div className="tab">
      <SectionTitle title="Infection prevention and control" text="Two complementary tools: the Basic IPC Assessment with Red, Amber and Green ratings, and the Ministry of Health IPC Facility Assessment Tool (May 2024). Each chart uses the latest assessment of each facility, and of each unit where a unit was assessed, in the selected period; choose a unit under Department or ward to see that unit alone." />
      <div className="toolbar">
        <Segmented label="IPC tool" value={view} onChange={setView} options={[{ id: 'basic', label: 'Basic IPC (RAG)' }, { id: 'moh', label: 'IPC tool (MoH 2024)' }]} />
        {view === 'moh' && <Select label="Compare facility or unit" value={mohFacility} options={mohOptions} onChange={setMohFacility} allLabel="Regional average only" />}
      </div>

      {view === 'basic' ? (
        <>
          <div className="kpis">
            <Kpi label="Facilities assessed" value={String(basicFacilities)} sub={assessedSub(basicScores.length, basicFacilities)} />
            <div className="kpi"><span className="kpi-label">Overall rating</span><span className="kpi-tags"><StatusTag tone="good" label={`${counts.Green} Green`} /><StatusTag tone="warn" label={`${counts.Amber} Amber`} /><StatusTag tone="bad" label={`${counts.Red} Red`} /></span><span className="kpi-sub">Colour with the highest count; ties take the lower colour</span></div>
            <Kpi label="Average core score" value={fmtPct(mean(basicScores.map((b) => b.s.pct ?? 0)))} sub="Linen excluded, as in the tool" />
          </div>
          <div className="grid">
            <ChartCard span={3} title="RAG status by standard" subtitle="Each cell shows the rating for one standard, by facility and unit assessed. Select a row to open its profile." option={matrix.option} table={matrix.table}
              height={Math.max(260, 150 + matrix.facilities.length * 34)} empty={basicEmpty} emptyText={`No Basic IPC assessments in this period${forms.ipcBasic?.shortUrl ? `. Submit at ${forms.ipcBasic.shortUrl}` : ''}.`}
              onClick={(p) => { const f = matrix.facilities[(p.value as number[])[1]]; if (f) setDrawer(f); }} />
            <ChartCard span={2} title="Average score by standard" subtitle="Lowest standards first, each rated at its average with the tool's own Red, Amber and Green thresholds and shaded deeper the higher the score. Linen is not a core standard." option={domainAvg.option} table={domainAvg.table} height={380} empty={basicEmpty} />
            <ChartCard title="Average core score by quarter" subtitle="All facilities, Uganda financial year quarters." option={basicTrend.option} table={basicTrend.table} height={380} empty={basicEmpty} />
            <ChartCard span={3} title="Unit WIT meetings" subtitle={`${WIT_SUBTITLE} ${basicWit.summary}`.trim()} option={basicWit.option} table={basicWit.table} height={basicWit.height} empty={basicWit.empty} emptyText={WIT_EMPTY} />
            <SelfExternalCard rows={basicVersus} score="Core score" countLabel="assessment" perFacilityNote="Core standards score (Yes answers among those that apply): the latest self-assessment and the latest external assessment of each facility, averaged over its units where units were assessed" />
            <AssessmentList key="basic" all={all} filters={filters} setFilters={setFilters} tools={BASIC_TOOLS}
              emptyText={`No Basic IPC assessments in this period${forms.ipcBasic?.shortUrl ? `. Submit at ${forms.ipcBasic.shortUrl}` : ''}.`}
              subtitle="Every Basic IPC assessment for the selected period, district, facility and unit, newest first, with its overall rating. Select a row to open its profile."
              onRow={(r) => setDrawer(rowLabel(r))} />
          </div>
        </>
      ) : (
        <>
          <div className="kpis">
            <Kpi label="Facilities assessed" value={String(mohFacilities)} sub={assessedSub(mohScores.length, mohFacilities)} />
            <Kpi label="Average overall score" value={fmtPct(mean(mohScores.map((m) => m.s.pct ?? 0)))} sub="Across eight thematic areas" />
            <Kpi label="Hand hygiene station coverage" value={fmtPct(mean(mohScores.map((m) => m.s.hhCoverage).filter((v): v is number => v !== null)))} sub="Functional stations per service point" />
            <Kpi label="Colour-coded bin coverage" value={fmtPct(mean(mohScores.map((m) => m.s.binCoverage).filter((v): v is number => v !== null)))} sub="Service points fully equipped" />
          </div>
          <div className="grid">
            <ChartCard title="Thematic area profile" subtitle={selectedMoh ? `${selectedMoh.label} against the regional average.` : 'Regional average. Choose a facility or unit above, or select a bar, to compare.'} option={radar.option} table={radar.table} height={380} empty={mohEmpty}
              emptyText={`No IPC Facility Assessment Tool submissions in this period${forms.ipcMoh?.shortUrl ? `. Submit at ${forms.ipcMoh.shortUrl}` : ''}.`} />
            <ChartCard span={2} title="Overall score by facility" subtitle="Latest assessment of each facility and unit assessed, coloured by score band and shaded deeper the higher the score. Select a bar to compare it on the profile." option={mohRank.option} table={mohRank.table} height={Math.max(380, mohRank.height)} empty={mohEmpty}
              onClick={(p) => { const m = mohRank.sorted[p.dataIndex as number]; if (m) setMohFacility(mohFacility === m.label ? 'All' : m.label); }} />
            <ChartCard span={2} title="PPE available at the time of assessment" subtitle="Item B8 of the tool, by facility and unit assessed." option={ppe.option} table={ppe.table} height={Math.max(240, 150 + mohScores.length * 32)} empty={mohEmpty} />
            <ChartCard title="Infectious waste disposal" subtitle="Methods in use (a facility may use several)." option={disposal.option} table={disposal.table} height={260} empty={mohEmpty} />
            <ChartCard span={3} title="Hand hygiene stations and colour-coded bins" subtitle="Share of service delivery points covered, by facility and unit assessed." option={coverage.option} table={coverage.table} height={coverage.height} empty={mohEmpty || coverage.empty} emptyText="Service point counts have not been recorded yet." />
            <ChartCard span={3} title="Unit WIT meetings" subtitle={`${WIT_SUBTITLE} ${mohWit.summary}`.trim()} option={mohWit.option} table={mohWit.table} height={mohWit.height} empty={mohWit.empty} emptyText={WIT_EMPTY} />
            <SelfExternalCard rows={mohVersus} score="Overall score" countLabel="assessment" perFacilityNote="Overall score on the MoH IPC tool: the latest self-assessment and the latest external assessment of each facility, averaged over its units where units were assessed" />
            <AssessmentList key="moh" all={all} filters={filters} setFilters={setFilters} tools={MOH_TOOLS}
              emptyText={`No IPC Facility Assessment Tool submissions in this period${forms.ipcMoh?.shortUrl ? `. Submit at ${forms.ipcMoh.shortUrl}` : ''}.`}
              subtitle="Every IPC Facility Assessment Tool (MoH 2024) assessment for the selected period, district, facility and unit, newest first. Select a row to compare it on the thematic area profile."
              onRow={(r) => { setMohFacility(rowLabel(r)); if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' }); }} />
          </div>
        </>
      )}

      <Drawer open={!!drawerData} title={drawerData ? drawerData.label : drawer || ''} subtitle={drawerData ? `Basic IPC Assessment, unit assessed: ${unitOf(drawerData.latest)}; latest on ${fmtDate(drawerData.latest.date)}` : ''} onClose={() => setDrawer(null)}>
        {drawerData && (
          <>
            <div className="drawer-kpis">
              <div><span className="kpi-label">Overall</span><RagPill rag={drawerData.s.overall} /></div>
              <div><span className="kpi-label">Core score</span><b>{fmtPct(drawerData.s.pct)}</b></div>
              <div><span className="kpi-label">Assessments</span><b>{drawerData.hist.length}</b></div>
            </div>
            <DataTable table={{ columns: ['Standard', 'Score', 'Applicable', 'RAG'], rows: drawerData.s.domains.map((d) => [d.name + (d.core ? '' : ' (not core)'), d.score, d.applicable, d.rag || 'Not rated']) }} />
            {drawerData.hist.length > 1 && <ChartCard title="Core score over time" option={drawerData.option} height={220} />}
          </>
        )}
      </Drawer>
    </div>
  );
}

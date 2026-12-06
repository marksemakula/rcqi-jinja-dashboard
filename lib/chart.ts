/* Shared ECharts option builders in the army green theme. */
import { palette, sequential } from './palette';

export type Opt = Record<string, any>;

export const FONT = 'Ubuntu, system-ui, sans-serif';

export const textStyle = { fontFamily: FONT, color: palette.inkSoft, fontSize: 12 };

export const tooltip = (extra: Opt = {}): Opt => ({
  trigger: 'item',
  confine: true,
  backgroundColor: palette.card,
  borderColor: palette.border,
  borderWidth: 1,
  padding: [8, 12],
  textStyle: { fontFamily: FONT, color: palette.ink, fontSize: 12 },
  extraCssText: 'border-radius:0;box-shadow:0 8px 24px rgba(40,49,15,0.14);',
  ...extra
});

export const axisTooltip = (extra: Opt = {}): Opt =>
  tooltip({ trigger: 'axis', axisPointer: { type: 'line', lineStyle: { color: palette.ag300, width: 1 } }, ...extra });

export const categoryAxis = (data: string[], extra: Opt = {}): Opt => ({
  type: 'category',
  data,
  axisLine: { lineStyle: { color: palette.border } },
  axisTick: { show: false },
  axisLabel: { color: palette.inkMuted, fontFamily: FONT, fontSize: 11, hideOverlap: true },
  ...extra
});

export const valueAxis = (extra: Opt = {}): Opt => ({
  type: 'value',
  splitLine: { lineStyle: { color: palette.grid } },
  axisLine: { show: false },
  axisLabel: { color: palette.inkMuted, fontFamily: FONT, fontSize: 11 },
  ...extra
});

export const pctAxis = (extra: Opt = {}): Opt => valueAxis({ min: 0, max: 100, axisLabel: { color: palette.inkMuted, fontFamily: FONT, fontSize: 11, formatter: '{value}%' }, ...extra });

export const grid = (extra: Opt = {}): Opt => ({ left: 8, right: 16, top: 24, bottom: 8, containLabel: true, ...extra });

export const legend = (extra: Opt = {}): Opt => ({
  top: 0,
  right: 0,
  icon: 'rect',
  itemWidth: 12,
  itemHeight: 8,
  textStyle: { fontFamily: FONT, color: palette.inkSoft, fontSize: 11 },
  ...extra
});

export const barSeries = (extra: Opt = {}): Opt => ({
  type: 'bar',
  barMaxWidth: 28,
  itemStyle: { borderRadius: 0, color: palette.ag600 },
  emphasis: { focus: 'self', itemStyle: { color: palette.ag800 } },
  ...extra
});

export const hBarSeries = (extra: Opt = {}): Opt => ({
  type: 'bar',
  barMaxWidth: 18,
  itemStyle: { borderRadius: 0, color: palette.ag600 },
  emphasis: { focus: 'self', itemStyle: { color: palette.ag800 } },
  ...extra
});

export const lineSeries = (extra: Opt = {}): Opt => ({
  type: 'line',
  smooth: false,
  symbol: 'rect',
  symbolSize: 8,
  lineStyle: { width: 2, color: palette.ag600 },
  itemStyle: { color: palette.ag600, borderColor: palette.card, borderWidth: 2 },
  emphasis: { focus: 'series' },
  ...extra
});

/** Heatmap cell with a label colour that stays readable on dark army green cells. */
export const heatCell = (x: number, y: number, v: number | string, min: number, max: number): Opt => {
  const t = typeof v === 'number' && max > min ? (v - min) / (max - min) : 0;
  return { value: [x, y, v], label: { color: t > 0.5 ? palette.onDark : palette.ink } };
};

export const heatVisualMap = (min = 0, max = 100, extra: Opt = {}): Opt => ({
  min,
  max,
  calculable: false,
  orient: 'horizontal',
  left: 'center',
  bottom: 0,
  itemWidth: 10,
  itemHeight: 120,
  inRange: { color: sequential.slice(1) },
  textStyle: { fontFamily: FONT, color: palette.inkMuted, fontSize: 11 },
  ...extra
});

export const dataZoom = (start = 0): Opt[] => [
  { type: 'inside', start, end: 100 },
  {
    type: 'slider', start, end: 100, height: 16, bottom: 4, borderColor: palette.border,
    fillerColor: 'rgba(95,114,46,0.18)', handleStyle: { color: palette.ag600 }, textStyle: { color: palette.inkMuted, fontFamily: FONT },
    dataBackground: { lineStyle: { color: palette.ag300 }, areaStyle: { color: palette.ag100 } },
    selectedDataBackground: { lineStyle: { color: palette.ag600 }, areaStyle: { color: palette.ag200 } }
  }
];

export const targetLine = (value: number, label = 'Target'): Opt => ({
  silent: true,
  symbol: 'none',
  lineStyle: { color: palette.khakiDark, type: 'dashed', width: 1.5 },
  label: { formatter: `${label} ${value}%`, color: palette.khakiDark, fontFamily: FONT, fontSize: 11, position: 'insideEndTop' },
  data: [{ yAxis: value }]
});

/** Colour a bar by whether it is selected in a cross-filter. */
export const selColour = (selected: string | null, name: string, base: string = palette.ag600) =>
  !selected || selected === name ? base : palette.ag150;

/* Score bands (request of 6 Dec 2026) ------------------------------------------------------------------------------- */
/** Scores are coloured red below 50%, yellow from 50% to 79%, green from 80% to 99% and blue at 100% (full marks). */
export const YELLOW_FROM = 50;
export const GREEN_FROM = 80;
export const FULL_MARKS = 100;

export interface ScoreBand { key: 'red' | 'yellow' | 'green' | 'blue'; label: string; color: string; text: string; min: number }

/**
 * The bands, lowest first. Hand hygiene starts green at its own target (50% to 100%); a band left empty by the target
 * is dropped, so the key never shows a range that cannot occur.
 */
export function scoreBands(greenFrom: number = GREEN_FROM): ScoreBand[] {
  const g = Math.max(YELLOW_FROM, Math.min(FULL_MARKS, greenFrom));
  const bands: ScoreBand[] = [
    { key: 'red', label: `Below ${YELLOW_FROM}%`, color: palette.perfRed, text: palette.onDark, min: -Infinity },
    { key: 'yellow', label: `${YELLOW_FROM}% to ${g - 1}%`, color: palette.perfYellow, text: palette.ink, min: YELLOW_FROM },
    { key: 'green', label: `${g}% to 99%`, color: palette.perfGreen, text: palette.onDark, min: g },
    { key: 'blue', label: '100%, full marks', color: palette.perfBlue, text: palette.onDark, min: FULL_MARKS }
  ];
  return bands.filter((b, i) => i === bands.length - 1 || b.min < bands[i + 1].min);
}

/** The band of a score as shown (pass the rounded value the chart displays), or null where there is no score. */
export function scoreBand(v: number | null | undefined, greenFrom: number = GREEN_FROM): ScoreBand | null {
  if (v === null || v === undefined || !Number.isFinite(v)) return null;
  const bands = scoreBands(greenFrom);
  for (let i = bands.length - 1; i >= 0; i--) if (v >= bands[i].min) return bands[i];
  return bands[0];
}

export const scoreColour = (v: number | null | undefined, greenFrom: number = GREEN_FROM) => scoreBand(v, greenFrom)?.color ?? palette.ag100;

/** A heatmap cell coloured by score band (through scoreVisualMap) with a label colour that reads on that band. */
export const scoreCell = (x: number, y: number, v: number | string, greenFrom: number = GREEN_FROM): Opt => {
  const b = typeof v === 'number' ? scoreBand(v, greenFrom) : null;
  return { value: [x, y, v], label: { color: b ? b.text : palette.ink } };
};

/** The key and colours of a score heatmap: one piece per band, fixed (selecting a piece does not hide cells). */
export const scoreVisualMap = (greenFrom: number = GREEN_FROM, extra: Opt = {}): Opt => {
  const bands = scoreBands(greenFrom);
  return {
    type: 'piecewise', itemSymbol: 'rect', orient: 'horizontal', left: 'center', bottom: 0, itemWidth: 14, itemHeight: 10, itemGap: 14, selectedMode: false,
    textStyle: { fontFamily: FONT, color: palette.inkSoft, fontSize: 11 },
    pieces: bands.map((b, i) => ({ ...(i > 0 ? { gte: b.min } : {}), ...(i < bands.length - 1 ? { lt: bands[i + 1].min } : {}), label: b.label, color: b.color })),
    outOfRange: { color: palette.ag50 },
    ...extra
  };
};

/**
 * The key of a bar chart coloured by score band: one empty series per band (scatter, so no bar space is taken), shown
 * in a fixed legend at the foot of the chart. Leave about 32 px at the bottom of the grid for it.
 */
export const scoreLegendSeries = (greenFrom: number = GREEN_FROM): Opt[] =>
  scoreBands(greenFrom).map((b) => ({ type: 'scatter', name: b.label, data: [], silent: true, itemStyle: { color: b.color, opacity: 1 } }));

export const scoreLegend = (greenFrom: number = GREEN_FROM, extra: Opt = {}): Opt =>
  legend({ data: scoreBands(greenFrom).map((b) => b.label), selectedMode: false, top: 'auto', bottom: 0, left: 'center', right: 'auto', itemGap: 14, ...extra });

/** A key of named colours for a chart whose bars use other categories (WIT meetings, PPE). */
export const keySeries = (items: { name: string; color: string }[]): Opt[] =>
  items.map((k) => ({ type: 'scatter', name: k.name, data: [], silent: true, itemStyle: { color: k.color, opacity: 1 } }));

export const keyLegend = (names: string[], extra: Opt = {}): Opt =>
  legend({ data: names, selectedMode: false, top: 'auto', bottom: 0, left: 'center', right: 'auto', itemGap: 14, ...extra });

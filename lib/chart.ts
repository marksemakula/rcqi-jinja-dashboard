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

/* Score bands (requests of 6 Dec 2026) ------------------------------------------------------------------------------ */
/**
 * Scores are coloured red below 50%, yellow from 50% to 79% and green from 80% to 100%, each shaded deeper the higher
 * the score sits in its band; blue is kept for a score above 100%.
 */
export const YELLOW_FROM = 50;
export const GREEN_FROM = 80;
export const FULL_MARKS = 100;

export type BandKey = 'red' | 'yellow' | 'green' | 'blue';
export interface ScoreBand { key: BandKey; label: string; color: string; min: number; max: number }

/** The light and dark ends of each colour; blue is one shade. */
export const BAND_RAMPS: Record<BandKey, [string, string]> = {
  red: [palette.perfRedLight, palette.perfRedDark],
  yellow: [palette.perfYellowLight, palette.perfYellowDark],
  green: [palette.perfGreenLight, palette.perfGreenDark],
  blue: [palette.perfBlue, palette.perfBlue]
};

const rgbOf = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const hexOf = (rgb: number[]) => '#' + rgb.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('').toUpperCase();

/** A colour t of the way from a to b (t from 0 to 1). */
export const mix = (a: string, b: string, t: number) => { const x = rgbOf(a); const y = rgbOf(b); const k = Math.max(0, Math.min(1, t)); return hexOf(x.map((v, i) => v + (y[i] - v) * k)); };

/** Dark ink on light shades, light text on dark ones (relative luminance, as in WCAG). */
export function readableOn(hex: string) {
  const [r, g, b] = rgbOf(hex).map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.3 ? palette.ink : palette.onDark;
}

/** The middle shade of a colour, used for its swatch in a key. */
export const bandSwatch = (key: BandKey) => mix(BAND_RAMPS[key][0], BAND_RAMPS[key][1], 0.5);

/**
 * The bands, lowest first. Hand hygiene starts green at its own target (50% to 100%); a band left empty by the target
 * is dropped, so the key never shows a range that cannot occur.
 */
export function scoreBands(greenFrom: number = GREEN_FROM): ScoreBand[] {
  const g = Math.max(YELLOW_FROM, Math.min(FULL_MARKS, greenFrom));
  const bands: ScoreBand[] = [
    { key: 'red', label: `Below ${YELLOW_FROM}%`, color: bandSwatch('red'), min: 0, max: YELLOW_FROM },
    { key: 'yellow', label: `${YELLOW_FROM}% to ${g - 1}%`, color: bandSwatch('yellow'), min: YELLOW_FROM, max: g },
    { key: 'green', label: g < FULL_MARKS ? `${g}% to ${FULL_MARKS}%` : `${FULL_MARKS}%`, color: bandSwatch('green'), min: g, max: FULL_MARKS },
    { key: 'blue', label: `Above ${FULL_MARKS}%`, color: palette.perfBlue, min: FULL_MARKS, max: FULL_MARKS }
  ];
  return bands.filter((b) => b.key === 'green' || b.key === 'blue' || b.min < b.max);
}

/** The band of a score as shown (pass the rounded value the chart displays), or null where there is no score. */
export function scoreBand(v: number | null | undefined, greenFrom: number = GREEN_FROM): ScoreBand | null {
  if (v === null || v === undefined || !Number.isFinite(v)) return null;
  const bands = scoreBands(greenFrom);
  const find = (k: BandKey) => bands.find((b) => b.key === k)!;
  if (v > FULL_MARKS) return find('blue');
  const g = find('green');
  if (v >= g.min) return g;
  return v >= YELLOW_FROM ? find('yellow') : find('red');
}

/** The shade of a colour for a value between lo and hi: lightest at lo, deepest at hi. */
export const shadeBetween = (key: BandKey, v: number, lo: number, hi: number) =>
  mix(BAND_RAMPS[key][0], BAND_RAMPS[key][1], hi > lo ? (v - lo) / (hi - lo) : 1);

/** The colour of a score: its band's colour, deeper the higher the score sits in the band. */
export function scoreShade(v: number | null | undefined, greenFrom: number = GREEN_FROM): string {
  const b = scoreBand(v, greenFrom);
  if (!b || v === null || v === undefined) return palette.ag100;
  return shadeBetween(b.key, v, b.min, b.max);
}

/** Kept for older callers: the shaded colour of a score. */
export const scoreColour = scoreShade;

export interface GridCell { x: number; y: number; v: number | null }

/**
 * A grid of score bars (in place of a heat map): each cell holds a bar as long as its score, out of a track that marks
 * 100%, shaded by score; the value sits at the end of the bar. A cell with no score shows the empty track only.
 * Clicks and tooltips receive [x, y, value] as a heat map's did.
 */
export function scoreGridSeries(cells: GridCell[], opts: { greenFrom?: number; fontSize?: number } = {}): Opt {
  const greenFrom = opts.greenFrom ?? GREEN_FROM;
  const fs = opts.fontSize ?? 11;
  return {
    type: 'custom',
    data: cells.map((c) => [c.x, c.y, c.v === null || !Number.isFinite(c.v) ? '-' : c.v]),
    encode: { x: 0, y: 1, tooltip: 2 },
    renderItem: (_params: unknown, api: { value: (i: number) => number | string; coord: (v: number[]) => number[]; size: (v: number[]) => number[] }) => {
      const x = Number(api.value(0));
      const y = Number(api.value(1));
      const raw = api.value(2);
      const [cx, cy] = api.coord([x, y]);
      const [w, h] = api.size([1, 1]);
      const gap = 4;
      const left = cx - w / 2 + gap / 2;
      const top = cy - h / 2 + gap / 2;
      const width = Math.max(0, w - gap);
      const height = Math.max(0, h - gap);
      const children: Opt[] = [{ type: 'rect', shape: { x: left, y: top, width, height }, style: { fill: palette.ag50, stroke: palette.border, lineWidth: 1 } }];
      const v = typeof raw === 'number' && Number.isFinite(raw) ? raw : null;
      if (v !== null) {
        const fill = scoreShade(v, greenFrom);
        const len = width * Math.max(0, Math.min(1, v / FULL_MARKS));
        const text = `${Math.round(v * 10) / 10}%`;
        const textWidth = text.length * fs * 0.62;
        const inside = len >= textWidth + 10;
        children.push({ type: 'rect', shape: { x: left, y: top, width: len, height }, style: { fill } });
        children.push({
          type: 'text',
          style: {
            text, x: inside ? left + len - 5 : left + len + 5, y: top + height / 2, align: inside ? 'right' : 'left', verticalAlign: 'middle',
            fill: inside ? readableOn(fill) : palette.ink, font: `700 ${fs}px ${FONT}`
          }
        });
      }
      return { type: 'group', children };
    }
  };
}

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

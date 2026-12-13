<script setup lang="ts">
import { formatDate, formatNumber, pluralize, PLURALS, type VisitSummary } from '@obnovimo/shared';

/**
 * Visits over time, one column for each hour or day. Everything in it is also in the table below,
 * for people who can't see the drawing or can't point at a column.
 */
const props = defineProps<{ summary: Pick<VisitSummary, 'timeline' | 'step'>; label: string }>();

const HEIGHT = 240;
const TOP = 12;
const BOTTOM = 30;
const LEFT = 44;

const frame = useTemplateRef<HTMLElement>('frame');
const width = ref(640);
let observer: ResizeObserver | undefined;
onMounted(() => {
  if (!frame.value) return;
  width.value = frame.value.clientWidth;
  observer = new ResizeObserver(([entry]) => {
    if (entry) width.value = entry.contentRect.width;
  });
  observer.observe(frame.value);
});
onBeforeUnmount(() => observer?.disconnect());

const entries = computed(() =>
  props.summary.timeline.map((entry) => {
    const { day, month, hour } = clockInSerbia(entry.start);
    const next = String((Number(hour) + 1) % 24).padStart(2, '0');
    const isHour = props.summary.step === 'hour';
    return {
      ...entry,
      short: isHour ? `${hour} h` : `${day}. ${month}.`,
      long: isHour ? `${formatDate(entry.start)} od ${hour} do ${next} h` : formatDate(entry.start),
    };
  }),
);

/** Round numbers, whole visits only, and never a chart without height. */
const scale = computed(() => {
  const highest = Math.max(...entries.value.map(({ visits }) => visits), 1);
  const rough = highest / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const factor = [1, 2, 5, 10].find((candidate) => candidate * power >= rough) ?? 10;
  const step = Math.max(1, factor * power);
  const top = Math.ceil(highest / step) * step;
  return { top, ticks: Array.from({ length: top / step + 1 }, (_, index) => index * step) };
});
const plotHeight = HEIGHT - TOP - BOTTOM;
const y = (visits: number): number => TOP + plotHeight * (1 - visits / scale.value.top);

const columns = computed(() => {
  const slot = Math.max(1, (width.value - LEFT) / Math.max(1, entries.value.length));
  const size = Math.min(24, Math.max(1, slot - Math.min(2, slot * 0.3)));
  return entries.value.map((entry, index) => {
    const center = LEFT + slot * (index + 0.5);
    const top = y(entry.visits);
    const base = HEIGHT - BOTTOM;
    const radius = Math.min(4, size / 2, base - top);
    const left = center - size / 2;
    return {
      entry,
      slot,
      center,
      top,
      // Rounded at the end that carries the value, square where it stands.
      path: `M${left} ${base}V${top + radius}Q${left} ${top} ${left + radius} ${top}H${left + size - radius}Q${left + size} ${top} ${left + size} ${top + radius}V${base}Z`,
    };
  });
});
/** As many labels as fit, counted from the latest one. */
const labelled = computed(() => {
  const every = Math.ceil(84 / (columns.value[0]?.slot ?? 84));
  const last = columns.value.length - 1;
  return columns.value.filter((_, index) => (last - index) % every === 0);
});

const hovered = ref<number | null>(null);
const current = computed(() => (hovered.value === null ? undefined : columns.value[hovered.value]));
function follow(event: PointerEvent): void {
  const { left } = (event.currentTarget as Element).getBoundingClientRect();
  const slot = columns.value[0]?.slot ?? 1;
  const index = Math.floor((event.clientX - left - LEFT) / slot);
  hovered.value = index >= 0 && index < columns.value.length ? index : null;
}
/** Kept inside the chart, also above the first and the last column. */
const tooltipStyle = computed(() => {
  const half = 88;
  const center = current.value?.center ?? 0;
  return { left: `${Math.max(half, Math.min(width.value - half, center)) - half}px` };
});

const total = computed(() => entries.value.reduce((sum, { visits }) => sum + visits, 0));
const busiest = computed(() =>
  entries.value.reduce((best, entry) => (entry.visits > best.visits ? entry : best)),
);
const description = computed(() =>
  total.value === 0
    ? `${props.label}. Nema poseta.`
    : `${props.label}. Ukupno ${pluralize(total.value, PLURALS.visit)}. Najviše: ${busiest.value.long}, ${busiest.value.visits}.`,
);
</script>

<template>
  <div>
    <div ref="frame" class="relative">
      <!-- When the screen gets narrower, the new width is known a moment later. Until then it is cut off. -->
      <svg
        role="img"
        :aria-label="description"
        :width="width"
        :height="HEIGHT"
        class="block max-w-full"
        @pointermove="follow"
        @pointerdown="follow"
        @pointerleave="hovered = null"
      >
        <g v-for="tick in scale.ticks" :key="tick">
          <line
            :x1="LEFT"
            :x2="width"
            :y1="y(tick)"
            :y2="y(tick)"
            :class="tick === 0 ? 'stroke-field' : 'stroke-rule'"
            shape-rendering="crispEdges"
          />
          <text
            :x="LEFT - 10"
            :y="y(tick)"
            dy="0.32em"
            text-anchor="end"
            class="fill-ink-soft figures text-small"
          >
            {{ formatNumber(tick) }}
          </text>
        </g>
        <template v-for="(column, index) in columns" :key="column.entry.start">
          <path
            v-if="column.entry.visits > 0"
            :d="column.path"
            :class="hovered === index ? 'fill-forest-dark' : 'fill-forest'"
          />
        </template>
        <text
          v-for="column in labelled"
          :key="column.entry.start"
          :x="Math.min(column.center, width - 26)"
          :y="HEIGHT - 8"
          text-anchor="middle"
          class="fill-ink-soft figures text-small"
        >
          {{ column.entry.short }}
        </text>
      </svg>
      <div
        v-if="current"
        class="border-field rounded-control text-small pointer-events-none absolute top-0 w-44 border bg-white px-3 py-2 leading-snug"
        :style="tooltipStyle"
        aria-hidden="true"
      >
        <strong class="figures">{{ pluralize(current.entry.visits, PLURALS.visit) }}</strong>
        <span class="text-ink-soft block">{{ current.entry.long }}</span>
        <span class="text-ink-soft block"
          >Otvoreno strana: {{ formatNumber(current.entry.pageViews) }}</span
        >
      </div>
    </div>

    <details class="mt-2">
      <summary class="link text-small flex min-h-11 items-center">Prikaži kao tabelu</summary>
      <table class="text-small w-full">
        <caption class="sr-only">
          {{
            label
          }}
        </caption>
        <thead>
          <tr class="border-ink border-b text-left">
            <th scope="col" class="py-2 pr-4 font-semibold">
              {{ summary.step === 'hour' ? 'Sat' : 'Dan' }}
            </th>
            <th scope="col" class="py-2 pr-4 text-right font-semibold">Posete</th>
            <th scope="col" class="py-2 text-right font-semibold">Strane</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="entry in entries" :key="entry.start" class="border-rule border-b">
            <th scope="row" class="py-1.5 pr-4 text-left font-normal">{{ entry.long }}</th>
            <td class="figures py-1.5 pr-4 text-right">{{ formatNumber(entry.visits) }}</td>
            <td class="figures py-1.5 text-right">{{ formatNumber(entry.pageViews) }}</td>
          </tr>
        </tbody>
      </table>
    </details>
  </div>
</template>

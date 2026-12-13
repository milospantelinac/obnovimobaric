<script setup lang="ts">
/**
 * An elevation of an imaginary house, drawn the way the whole site thinks: what is solid is there,
 * what is dashed or hatched is still missing. The numbers belong to the schedule next to it.
 */
const id = useId();

const ROOF = { top: 150, bottom: 292, left: [226, 112], right: [534, 648] } as const;
const ROWS = 8;
const TILE = 26;
/** Where the new tiles end in each row, counted in tiles from the left. */
const LAID = [9, 10, 9, 11, 10, 12, 11, 12];

const rowHeight = (ROOF.bottom - ROOF.top) / ROWS;
const START = 100;

const tiles = LAID.map((count, row) => {
  const y = ROOF.top + (row + 1) * rowHeight;
  const x = START + (row % 2) * (TILE / 2) - TILE;
  const scallops = `a${TILE / 2} 7 0 0 0 ${TILE} 0`.repeat(count + 2);
  const joints = Array.from({ length: count + 3 }, (_, index) => {
    const joint = x + index * TILE;
    return `M${joint} ${y - rowHeight}V${y}`;
  }).join('');
  return { row, end: x + (count + 2) * TILE, y, scallops: `M${x} ${y}${scallops}`, joints };
});

const laidOutline = [
  `M${START - TILE} ${ROOF.top}`,
  ...tiles.map(({ end, y }) => `H${end}V${y}`),
  `H${START - TILE}Z`,
].join('');

const rafters = Array.from({ length: 9 }, (_, index) => 388 + index * 32);

const bricks = Array.from({ length: 12 }, (_, row) => {
  const y = 300 + row * 17;
  const joints = Array.from(
    { length: 7 },
    (_, index) => `M${428 + index * 34 + (row % 2) * 17} ${y}v17`,
  ).join('');
  return `M420 ${y}H620${joints}`;
}).join('');

const callouts = [
  { number: 1, x: 590, y: 196, line: 'M572 206 535 232' },
  { number: 2, x: 230, y: 470, line: 'M230 450V424' },
  { number: 3, x: 452, y: 470, line: 'M434 464 404 448' },
  { number: 4, x: 672, y: 386, line: 'M652 390 600 402' },
];
</script>

<template>
  <svg viewBox="60 90 660 490" class="h-auto w-full" aria-hidden="true">
    <defs>
      <clipPath :id="`${id}-roof`">
        <path
          :d="`M${ROOF.left[0]} ${ROOF.top}H${ROOF.right[0]}L${ROOF.right[1]} ${ROOF.bottom}H${ROOF.left[1]}Z`"
        />
      </clipPath>
      <clipPath :id="`${id}-bare`">
        <path d="M610 296V516H470l14-30-26-34 22-38-34-30 30-34-20-32 12-22Z" />
      </clipPath>
    </defs>

    <!-- Chimney -->
    <path d="M458 116h40v58h-40z" class="stroke-ink fill-white" stroke-width="2.5" />
    <path d="M452 106h52v12h-52z" class="fill-sage stroke-ink" stroke-width="2.5" />

    <!-- Walls: plastered on the left, bare blocks on the right -->
    <path d="M150 292H610V516H150Z" class="fill-white" />
    <g :clip-path="`url(#${id}-bare)`">
      <path d="M440 290H612V518H440Z" class="fill-paper" />
      <path :d="bricks" class="stroke-field" stroke-width="1.5" fill="none" />
    </g>
    <path
      d="M470 516l14-30-26-34 22-38-34-30 30-34-20-32 12-22"
      class="stroke-ink-soft"
      stroke-width="2"
      fill="none"
    />
    <path d="M150 292H610V516H150Z" class="stroke-ink" stroke-width="3" fill="none" />
    <path d="M150 494H458" class="stroke-ink-soft" stroke-width="1.5" />

    <!-- Roof: tiles up to the point they have reached, then rafters and battens -->
    <g :clip-path="`url(#${id}-roof)`">
      <path :d="`M100 ${ROOF.top}H660V${ROOF.bottom}H100Z`" class="fill-paper" />
      <path
        v-for="x in rafters"
        :key="x"
        :d="`M${x} ${ROOF.top}V${ROOF.bottom}`"
        class="stroke-ink-soft"
        stroke-width="5"
      />
      <path
        v-for="row in ROWS"
        :key="row"
        :d="`M100 ${ROOF.top + row * rowHeight}H660`"
        class="stroke-ink-soft"
        stroke-width="1.5"
        stroke-dasharray="9 6"
      />
      <path :d="laidOutline" class="fill-forest" />
      <g class="stroke-sage" stroke-width="1.6" fill="none">
        <template v-for="tile in tiles" :key="tile.row">
          <path :d="tile.joints" opacity="0.5" />
          <path :d="tile.scallops" />
        </template>
      </g>
    </g>
    <path
      :d="`M${ROOF.left[0]} ${ROOF.top}H${ROOF.right[0]}L${ROOF.right[1]} ${ROOF.bottom}H${ROOF.left[1]}Z`"
      class="stroke-ink"
      stroke-width="3"
      stroke-linejoin="round"
      fill="none"
    />
    <path d="M108 292H652v9H108z" class="stroke-ink fill-white" stroke-width="2.5" />

    <!-- Window that has arrived -->
    <path d="M186 336h92v88h-92z" class="fill-sage stroke-ink" stroke-width="3" />
    <path d="M232 336v88" class="stroke-ink" stroke-width="5" />
    <path d="M196 376l22-28M244 404l24-30" class="stroke-white" stroke-width="4" />
    <path d="M178 424h108v8H178z" class="stroke-ink fill-white" stroke-width="2.5" />

    <!-- Door that has arrived -->
    <path d="M340 356h72v160h-72z" class="fill-forest stroke-ink" stroke-width="3" />
    <path
      d="M352 370h48v52h-48zM352 436h48v66h-48z"
      class="stroke-sage"
      stroke-width="2"
      fill="none"
    />
    <circle cx="402" cy="430" r="3.5" class="fill-white" />
    <path d="M330 516h92v10h-92z" class="stroke-ink fill-white" stroke-width="2.5" />

    <!-- Window that is still needed: an opening, drawn as on a plan -->
    <path
      d="M496 336h92v88h-92z"
      class="stroke-ink fill-white"
      stroke-width="3"
      stroke-dasharray="10 7"
    />
    <path
      d="M496 336l92 88M588 336l-92 88"
      class="stroke-ink-soft"
      stroke-width="1.5"
      stroke-dasharray="6 5"
    />

    <!-- Ground -->
    <path d="M70 526H700" class="stroke-ink" stroke-width="3" />
    <path
      d="M82 540l14-14M122 540l14-14M162 540l14-14M202 540l14-14M242 540l14-14M282 540l14-14M322 540l14-14M362 540l14-14M402 540l14-14M442 540l14-14M482 540l14-14M522 540l14-14M562 540l14-14M602 540l14-14M642 540l14-14M682 540l14-14"
      class="stroke-ink-soft"
      stroke-width="1.5"
    />

    <!-- Dimension line -->
    <g class="stroke-ink-soft" stroke-width="1.5" fill="none">
      <path d="M150 548v22M610 548v22M140 562H620" />
      <path d="M143 569l14-14M603 569l14-14" stroke-width="2.5" />
    </g>

    <g v-for="callout in callouts" :key="callout.number">
      <path :d="callout.line" class="stroke-ink" stroke-width="2" />
      <circle
        :cx="callout.x"
        :cy="callout.y"
        r="20"
        class="stroke-ink fill-paper"
        stroke-width="2.5"
      />
      <text
        :x="callout.x"
        :y="callout.y + 8"
        text-anchor="middle"
        class="fill-ink font-display text-[1.4rem] font-extrabold"
      >
        {{ callout.number }}
      </text>
    </g>
  </svg>
</template>

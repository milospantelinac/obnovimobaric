import sharp from 'sharp';

/**
 * Original drawings for the demo data, in the style of an architect's elevation. They are drawings
 * on purpose: nobody can take them for photographs of somebody's damaged home.
 */

export interface HouseState {
  /** One-storey house or a house with an upper floor. */
  floors: 1 | 2;
  windows: 'broken' | 'boarded' | 'new';
  roof: 'damaged' | 'covered' | 'repaired';
  facade: 'cracked' | 'patched' | 'finished';
  door: 'missing' | 'new';
  debris: boolean;
  scaffold?: boolean;
  /** Makes jagged lines and broken tiles fall differently for each house. */
  seed: number;
}

/** Part of the drawing to show, as fractions of the whole. */
export interface Crop {
  x: number;
  y: number;
  width: number;
}

const INK = '#26322A';
const GREEN = '#38583E';
const SAGE = '#E7EDE3';
const PAPER = '#F6F4EE';
const CLAY = '#B9805A';
const CLAY_DARK = '#8E5E40';
const WOOD = '#C9A77C';
const PLASTER = '#FBFAF6';
const MUTED = '#A9B2A6';

const WIDTH = 1600;
const HEIGHT = 1200;
const GROUND = 980;

type Random = () => number;

/** Small deterministic generator (mulberry32): the same seed always draws the same house. */
function randomFrom(seed: number): Random {
  let state = seed * 2654435761;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

const n = (value: number) => value.toFixed(1);

function rect(x: number, y: number, w: number, h: number, attributes: string): string {
  return `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" ${attributes}/>`;
}

function line(x1: number, y1: number, x2: number, y2: number, attributes = ''): string {
  return `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" ${attributes}/>`;
}

function polygon(points: [number, number][], attributes: string): string {
  return `<polygon points="${points.map(([x, y]) => `${n(x)},${n(y)}`).join(' ')}" ${attributes}/>`;
}

/** An irregular closed shape around a point, for holes and fallen plaster. */
function jagged(
  random: Random,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  corners = 11,
): [number, number][] {
  return Array.from({ length: corners }, (_, index) => {
    const angle = (index / corners) * Math.PI * 2;
    const reach = 0.62 + random() * 0.38;
    return [cx + Math.cos(angle) * rx * reach, cy + Math.sin(angle) * ry * reach];
  });
}

function crack(random: Random, x: number, y: number, length: number, direction: 1 | -1): string {
  let path = `M${n(x)} ${n(y)}`;
  let [cx, cy] = [x, y];
  for (let step = 0; step < 6; step += 1) {
    cx += direction * (length / 6) * (0.3 + random() * 0.7);
    cy += (length / 6) * (0.5 + random() * 0.9);
    path += ` L${n(cx)} ${n(cy)}`;
  }
  return `<path d="${path}" fill="none" stroke="${INK}" stroke-width="3.5"/>`;
}

function drawWindow(
  random: Random,
  x: number,
  y: number,
  w: number,
  h: number,
  state: HouseState['windows'],
): string {
  const isNew = state === 'new';
  const parts = [
    rect(x - 12, y - 12, w + 24, h + 24, `fill="${PLASTER}" stroke="${INK}" stroke-width="4"`),
    rect(x, y, w, h, `fill="${isNew ? '#DCE7E6' : '#3B463E'}" stroke="${INK}" stroke-width="4"`),
  ];

  if (isNew) {
    parts.push(
      line(x + w * 0.1, y + h * 0.42, x + w * 0.3, y + h * 0.14, 'stroke="#fff" stroke-width="6"'),
      line(x + w * 0.6, y + h * 0.5, x + w * 0.84, y + h * 0.16, 'stroke="#fff" stroke-width="6"'),
      line(x + w / 2, y, x + w / 2, y + h, `stroke="${INK}" stroke-width="10"`),
      line(x + w / 2, y, x + w / 2, y + h, `stroke="${PLASTER}" stroke-width="4"`),
    );
  } else if (state === 'boarded') {
    for (let index = 0; index < 5; index += 1) {
      const top = y + (index * h) / 5 + 3;
      const tilt = (random() - 0.5) * 12;
      parts.push(
        polygon(
          [
            [x - 14, top + tilt],
            [x + w + 14, top - tilt],
            [x + w + 14, top - tilt + h / 5 - 10],
            [x - 14, top + tilt + h / 5 - 10],
          ],
          `fill="${WOOD}" stroke="${INK}" stroke-width="3"`,
        ),
        `<circle cx="${n(x)}" cy="${n(top + tilt + h / 10 - 4)}" r="3.5" fill="${INK}"/>`,
        `<circle cx="${n(x + w)}" cy="${n(top - tilt + h / 10 - 4)}" r="3.5" fill="${INK}"/>`,
      );
    }
  } else {
    // What is left of the glass, along the edges of the frame.
    const shard = `fill="#DCE7E6" stroke="${INK}" stroke-width="2.5"`;
    parts.push(
      polygon(
        [
          [x, y],
          [x + w * (0.3 + random() * 0.2), y],
          [x + w * 0.18, y + h * (0.25 + random() * 0.15)],
          [x, y + h * (0.5 + random() * 0.2)],
        ],
        shard,
      ),
      polygon(
        [
          [x + w, y + h],
          [x + w, y + h * (0.35 + random() * 0.2)],
          [x + w * 0.8, y + h * 0.72],
          [x + w * (0.42 + random() * 0.15), y + h],
        ],
        shard,
      ),
      polygon(
        [
          [x + w, y],
          [x + w * 0.72, y],
          [x + w * 0.9, y + h * 0.2],
        ],
        shard,
      ),
      line(x + w / 2, y, x + w / 2 + 14, y + h * 0.55, `stroke="${PLASTER}" stroke-width="8"`),
    );
  }
  parts.push(
    rect(x - 22, y + h + 12, w + 44, 14, `fill="${SAGE}" stroke="${INK}" stroke-width="3"`),
  );
  return parts.join('');
}

function drawRoof(
  random: Random,
  left: number,
  right: number,
  eaves: number,
  ridge: number,
  state: HouseState['roof'],
): string {
  const middle = (left + right) / 2;
  const outline: [number, number][] = [
    [left, eaves],
    [middle - 190, ridge],
    [middle + 190, ridge],
    [right, eaves],
  ];
  const rows = 9;
  const rowHeight = (eaves - ridge) / rows;
  const parts = [polygon(outline, `fill="${CLAY}" stroke="${INK}" stroke-width="5"`)];

  for (let row = 0; row < rows; row += 1) {
    const y = ridge + row * rowHeight;
    const spread = row / rows;
    const from = middle - 190 + (left - middle + 190) * spread;
    const to = middle + 190 + (right - middle - 190) * spread;
    parts.push(line(from, y, to, y, `stroke="${CLAY_DARK}" stroke-width="2.5"`));
    for (let x = from + (row % 2 ? 18 : 36); x < to - 8; x += 36) {
      parts.push(
        `<path d="M${n(x)} ${n(y)} v${n(rowHeight)}" stroke="${CLAY_DARK}" stroke-width="1.8"/>`,
      );
    }
  }

  if (state !== 'repaired') {
    const hole = jagged(random, middle - 150, (eaves + ridge) / 2 + 8, 190, 92, 15);
    parts.push(polygon(hole, `fill="#4A554C" stroke="${INK}" stroke-width="4"`));
    const id = `hole-${Math.round(random() * 1e9)}`;
    parts.push(
      `<clipPath id="${id}">${polygon(hole, '')}</clipPath><g clip-path="url(#${id})">`,
      ...[-4, -3, -2, -1, 0, 1, 2, 3, 4].map((index) =>
        line(
          middle - 150 + index * 46,
          ridge - 20,
          middle - 190 + index * 58,
          eaves + 20,
          `stroke="${WOOD}" stroke-width="13"`,
        ),
      ),
      line(
        left,
        (eaves + ridge) / 2 + 4,
        middle,
        (eaves + ridge) / 2 + 4,
        `stroke="${CLAY_DARK}" stroke-width="9"`,
      ),
      '</g>',
    );
    if (state === 'covered') {
      const cover: [number, number][] = [
        [middle - 372, eaves - 26],
        [middle - 322, ridge + 22],
        [middle + 52, ridge + 22],
        [middle + 74, eaves - 26],
      ];
      parts.push(
        polygon(cover, `fill="#7FA0A8" fill-opacity="0.93" stroke="${INK}" stroke-width="4"`),
        line(
          middle - 250,
          ridge + 22,
          middle - 284,
          eaves - 26,
          'stroke="#5E7F87" stroke-width="3"',
        ),
        line(
          middle - 110,
          ridge + 22,
          middle - 128,
          eaves - 26,
          'stroke="#5E7F87" stroke-width="3"',
        ),
        rect(middle - 384, eaves - 38, 474, 16, `fill="${WOOD}" stroke="${INK}" stroke-width="3"`),
      );
    } else {
      for (let index = 0; index < 7; index += 1) {
        const x = middle - 330 + random() * 380;
        const y = eaves - 24 - random() * 60;
        parts.push(
          `<rect x="${n(x)}" y="${n(y)}" width="32" height="22" fill="${CLAY}" stroke="${INK}" stroke-width="2.5" transform="rotate(${n((random() - 0.5) * 80)} ${n(x + 16)} ${n(y + 11)})"/>`,
        );
      }
    }
  }
  parts.push(
    line(left - 14, eaves, right + 14, eaves, `stroke="${INK}" stroke-width="9"`),
    line(middle - 196, ridge, middle + 196, ridge, `stroke="${INK}" stroke-width="11"`),
  );
  return parts.join('');
}

function drawFacade(
  random: Random,
  x: number,
  y: number,
  w: number,
  h: number,
  state: HouseState['facade'],
): string {
  const parts = [
    rect(
      x,
      y,
      w,
      h,
      `fill="${state === 'finished' ? '#EFE9DA' : PLASTER}" stroke="${INK}" stroke-width="5"`,
    ),
    rect(x, y + h - 46, w, 46, `fill="${MUTED}" stroke="${INK}" stroke-width="4"`),
  ];
  if (state === 'finished') return parts.join('');

  const patches = [
    [x + w * 0.1, y + h * 0.74, 78, 62],
    [x + w * 0.63, y + h * 0.16, 92, 46],
  ] as const;
  for (const [cx, cy, rx, ry] of patches) {
    const shape = jagged(random, cx, cy, rx, ry, 13);
    if (state === 'patched') {
      parts.push(polygon(shape, `fill="#DAD7CB" stroke="${MUTED}" stroke-width="3"`));
      continue;
    }
    const id = `patch-${Math.round(random() * 1e9)}`;
    parts.push(
      `<clipPath id="${id}">${polygon(shape, '')}</clipPath>`,
      polygon(shape, `fill="${CLAY}" stroke="${INK}" stroke-width="4"`),
      `<g clip-path="url(#${id})" stroke="${PLASTER}" stroke-width="4">`,
    );
    for (let row = -4; row <= 4; row += 1) {
      const top = cy + row * 24;
      parts.push(line(cx - rx, top, cx + rx, top));
      for (let column = -3; column <= 3; column += 1) {
        const left = cx + column * 48 + (row % 2 ? 24 : 0);
        parts.push(line(left, top, left, top + 24));
      }
    }
    parts.push('</g>');
  }
  if (state === 'cracked') {
    parts.push(
      crack(random, x + w * 0.46, y + h * 0.06, h * 0.5, 1),
      crack(random, x + w * 0.9, y + h * 0.2, h * 0.55, -1),
    );
  }
  return parts.join('');
}

function drawDoor(x: number, y: number, w: number, h: number, state: HouseState['door']): string {
  if (state === 'missing') {
    return [
      rect(x, y, w, h, `fill="#3B463E" stroke="${INK}" stroke-width="5"`),
      ...[0.16, 0.44, 0.72].map((position) =>
        rect(
          x - 12,
          y + h * position,
          w + 24,
          34,
          `fill="${WOOD}" stroke="${INK}" stroke-width="3"`,
        ),
      ),
    ].join('');
  }
  return [
    rect(x, y, w, h, `fill="${GREEN}" stroke="${INK}" stroke-width="5"`),
    rect(x + 20, y + 24, w - 40, h * 0.34, `fill="#DCE7E6" stroke="${INK}" stroke-width="3"`),
    rect(x + 20, y + h * 0.5, w - 40, h * 0.38, `fill="none" stroke="${SAGE}" stroke-width="3"`),
    `<circle cx="${n(x + w - 18)}" cy="${n(y + h * 0.54)}" r="7" fill="${SAGE}"/>`,
  ].join('');
}

function drawDebris(random: Random, from: number, to: number): string {
  const parts: string[] = [];
  for (let index = 0; index < 26; index += 1) {
    const x = from + random() * (to - from);
    const size = 14 + random() * 26;
    const rise = Math.max(0, 1 - Math.abs((x - (from + to) / 2) / ((to - from) / 2)));
    const y = GROUND - size * 0.6 - random() * rise * 46;
    const fill = [CLAY, MUTED, PLASTER, CLAY_DARK][Math.floor(random() * 4)] ?? MUTED;
    parts.push(
      `<rect x="${n(x)}" y="${n(y)}" width="${n(size * 1.4)}" height="${n(size * 0.8)}" fill="${fill}" stroke="${INK}" stroke-width="2.5" transform="rotate(${n(random() * 90 - 45)} ${n(x)} ${n(y)})"/>`,
    );
  }
  return parts.join('');
}

function drawScaffold(left: number, right: number, top: number): string {
  const parts: string[] = [];
  const style = `stroke="${INK}" stroke-width="7"`;
  for (let x = left; x <= right; x += (right - left) / 4)
    parts.push(line(x, top, x, GROUND, style));
  for (let y = top + 60; y < GROUND - 60; y += 170) {
    parts.push(
      rect(left - 20, y, right - left + 40, 16, `fill="${WOOD}" stroke="${INK}" stroke-width="3"`),
    );
    const brace = Math.min(y + 170, GROUND);
    parts.push(
      line(left, y + 16, left + (right - left) / 4, brace, `stroke="${INK}" stroke-width="3"`),
    );
  }
  return parts.join('');
}

function drawTree(x: number, size: number): string {
  return [
    `<circle cx="${n(x)}" cy="${n(GROUND - size * 1.5)}" r="${n(size * 0.62)}" fill="${SAGE}" stroke="${GREEN}" stroke-width="4"/>`,
    line(x, GROUND, x, GROUND - size * 1.75, `stroke="${GREEN}" stroke-width="7"`),
    line(
      x,
      GROUND - size * 1.2,
      x - size * 0.26,
      GROUND - size * 1.5,
      `stroke="${GREEN}" stroke-width="5"`,
    ),
    line(
      x,
      GROUND - size * 1.38,
      x + size * 0.24,
      GROUND - size * 1.68,
      `stroke="${GREEN}" stroke-width="5"`,
    ),
  ].join('');
}

/** Dimension lines without numbers: a drawing, not a survey of a real building. */
function drawDimensions(left: number, right: number, top: number): string {
  const style = `stroke="${MUTED}" stroke-width="3"`;
  const below = GROUND + 92;
  const side = right + 150;
  return [
    line(left, GROUND + 40, left, below + 22, style),
    line(right, GROUND + 40, right, below + 22, style),
    line(left, below, right, below, style),
    line(left - 14, below + 14, left + 14, below - 14, style),
    line(right - 14, below + 14, right + 14, below - 14, style),
    line(side, top, side, GROUND, style),
    line(side - 14, top + 14, side + 14, top - 14, style),
    line(side - 14, GROUND + 14, side + 14, GROUND - 14, style),
  ].join('');
}

export function houseSvg(house: HouseState): string {
  const random = randomFrom(house.seed);
  const left = 360;
  const right = 1240;
  const eaves = house.floors === 2 ? 430 : 590;
  const ridge = eaves - 240;
  const floorHeight = house.floors === 2 ? 275 : 390;
  const windowHeight = house.floors === 2 ? 140 : 170;

  const windows: string[] = [];
  for (let floor = 0; floor < house.floors; floor += 1) {
    const top = eaves + floor * floorHeight + (house.floors === 2 ? 62 : 84);
    const isGround = floor === house.floors - 1;
    for (const x of isGround ? [430, 1010] : [430, 735, 1010]) {
      windows.push(drawWindow(random, x, top, x === 735 ? 130 : 160, windowHeight, house.windows));
    }
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" width="${WIDTH}" height="${HEIGHT}">`,
    rect(0, 0, WIDTH, HEIGHT, `fill="${PAPER}"`),
    drawTree(170, 190),
    drawTree(1480, 130),
    rect(1010, ridge - 70, 74, 190, `fill="${PLASTER}" stroke="${INK}" stroke-width="5"`),
    rect(998, ridge - 86, 98, 20, `fill="${MUTED}" stroke="${INK}" stroke-width="4"`),
    drawFacade(random, left, eaves, right - left, GROUND - eaves, house.facade),
    drawRoof(random, left - 60, right + 60, eaves, ridge, house.roof),
    ...windows,
    drawDoor(726, GROUND - 270, 150, 270, house.door),
    house.scaffold ? drawScaffold(left - 30, left + 330, ridge + 120) : '',
    rect(0, GROUND, WIDTH, 26, `fill="${SAGE}"`),
    line(0, GROUND, WIDTH, GROUND, `stroke="${INK}" stroke-width="6"`),
    house.debris ? drawDebris(random, 900, 1330) : '',
    drawDimensions(left, right, eaves),
    '</svg>',
  ].join('');
}

const SCALE = 1.6;

/** PNG of the whole house or of a part of it, large enough for every size the site uses. */
export async function drawHouse(house: HouseState, crop?: Crop): Promise<Buffer> {
  const whole = sharp(Buffer.from(houseSvg(house)), { density: 72 * (crop ? 2 * SCALE : SCALE) });
  if (!crop) return whole.png().toBuffer();

  const rendered = await whole.png().toBuffer();
  const { width, height } = await sharp(rendered).metadata();
  const cropWidth = Math.round(width * crop.width);
  return sharp(rendered)
    .extract({
      left: Math.round(width * crop.x),
      top: Math.round(height * crop.y),
      width: cropWidth,
      height: Math.min(Math.round((cropWidth * 3) / 4), height - Math.round(height * crop.y)),
    })
    .png()
    .toBuffer();
}

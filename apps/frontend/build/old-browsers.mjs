/**
 * Rewrites what Tailwind 4 produces into CSS that the browsers of nuxt.config.ts understand. The
 * bundler takes care of most things, but not of these three.
 */
const LAYERS = ['theme', 'base', 'components', 'utilities'];

export default function oldBrowsers() {
  return {
    postcssPlugin: 'old-browsers',
    OnceExit(root, { list }) {
      unwrapLayers(root);
      root.walkAtRules('media', rewriteUpperLimit);
      root.walkDecls(LOGICAL, (declaration) => nameTheSides(declaration, list));
    },
  };
}
oldBrowsers.postcss = true;

/**
 * Tailwind puts everything into cascade layers. Browsers older than Chrome 99 and Safari 15.4 skip a
 * whole @layer block, which would leave the site without any styles on older phones.
 *
 * Without layers the later rule wins, so the wrappers can be removed only if the blocks are already
 * written in the order of the layers. If somebody changes that order, the build stops here.
 */
function unwrapLayers(root) {
  let last = 0;
  root.walkAtRules('layer', (rule) => {
    if (!rule.nodes) {
      rule.remove();
      return;
    }
    const position = LAYERS.indexOf(rule.params);
    // "properties" only sets starting values on `*`, which any class overrides.
    if (position !== -1) {
      if (position < last) {
        throw rule.error(`Layer "${rule.params}" comes after "${LAYERS[last]}".`);
      }
      last = position;
    }
    rule.replaceWith(rule.nodes);
  });
}

/**
 * "max-sm:hidden" asks for (width < 40rem), which the bundler would turn into "not (min-width:
 * 40rem)". Without "all and", only browsers since 2022 understand it.
 */
function rewriteUpperLimit(rule) {
  const [, limit] = /^\(width < ([^()]+)\)$/.exec(rule.params) ?? [];
  if (limit) rule.params = `not all and (min-width: ${limit})`;
}

const LOGICAL =
  /^(margin|padding|inset|border)-(inline|block)(?:-(start|end))?(?:-(width|style|color))?$/;
const SIDES = { inline: ['left', 'right'], block: ['top', 'bottom'] };

/**
 * "padding-inline" depends on the direction of writing. Safari learned it in the middle of 2021, and
 * older ones show buttons and windows without any space inside. Serbian is written from left to right
 * in both alphabets, so it can always be "padding-left" and "padding-right".
 */
function nameTheSides(declaration, list) {
  const [, property, axis, only, detail] = LOGICAL.exec(declaration.prop);
  const [first, second = first] = list.space(declaration.value);
  SIDES[axis].forEach((side, index) => {
    if (only && (only === 'start') !== (index === 0)) return;
    declaration.cloneBefore({
      prop: [property === 'inset' ? '' : property, side, detail].filter(Boolean).join('-'),
      value: only ? declaration.value : [first, second][index],
    });
  });
  declaration.remove();
}

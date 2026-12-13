const NOT_READY =
  'Ovo dugme još ne radi. Ako je internet spor, sačekajte još malo. Ako se ni tada ništa ne desi, ' +
  'pregledač je verovatno previše star: otvorite ovu stranicu na drugom telefonu ili računaru.';

/**
 * Runs before everything else on a page, and therefore also in browsers that can't run the rest.
 *
 * 1. Adds two functions that the libraries call and that older browsers don't have.
 *
 * 2. On a slow connection people press a button before the application has arrived, and nothing would
 *    happen. This keeps the last button they pressed, and plugins/early-input.client.ts presses it
 *    again as soon as the page is alive. Links, the menu and the filters don't need it, because they
 *    work without scripts.
 *
 * 3. If the application doesn't arrive at all, it says so. An elderly person with an old phone would
 *    otherwise wait in front of a button that never does anything.
 */
export const EARLY_SCRIPT = `(function (d) {
  if (!Object.hasOwn) {
    Object.hasOwn = function (object, key) {
      return Object.prototype.hasOwnProperty.call(object, key);
    };
  }
  if (!Array.prototype.at) {
    Object.defineProperty(Array.prototype, 'at', {
      configurable: true,
      writable: true,
      value: function (index) {
        return this[index < 0 ? this.length + index : index];
      }
    });
  }

  var timer;
  function isReady() {
    return d.documentElement.hasAttribute('data-ready');
  }
  function explain() {
    if (!isReady()) alert('${NOT_READY}');
  }
  function hold(event) {
    if (isReady()) return;
    var button = event.type === 'submit'
      ? event.target.method === 'post' && event.target.querySelector('[type=submit]')
      : event.target.closest('button[type=button]');
    if (!button) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    var previous = d.querySelector('[data-waiting]');
    if (previous) previous.removeAttribute('data-waiting');
    button.setAttribute('data-waiting', '');
    clearTimeout(timer);
    timer = setTimeout(explain, 20000);
  }
  d.addEventListener('click', hold, true);
  d.addEventListener('submit', hold, true);
})(document);`
  .replace(/\s+/g, ' ')
  .trim();

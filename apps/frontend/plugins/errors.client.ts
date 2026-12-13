/**
 * While a page wakes up in the browser, Nuxt keeps the error of a single component to itself: a part
 * of the page disappears and nothing says why. This leaves a trace in the console.
 */
export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.hook('app:error', (error) => {
    // Expected ones, such as "this page doesn't exist", are shown to the person instead.
    if (!isNuxtError(error)) console.error(error);
  });
});

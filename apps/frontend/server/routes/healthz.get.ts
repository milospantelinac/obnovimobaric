/** For Docker and the load balancer. Says only that this process can answer. */
export default defineEventHandler((event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store');
  return { status: 'ok' };
});

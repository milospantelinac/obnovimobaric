# syntax=docker/dockerfile:1

# The only container that can be reached from outside. It runs without root, so it listens on 8080
# and 8443, which Docker publishes as 80 and 443.

FROM nginxinc/nginx-unprivileged:1.30.6-alpine
USER root
# openssl makes the temporary certificate (entrypoint/30-certificate.sh). GNU sed passes on every line
# at once (entrypoint/10-logs.sh), which the one from Alpine can't do.
RUN apk add --no-cache openssl sed
COPY nginx.conf /etc/nginx/nginx.conf
COPY snippets/ /etc/nginx/snippets/
COPY templates/ /etc/nginx/templates/
COPY pages/ /srv/pages/
COPY --chmod=755 entrypoint/ /docker-entrypoint.d/
USER 101

# Everything that is written at runtime goes to /tmp, so the rest can be read-only.
ENV NGINX_ENVSUBST_OUTPUT_DIR=/tmp/conf.d \
  NGINX_ENVSUBST_TEMPLATE_DIR=/etc/nginx/templates/production
EXPOSE 8080 8443
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
  CMD ["wget", "-qO", "/dev/null", "http://127.0.0.1:8081/"]

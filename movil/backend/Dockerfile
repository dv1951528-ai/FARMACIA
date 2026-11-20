FROM node:24-alpine

WORKDIR /app

ENV NODE_ENV=production
ENV HOST=0.0.0.0

COPY backend/package.json ./
RUN npm install --omit=dev --ignore-scripts

COPY backend/src ./src

ARG SERVICE=inventory
ENV SERVICE=${SERVICE}
ENV PORT=4001
ENV DB_PATH=/data/db.json

RUN addgroup -S farmacare && adduser -S farmacare -G farmacare
RUN mkdir -p /data && chown -R farmacare:farmacare /app /data
USER farmacare

EXPOSE 4001 4002

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 4001) + '/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["sh", "-c", "npm run dev:${SERVICE}"]

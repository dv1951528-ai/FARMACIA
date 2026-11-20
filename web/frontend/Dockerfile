FROM node:24-alpine AS build

WORKDIR /app

ARG VITE_INVENTORY_API_URL=http://localhost:4001
ARG VITE_ADHERENCE_API_URL=http://localhost:4002
ENV VITE_INVENTORY_API_URL=${VITE_INVENTORY_API_URL}
ENV VITE_ADHERENCE_API_URL=${VITE_ADHERENCE_API_URL}

COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci

COPY frontend/index.html ./
COPY frontend/src ./src
RUN npm run build

FROM nginx:1.27-alpine

COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1/ >/dev/null || exit 1

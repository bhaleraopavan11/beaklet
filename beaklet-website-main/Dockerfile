# Builds the React app, then ships only what the server needs to run.
# Build:  docker build -t beaklet .        Run it with a database:  docker compose up --build

# ---- 1. build the React app ----
FROM node:22-alpine AS build
WORKDIR /app
# The tests' database download is not needed to build the site.
ENV MONGOMS_DISABLE_POSTINSTALL=1
COPY package.json package-lock.json ./
COPY client/package.json client/
COPY server/package.json server/
RUN npm ci
COPY . .
RUN npm run build

# ---- 2. what actually runs ----
FROM node:22-alpine
# tini passes "stop" signals on to Node, so restarts are quick and clean.
RUN apk add --no-cache tini
WORKDIR /app
ENV NODE_ENV=production PORT=4000 UPLOAD_DIR=/data/uploads
COPY package.json package-lock.json ./
COPY client/package.json client/
COPY server/package.json server/
RUN npm ci --omit=dev --workspace server && npm cache clean --force
COPY server/src server/src
COPY --from=build /app/client/dist client/dist
# Uploaded photos live here. Mount a disk on it, or they are lost at every new release.
RUN mkdir -p /data/uploads && chown -R node:node /data
USER node
VOLUME /data/uploads
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO /dev/null "http://127.0.0.1:${PORT}/api/health" || exit 1
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "server/src/index.js"]

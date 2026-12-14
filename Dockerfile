# Production image: TwiggyBot + Litestream (continuous SQLite replication to S3).
# Built for linux/arm64 in CI (see .github/workflows/deploy.yml), works on amd64 for local testing.

ARG NODE_VERSION=24

FROM node:${NODE_VERSION}-bookworm-slim AS build
WORKDIR /app
# git: GitHub-hosted npm dependency; python3/make/g++: fallback if a native module has no prebuilt binary
RUN apt-get update \
  && apt-get install -y --no-install-recommends git ca-certificates python3 make g++ \
  && rm -rf /var/lib/apt/lists/*
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:${NODE_VERSION}-bookworm-slim
ARG LITESTREAM_VERSION=0.5.18
ARG TARGETARCH
RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates curl \
  && case "${TARGETARCH}" in \
       arm64) LS_ARCH=arm64 ;; \
       amd64) LS_ARCH=x86_64 ;; \
       *) echo "Unsupported architecture: ${TARGETARCH}" >&2; exit 1 ;; \
     esac \
  && curl -fsSL "https://github.com/benbjohnson/litestream/releases/download/v${LITESTREAM_VERSION}/litestream-${LITESTREAM_VERSION}-linux-${LS_ARCH}.tar.gz" \
     | tar -xz -C /usr/local/bin litestream \
  && apt-get purge -y curl && apt-get autoremove -y \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY --from=build --chown=node:node /app /app
RUN mkdir -p /data /app/src/assets/NFD/images && chown -R node:node /data /app/src/assets/NFD/images

ENV NODE_ENV=production \
    DB_PATH=/data/twiggy.db \
    DATABASE_URL=file:/data/twiggy.db

USER node
ENTRYPOINT ["/app/docker/entrypoint.sh"]

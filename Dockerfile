# Stage 1: Build backend & frontend
FROM node:22-slim AS builder

WORKDIR /app

# Build tools in case native addon (better-sqlite3) needs compilation
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 make g++ \
    && rm -rf /var/lib/apt/lists/*

# Install root/server dependencies
COPY package.json package-lock.json ./
RUN npm ci

# Install client dependencies
COPY client/package.json client/package-lock.json ./client/
RUN npm --prefix client ci

# Copy source code and build both server and client
COPY tsconfig.server.json ./
COPY shared ./shared
COPY server ./server
COPY client ./client

RUN npm run build

# Stage 2: Lean production runtime
FROM node:22-slim AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=8080
ENV DATA_DIR=/data

# Copy production server deps, theme packs & built artifacts
COPY package.json package-lock.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/client/dist ./client/dist
COPY themes ./themes

# Prune devDependencies for smaller runtime image
RUN npm prune --omit=dev

# Prepare persistent data & custom drop-in theme directories owned by non-root user
RUN mkdir -p /data/uploads /data/themes && chown -R node:node /app /data

USER node

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:8080/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "dist/server/src/index.js"]

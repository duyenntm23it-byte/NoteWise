FROM node:24-bookworm-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY next.config.ts tsconfig.json next-env.d.ts postcss.config.js tailwind.config.js ./
COPY src/ ./src/
COPY public/demo/phuong-phap-on-tap.pdf ./public/demo/

ARG NEXT_PUBLIC_API_URL
ENV NOTEWISE_STANDALONE=1
RUN node -e 'const url = process.env.NEXT_PUBLIC_API_URL; if (!URL.canParse(url) || new URL(url).protocol !== "https:" || new URL(url).origin !== url) { console.error("NEXT_PUBLIC_API_URL must be the HTTPS API origin (no trailing slash)."); process.exit(1); }' \
    && npm run build

FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
RUN install -d -o node -g node .next .next/cache
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public

USER node
EXPOSE 3000
CMD ["node", "server.js"]

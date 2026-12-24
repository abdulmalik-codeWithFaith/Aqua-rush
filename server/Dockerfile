FROM node:22-slim
WORKDIR /app

# The two files shared with the website (the server copies them in)
COPY lib/raceSim.ts lib/vehicles.ts ./lib/

WORKDIR /app/server
COPY server/package.json server/package-lock.json* ./
RUN npm install
COPY server/ ./

# Compile once at build time. The check afterwards makes the build fail if nothing was produced.
RUN node scripts/sync.mjs && npx tsc --outDir dist ; test -f dist/index.js

ENV NODE_ENV=production
ENV NODE_OPTIONS=--max-old-space-size=300
CMD ["node", "dist/index.js"]
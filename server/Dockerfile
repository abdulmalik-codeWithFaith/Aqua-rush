FROM node:22-slim
WORKDIR /app

# The two files shared with the website (the server copies them in at startup)
COPY lib/raceSim.ts lib/vehicles.ts ./lib/

WORKDIR /app/server
COPY server/package.json server/package-lock.json* ./
RUN npm install
COPY server/ ./

CMD ["npm", "start"]
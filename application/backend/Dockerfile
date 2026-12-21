FROM node:20-alpine

ENV NODE_ENV=production
WORKDIR /app

# Copied before the source so a code-only change reuses the installed layer.
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY . .

# The official image ships an unprivileged user; nothing here needs root.
USER node

EXPOSE 3000

CMD ["node", "server.js"]

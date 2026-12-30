FROM node:20-alpine

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

COPY server.js ./

ENV PORT=3001
EXPOSE 3001
USER node

CMD ["npm", "start"]

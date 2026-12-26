
FROM node:20-alpine

WORKDIR /app

COPY server/package*.json ./
RUN npm ci --omit=dev

COPY server/src ./src
COPY database/migrations ./migrations

ENV NODE_ENV=production
ENV MIGRATIONS_DIR=/app/migrations

EXPOSE 4000

CMD ["npm", "start"]

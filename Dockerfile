FROM node:20-alpine

WORKDIR /app

COPY . .

RUN mkdir -p /app/server/data

ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000

CMD ["node", "server/server.js"]

FROM node:20-alpine AS build
WORKDIR /client
COPY client/package.json ./
RUN npm install
COPY client ./
RUN npm run build

FROM node:20-alpine
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev
COPY server ./server
COPY --from=build /client/dist ./public
ENV PORT=3000
EXPOSE 3000
CMD ["node", "server/index.js"]

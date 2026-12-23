FROM node:20-alpine AS build

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM node:20-alpine

WORKDIR /app

COPY --from=build /app/dist ./dist
COPY --from=build /app/package.json ./package.json

# vite preview reuses the dev server config, including the /api proxy
# to the backend service (see vite.config.ts).
EXPOSE 5173

CMD ["npx", "vite", "preview", "--port", "5173", "--host", "0.0.0.0"]

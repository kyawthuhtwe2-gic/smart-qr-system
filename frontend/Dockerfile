FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG VITE_API_URL=http://localhost:8000/api/v1
ARG VITE_TABLES_PAGE_SIZE=6
ARG VITE_CATEGORIES_PAGE_SIZE=6
ARG VITE_ITEMS_PAGE_SIZE=6
ARG VITE_DASHBOARD_PAGE_SIZE=3
ENV VITE_API_URL=$VITE_API_URL \
    VITE_TABLES_PAGE_SIZE=$VITE_TABLES_PAGE_SIZE \
    VITE_CATEGORIES_PAGE_SIZE=$VITE_CATEGORIES_PAGE_SIZE \
    VITE_ITEMS_PAGE_SIZE=$VITE_ITEMS_PAGE_SIZE \
    VITE_DASHBOARD_PAGE_SIZE=$VITE_DASHBOARD_PAGE_SIZE
RUN npm run build

FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY proxy_api.inc /etc/nginx/conf.d/proxy_api.inc
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80

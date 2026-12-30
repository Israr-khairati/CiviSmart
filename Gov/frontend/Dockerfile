FROM node:22-alpine AS build

WORKDIR /app
COPY package*.json ./
RUN npm ci

ARG REACT_APP_API_URL=
ARG REACT_APP_SITE_URL=
ARG REACT_APP_OPERATOR_NAME=
ARG REACT_APP_GRIEVANCE_OFFICER=
ARG REACT_APP_GRIEVANCE_EMAIL=
ARG REACT_APP_TURNSTILE_SITE_KEY=

COPY . .
RUN npm run build

FROM nginx:1.31-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY security-headers.conf /etc/nginx/security-headers.conf
COPY --from=build /app/build /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD wget -qO /dev/null http://127.0.0.1/ || exit 1
CMD ["nginx", "-g", "daemon off;"]

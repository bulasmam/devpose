FROM nginx:1.31.3-alpine
COPY deploy/nginx-app.conf /etc/nginx/conf.d/default.conf
COPY dist /usr/share/nginx/html
EXPOSE 8080

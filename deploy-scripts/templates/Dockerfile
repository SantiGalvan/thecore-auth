FROM nginx:1.27.4-alpine

# Copia l'applicazione Rails escludendo i file elencati in .dockerignore
ADD dist /usr/share/nginx/html
ADD package.json /usr/share/nginx/html

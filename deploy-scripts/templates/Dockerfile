FROM nginx:1.30-alpine

# Copia la build dell'app (dist/, dal job "bundle") e il package.json nella root servita da nginx
ADD dist /usr/share/nginx/html
ADD package.json /usr/share/nginx/html

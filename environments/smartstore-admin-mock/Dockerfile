FROM nginx:alpine
RUN sed -i 's/80/7860/g' /etc/nginx/conf.d/default.conf
COPY . /usr/share/nginx/html/
EXPOSE 7860
CMD ["nginx", "-g", "daemon off;"]
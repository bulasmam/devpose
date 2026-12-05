FROM node:22-alpine
RUN npm install -g @posewalker/phish-xray@0.2.0 && npm cache clean --force
USER node
EXPOSE 8787
CMD ["phish-xray", "serve", "--host", "0.0.0.0", "--port", "8787"]

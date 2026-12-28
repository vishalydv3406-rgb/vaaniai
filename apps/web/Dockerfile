FROM node:24-alpine
WORKDIR /app
COPY .npmrc package*.json ./
RUN npm ci
COPY app app
COPY public public
COPY *.mjs tsconfig.json ./
ARG NEXT_PUBLIC_API=http://localhost:8000
RUN npm run build
USER node
CMD ["npm","start"]

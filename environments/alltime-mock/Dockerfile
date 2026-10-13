# Stage 1: Build React frontend
FROM node:20-alpine AS frontend-build
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build
# dist/ contains the built React SPA

# Stage 2: Runtime (Express serves both API and static frontend)
FROM node:20-alpine
WORKDIR /app

# Install server dependencies
COPY server/package*.json ./
RUN npm install

# Copy server source
COPY server/ .

# Copy React build output to be served as static files
COPY --from=frontend-build /app/dist ./static

# Copy static JSON data files for DB seeding on first startup
RUN mkdir -p ./data ./uploads

EXPOSE 5173

CMD ["node", "index.js"]

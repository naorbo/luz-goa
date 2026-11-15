# ============================================================================
# LUZ Goa — Community WhatsApp Daemon Dockerfile
# Lightweight 24/7 Cloud Runner for Render / Fly / Railway / VPS
# ============================================================================

FROM node:22-slim

WORKDIR /app

# Install system dependencies (ca-certificates, tar)
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    tar \
    && rm -rf /var/lib/apt/lists/*

# Copy package descriptors first for caching
COPY package*.json ./

# Install dependencies (including Baileys)
RUN npm install --no-audit --no-fund @whiskeysockets/baileys@7.0.0-rc14 qrcode

# Copy application files
COPY scripts ./scripts
COPY data ./data

# Expose HTTP health and summary API port
EXPOSE 8080

ENV PORT=8080
ENV NODE_ENV=production

# Start daemon
CMD ["node", "scripts/luz-community-daemon.cjs"]

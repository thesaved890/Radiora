# Radiora — Production Docker Image for Pi Desktop SoloHost (Dedicated Port 18302)
# Zero external npm runtime dependencies — lean, fast, non-root Node 22 Alpine container.

FROM node:22-alpine

WORKDIR /app

# Copy application source (secrets and .env are strictly excluded via .dockerignore)
COPY package.json vercel.json index.html style.css app.js translations.js search-directory.js sw.js manifest.json privacy.html terms.html server.js ./
COPY favicon.png apple-touch-icon.png icon-192.png icon-512.png icon-maskable.png radiora-logo-1024.png ./
COPY assets ./assets
COPY api ./api
COPY scripts ./scripts
COPY supabase ./supabase

# Verify all compliance checks & build clean static public/ output
RUN npm run build && rm -rf scripts supabase

# Run as non-root user for container security
RUN chown -R node:node /app
USER node

ENV NODE_ENV=production
ENV PORT=18302
ENV HOST=0.0.0.0

EXPOSE 3000 18302

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 18302) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "server.js"]

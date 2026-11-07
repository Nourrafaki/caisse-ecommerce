# Site Next.js — image de production Leader Caisse.
#
# Le build (next build) a lieu au DÉMARRAGE du conteneur et non pendant docker build :
# il pré-rend les pages à partir de l'API, qui n'est joignable que sur le réseau Docker
# de docker compose. Démarrage : environ 1 à 2 minutes.
FROM node:24-alpine

ENV NEXT_TELEMETRY_DISABLED=1 \
    NODE_ENV=production

WORKDIR /app
RUN chown node:node /app
USER node

COPY --chown=node:node package.json package-lock.json ./
# Dépendances de développement incluses : nécessaires à next build (Tailwind, TypeScript).
RUN npm ci --include=dev && npm cache clean --force

COPY --chown=node:node . .

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=300s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:3000/ || exit 1

CMD ["sh", "-c", "node node_modules/next/dist/bin/next build && exec node node_modules/next/dist/bin/next start -p 3000"]

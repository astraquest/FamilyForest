# Family Forest Investor Prototype

Greenfield monorepo with:

- `app/`: Expo Router mobile prototype
- `server/`: Fastify + Socket.io API
- `packages/contracts/`: shared Zod schemas and types

## Local setup

1. `docker compose up -d`
2. `npm install`
3. `npm run db:migrate`
4. `npm run db:seed`
5. `npm run dev:server`
6. `npm run dev:app`

Postgres is mapped to `55441` and Redis to `6380` locally to avoid collisions with existing host services.

## Demo credentials

- Email: `demo@familyforest.app`
- Password: `Demo123456`

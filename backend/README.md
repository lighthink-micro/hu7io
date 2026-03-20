# EsportCards Backend API

Production-ready Node.js + TypeScript + PostgreSQL backend for the EsportCards fantasy esports platform.

## Tech Stack

- **Runtime**: Node.js 20+
- **Language**: TypeScript 5
- **Framework**: Express.js
- **Database**: PostgreSQL 15+
- **ORM**: Prisma 5
- **Auth**: JWT (jsonwebtoken) + bcrypt
- **Validation**: Zod
- **Testing**: Vitest
- **Logging**: Winston
- **Queueing**: BullMQ (optional, Redis)

---

## Quick Start

### 1. Prerequisites

- Node.js 20+
- PostgreSQL 15+
- (Optional) Redis 7+ for BullMQ

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment

```bash
cp .env.example .env
```

Edit `.env` with your values:

```env
DATABASE_URL=postgresql://postgres:password@localhost:5432/esportcards_db
JWT_SECRET=your_super_secret_jwt_key_min_32_chars
JWT_EXPIRES_IN=7d
BCRYPT_SALT_ROUNDS=12
PORT=3000
APP_URL=http://localhost:3000
```

### 4. Database setup

```bash
# Create the database
createdb esportcards_db

# Copy schema to prisma root (required by Prisma CLI)
cp src/prisma/schema.prisma prisma/schema.prisma

# Run migrations
npx prisma migrate dev --name init

# Generate Prisma client
npx prisma generate

# Seed database
npm run prisma:seed
```

### 5. Run development server

```bash
npm run dev
```

Server starts at `http://localhost:3000`
Swagger docs at `http://localhost:3000/docs`

### 6. Run tests

```bash
npm test              # run all tests
npm run test:watch    # watch mode
npm run test:coverage # with coverage report
```

---

## Project Structure

```
src/
├── app.ts                        # Express app factory
├── server.ts                     # Entry point
├── config/
│   ├── database.ts               # Prisma client singleton
│   ├── env.ts                    # Zod-validated environment
│   └── logger.ts                 # Winston logger
├── common/
│   ├── errors/AppError.ts        # HTTP error classes
│   ├── middleware/
│   │   ├── auth.ts               # JWT middleware + RBAC
│   │   └── errorHandler.ts       # Centralized error handler
│   ├── types/index.ts            # Shared TypeScript types
│   └── utils/
│       ├── helpers.ts            # asyncHandler, validate, paginate
│       └── response.ts           # ok(), created(), noContent()
├── modules/
│   ├── auth/                     # register, login, forgot/reset password
│   ├── users/                    # profile, stats
│   ├── cards/                    # card CRUD + admin
│   ├── packs/                    # pack opening, buying
│   ├── inventory/                # user inventory
│   ├── referrals/                # referral codes + milestones
│   ├── wheel/                    # lucky wheel with cooldown
│   ├── quests/                   # daily quests + rewards
│   ├── xp/                       # XP/level progression
│   ├── fantasy/                  # fantasy team builder
│   ├── matches/                  # match simulation engine
│   ├── pvp/                      # PvP system
│   ├── marketplace/              # card marketplace
│   ├── achievements/             # achievement unlock system
│   ├── battlepass/               # battle pass seasons
│   ├── leaderboards/             # live leaderboards
│   └── admin/                    # admin dashboard + CRUD
├── prisma/
│   ├── schema.prisma             # Database schema
│   └── seed.ts                   # Seed script
tests/
├── setup.ts                      # Test environment
├── auth.test.ts
├── match-simulator.test.ts
├── wheel.test.ts
├── xp.test.ts
├── packs.test.ts
├── quests.test.ts
├── referrals.test.ts
└── marketplace.test.ts
```

---

## API Overview

All routes are prefixed with `/api/v1`.

### Authentication
| Method | Route                        | Description           |
|--------|------------------------------|-----------------------|
| POST   | /auth/register               | Register new user     |
| POST   | /auth/login                  | Login                 |
| POST   | /auth/forgot-password        | Request password reset|
| POST   | /auth/reset-password         | Reset password        |
| GET    | /auth/me                     | Get current user      |

### Cards
| Method | Route           | Auth   | Description         |
|--------|-----------------|--------|---------------------|
| GET    | /cards          | —      | List all cards      |
| GET    | /cards/:id      | —      | Get card by ID      |
| POST   | /cards          | Admin  | Create card         |
| PATCH  | /cards/:id      | Admin  | Update card         |
| DELETE | /cards/:id      | Admin  | Soft-delete card    |

### Packs
| Method | Route            | Auth  | Description       |
|--------|------------------|-------|-------------------|
| GET    | /packs           | —     | List packs        |
| POST   | /packs/:id/buy   | User  | Purchase pack     |
| POST   | /packs/:id/open  | User  | Open pack         |
| POST   | /packs           | Admin | Create pack       |

### Fantasy Teams
| Method | Route                         | Auth | Description         |
|--------|-------------------------------|------|---------------------|
| GET    | /fantasy/teams                | User | List user teams     |
| POST   | /fantasy/teams                | User | Create team         |
| GET    | /fantasy/teams/:id            | User | Get team            |
| PATCH  | /fantasy/teams/:id            | User | Update team         |
| POST   | /fantasy/teams/:id/save-slots | User | Save team slots     |

### Matches / PvP
| Method | Route              | Auth | Description              |
|--------|--------------------|------|--------------------------|
| POST   | /matches/simulate  | User | Simulate AI match        |
| GET    | /matches/history   | User | Match history            |
| GET    | /matches/:id       | User | Match detail + report    |
| POST   | /pvp/challenge     | User | Challenge opponent       |
| GET    | /pvp/history       | User | PvP match history        |

### Economy
| Method | Route                          | Auth | Description            |
|--------|--------------------------------|------|------------------------|
| GET    | /marketplace/listings          | —    | Browse marketplace     |
| POST   | /marketplace/listings          | User | Create listing         |
| POST   | /marketplace/listings/:id/buy  | User | Buy a card             |
| PATCH  | /marketplace/listings/:id/cancel| User| Cancel listing         |
| GET    | /wheel/status                  | User | Wheel status + cooldown|
| POST   | /wheel/spin                    | User | Spin wheel             |

### Progression
| Method | Route                  | Auth | Description              |
|--------|------------------------|------|--------------------------|
| GET    | /progression           | User | XP, level, battle pass   |
| GET    | /quests/daily          | User | Today's quests           |
| POST   | /quests/:id/claim      | User | Claim quest reward       |
| GET    | /battlepass/current    | User | Season + rewards         |
| POST   | /battlepass/claim/:id  | User | Claim BP reward          |
| POST   | /battlepass/upgrade    | User | Upgrade to Premium       |
| GET    | /achievements          | —    | All achievements         |
| GET    | /achievements/me       | User | Unlocked achievements    |
| GET    | /referrals/me          | User | Referral info            |
| POST   | /referrals/apply-code  | User | Apply referral code      |

### Leaderboards
| Method | Route                    | Description                     |
|--------|--------------------------|---------------------------------|
| GET    | /leaderboards/:type      | Get leaderboard by type         |

Types: `FANTASY_POINTS`, `PVP_WINS`, `COLLECTION_SIZE`, `REFERRALS`, `LEVEL`

### Admin (requires ADMIN role)
| Method | Route                         | Description                   |
|--------|-------------------------------|-------------------------------|
| GET    | /admin/dashboard              | KPIs and stats                |
| GET    | /admin/users                  | List + search users           |
| POST   | /admin/users/:id/grant-diamonds| Grant diamonds to user       |
| GET/POST/PATCH | /admin/quests        | Quest CRUD                    |
| GET/POST/PATCH | /admin/achievements  | Achievement CRUD              |
| GET/POST | /admin/battlepass/seasons  | Battle pass season CRUD       |
| POST/DELETE | /admin/battlepass/rewards | BP reward CRUD              |
| GET/POST/DELETE | /admin/packs/:id/pool| Pack card pool management    |
| GET/PUT/DELETE | /admin/settings/:key  | Site settings                |

---

## Example API Requests

### Register
```bash
curl -X POST http://localhost:3000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"player@test.com","username":"ProPlayer","password":"secure1234"}'
```

Response:
```json
{
  "success": true,
  "message": "Account created successfully",
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIs...",
    "expiresIn": "7d",
    "user": { "id": "...", "username": "ProPlayer", "level": 1, "diamondsBalance": 1250 }
  }
}
```

### Open a pack
```bash
curl -X POST http://localhost:3000/api/v1/packs/{packId}/open \
  -H "Authorization: Bearer {token}"
```

Response:
```json
{
  "success": true,
  "message": "Pack opened!",
  "data": {
    "packName": "Pack Pro",
    "cards": [
      { "playerName": "ZephyrX", "rarity": "LEGENDARY", "serialNumber": "#A3F2K8" },
      ...
    ]
  }
}
```

### Simulate a match
```bash
curl -X POST http://localhost:3000/api/v1/matches/simulate \
  -H "Authorization: Bearer {token}" \
  -H "Content-Type: application/json" \
  -d '{"fantasyTeamId":"team-uuid"}'
```

### Spin the wheel
```bash
curl -X POST http://localhost:3000/api/v1/wheel/spin \
  -H "Authorization: Bearer {token}" \
  -H "Content-Type: application/json" \
  -d '{"spinType":"free"}'
```

---

## Environment Variables

| Variable                    | Required | Default  | Description                    |
|-----------------------------|----------|----------|--------------------------------|
| DATABASE_URL                | ✅       | —        | PostgreSQL connection string   |
| JWT_SECRET                  | ✅       | —        | JWT signing secret (32+ chars) |
| JWT_EXPIRES_IN              | —        | `7d`     | Token expiry                   |
| BCRYPT_SALT_ROUNDS          | —        | `12`     | Password hashing rounds        |
| PORT                        | —        | `3000`   | HTTP server port               |
| APP_URL                     | —        | `http://localhost:3000` | App base URL    |
| REDIS_HOST                  | —        | `localhost` | Redis host (for BullMQ)     |
| REDIS_PORT                  | —        | `6379`   | Redis port                     |
| WHEEL_SPIN_COST_DIAMONDS    | —        | `100`    | Cost of paid spin              |
| WHEEL_FREE_COOLDOWN_HOURS   | —        | `6`      | Hours between free spins       |
| RATE_LIMIT_WINDOW_MS        | —        | `900000` | Rate limit window (ms)         |
| RATE_LIMIT_MAX              | —        | `100`    | Max requests per window        |

---

## Default Accounts (after seed)

| Role  | Email                    | Password     |
|-------|--------------------------|--------------|
| Admin | admin@esportcards.gg     | Admin@1234!  |
| User  | demo@esportcards.gg      | demo123      |

---

## Security Notes

- All economy operations (purchases, pack openings, wheel spins) use database transactions
- Referral self-use prevention is enforced server-side
- Wheel cooldown is validated server-side against database timestamps
- Marketplace fee (5%) is enforced server-side
- Admin routes require `ADMIN` role JWT claim
- Rate limiting on all endpoints (stricter on auth routes)
- Helmet.js for HTTP security headers


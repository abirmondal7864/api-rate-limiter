# API Rate Limiter

A Node.js / Express REST API implementing two-tier rate limiting:
1. **IP-based rate limiting** (`src/middleware/ipRateLimiter.js`) applied globally to protect all endpoints (including auth) from abuse.
2. **User-based rate limiting** (`src/middleware/userRateLimiter.js`) applied after JWT authentication (`src/middleware/authMiddleware.js`) with tier-based quotas (`free` vs `pro`).

## Project Structure

```
api-rate-limiter/
├── src/
│   ├── config/db.js
│   ├── models/User.js
│   ├── controllers/authController.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   └── apiRoutes.js
│   ├── middleware/
│   │   ├── ipRateLimiter.js
│   │   ├── authMiddleware.js
│   │   └── userRateLimiter.js
│   ├── utils/token.js
│   └── app.js
├── postman/
│   └── API-Rate-Limiter.postman_collection.json
├── .env
├── .gitignore
├── package.json
├── server.js
└── README.md
```

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure `.env` (update `MONGO_URI` and `JWT_SECRET` as needed).
3. Start the server:
   ```bash
   npm run dev
   ```

## Endpoints

- `GET /health` — Health check (IP rate-limited)
- `POST /api/auth/register` — Register a user (`name`, `email`, `password`, optional `tier`: `free` | `pro`)
- `POST /api/auth/login` — Authenticate and receive a JWT
- `GET /api/auth/me` — Get current authenticated user profile
- `GET /api/v1/data` — Protected endpoint with per-user rate limiting
- `POST /api/v1/action` — Protected endpoint with per-user rate limiting

## Rate Limit Headers

Responses include standard `RateLimit` and `RateLimit-Policy` headers (`draft-7`). When a limit is exceeded, the API returns HTTP `429 Too Many Requests` with a JSON error payload.

## Postman Collection

Import `postman/API-Rate-Limiter.postman_collection.json` into Postman. The `Register` and `Login` requests automatically save the returned JWT into the `authToken` collection variable.

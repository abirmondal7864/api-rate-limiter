# API Rate Limiter

A small backend project built with Node.js and Express to explore how rate limiting works in an API.

The app limits requests in three ways:
- By IP address, across the whole API.
- By logged-in user, based on their role.
- By failed login attempts, to slow down repeated password guesses.

MongoDB stores user accounts. JavaScript `Map` objects keep the rate-limit counters in memory.

## What I built

- IP-based rate limiting using a fixed one-minute window.
- Separate request limits for Normal, Premium and Admin users.
- JWT-based authentication for protected routes.
- Password hashing with bcrypt.
- A temporary lockout after repeated failed login attempts.
- HTTP `429 Too Many Requests` responses when a limit is reached.

## Request flow

All requests pass through the IP limiter. Requests to protected API routes also need a valid JWT before reaching the user limiter.

```text
Request
   |
Express
   |
IP rate limiter
   |
   +---- /health
   |
   +---- /api/auth
   |        |
   |     Login protection
   |
   +---- /api/v1
            |
        JWT authentication
            |
        User rate limiter
            |
     Normal / Premium / Admin
```

## Current limits

The counters use the **Fixed Window** algorithm. Each window lasts one minute.

| Type | Limit |
|---|---:|
| IP address | 20 requests/minute |
| Normal user | 5 requests/minute |
| Premium user | 10 requests/minute |
| Admin | No user-level limit |
| Login attempts | 6 failed attempts, followed by a 1-minute lockout |

Admin accounts skip the user-level limit, but requests from their IP are still counted by the global IP limiter.

**Note:** The Premium limit is currently set to 10 for the demo. The original requirement is 20 requests per minute, so change `Premium: 10` to `Premium: 20` in `src/middleware/userRateLimiter.js` if you are submitting against that requirement.

### How the fixed window works

The first request starts the window and sets the counter to one. Each allowed request increases the counter. Once the limit is reached, further requests receive a 429 response. After one minute, the counter starts again.

## Project structure

```text
api-rate-limiter/
├── src/
│   ├── config/
│   │   └── db.js
│   ├── controllers/
│   │   └── authController.js
│   ├── middleware/
│   │   ├── authMiddleware.js
│   │   ├── ipRateLimiter.js
│   │   ├── loginRateLimiter.js
│   │   └── userRateLimiter.js
│   ├── models/
│   │   └── User.js
│   ├── routes/
│   │   ├── apiRoutes.js
│   │   └── authRoutes.js
│   ├── utils/
│   │   └── token.js
│   └── app.js
├── postman/
│   └── API-Rate-Limiter.postman_collection.json
├── .env.example
├── .gitignore
├── package.json
├── server.js
└── README.md
```

## Run locally

You will need Node.js, npm and a MongoDB connection string.

1. Clone the repository and install the packages:

```bash
git clone https://github.com/abirmondal7864/api-rate-limiter.git
cd api-rate-limiter
npm install
```

2. Create a `.env` file in the project root. Use `.env.example` as a reference:

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_long_random_secret
JWT_EXPIRES_IN=7d
```

3. Start the server:

```bash
npm run dev
```

The server runs at `http://localhost:5000`. Open `GET /health` to check that it is running.

Do not commit your actual `.env` file or share your database credentials and JWT secret.

## API routes

| Method | Route | What it does |
|---|---|---|
| GET | `/health` | Health check |
| POST | `/api/auth/register` | Creates a Normal user |
| POST | `/api/auth/login` | Logs in and returns a JWT |
| GET | `/api/auth/me` | Returns the logged-in user's details |
| GET | `/api/v1/data` | Protected example endpoint |
| POST | `/api/v1/action` | Protected example action |

The `/api/v1` routes require an `Authorization: Bearer <token>` header. Public registration always creates a Normal account; users cannot assign themselves Premium or Admin roles.

## Try it with Postman

Import `postman/API-Rate-Limiter.postman_collection.json` into Postman. The collection has login requests for the four demo accounts, a health check for the IP limit, and protected requests for each role.

To check the behaviour, repeat a request until it returns 429. Use separate accounts to see that user counters are independent. The Admin account should pass the user-level check, while still being subject to the IP limit.

## A few limitations

The counters are held in memory, so they are cleared when the server restarts. If the app runs in multiple Node.js processes or on multiple servers, each instance has its own counters. A shared store such as Redis would be needed for that setup.

The fixed-window approach can also allow a burst of requests around the boundary between two windows. This is a deliberate trade-off for keeping the implementation simple.

In `src/app.js`, Express trusts one proxy hop so that `req.ip` can work behind a reverse proxy. That setting should match the actual deployment setup.

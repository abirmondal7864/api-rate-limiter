# API Rate Limiter

A small backend project built with Node.js and Express to explore how rate limiting works in an API.

The application applies three independent controls:
- **IP-based rate limiting** across the entire API.
- **Login attempt protection** for repeated failed login attempts.
- **User-based rate limiting** for authenticated API requests, with limits based on user roles.

MongoDB stores user accounts. JavaScript `Map` objects keep the rate-limit counters in memory.

## What I built

- Global IP-based rate limiting using a fixed one-minute window.
- Separate request limits for Normal, Premium and Admin users.
- JWT-based authentication for protected routes.
- Password hashing with bcrypt.
- Login protection keyed by the combination of client IP and normalized email.
- A temporary lockout after repeated failed login attempts.
- HTTP `429 Too Many Requests` responses when a rate limit or login lockout is reached.

## Architecture and request flow

The global IP limiter runs before route matching, so it applies to **every incoming request**, including health checks, registration, login and protected API endpoints. The login limiter is an additional check on the login route. Protected API routes verify the JWT first, then apply the user-level limiter.

```mermaid
flowchart TD
    A[Client / Postman] --> B[Express application]
    B --> C[JSON body parser]
    C --> D[Global IP rate limiter<br/>Key: client IP<br/>20 requests / minute]

    D -->|Limit exceeded| E[HTTP 429]
    D -->|Allowed| F{Route}

    F -->|GET /health| G[Health check response]
    F -->|POST /api/auth/register| H[Registration controller]
    H --> I[Validate input and create user]
    I --> J[(MongoDB)]

    F -->|POST /api/auth/login| K[Login rate limiter<br/>Key: IP + normalized email]
    K -->|Currently locked| L[HTTP 429]
    K -->|Not locked| M[Login controller]
    M --> N{Credentials valid?}
    N -->|No| O[Record failed attempt]
    O --> P{6 failed attempts reached?}
    P -->|Yes| Q[Lock this IP + email for 1 minute]
    P -->|No| R[HTTP 401]
    N -->|Yes| S[Clear failed attempts]
    S --> T[Generate JWT and return token]

    F -->|GET /api/auth/me| U[JWT authentication]
    F -->|/api/v1/*| V[JWT authentication]
    U -->|Valid token| W[Return current user]
    V -->|Invalid or missing token| X[HTTP 401]
    V -->|Valid token; attach req.user| Y[User rate limiter<br/>Key: authenticated user ID]
    Y -->|Limit exceeded| Z[HTTP 429]
    Y -->|Allowed| AA[Protected API controller]
    AA --> AB[API response]
```

### Middleware responsibilities

| Layer | Key | Responsibility |
|---|---|---|
| Global IP limiter | Client IP | Limits request frequency across all routes |
| Login limiter | Client IP + normalized email | Temporarily blocks repeated failed login attempts |
| JWT authentication | Bearer token | Verifies identity and loads the user into `req.user` |
| User limiter | Authenticated user ID | Enforces role-based limits on protected API routes |

### Current limits

The IP and user counters use the **Fixed Window** algorithm. Each window lasts one minute. Login protection uses a failed-attempt counter and a temporary lockout.

| Type | Limit |
|---|---:|
| IP address | 20 requests/minute |
| Normal user | 5 requests/minute |
| Premium user | 10 requests/minute |
| Admin | No user-level limit |
| Login attempts | 6 failed attempts, followed by a 1-minute lockout |

Admin accounts skip only the user-level limit. Their requests are still counted by the global IP limiter. Login attempts are tracked separately for each IP and normalized email combination.

### How the fixed window works

The first request starts the window and sets the counter to one. Each allowed request increases the counter. Once the limit has been reached, further requests receive a 429 response. After one minute, the counter starts again.

For login protection, failed credentials increment the counter for that IP-and-email combination. Once six failed attempts are recorded, further login attempts for that combination are rejected for one minute. A successful login clears the failed-attempt record.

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

To check the behaviour, repeat a request until it returns 429. Use separate accounts to see that user counters are independent. The Admin account should pass the user-level check, while still being subject to the IP limit. For login protection, submit invalid credentials six times for the same IP-and-email combination, then verify that the next attempt is temporarily blocked. A successful login clears the failed-attempt counter.

## A few limitations

The counters are held in memory, so they are cleared when the server restarts. If the app runs in multiple Node.js processes or on multiple servers, each instance has its own counters. A shared store such as Redis would be needed for that setup.

The fixed-window approach can also allow a burst of requests around the boundary between two windows. This is a deliberate trade-off for keeping the implementation simple.

In `src/app.js`, Express trusts one proxy hop so that `req.ip` can work behind a reverse proxy. That setting should match the actual deployment setup.

These rate limiters help control excessive requests and repeated login failures, but they are not a complete DDoS protection solution.

# API Rate Limiter

A role-aware API protection service built with **Node.js, Express, MongoDB, Mongoose, and JWT**. It combines IP-based throttling, authenticated-user quotas, and failed-login protection using custom middleware and in-memory JavaScript `Map` counters.

## Features

- **IP-based rate limiting:** applies to all incoming requests, including health checks, authentication, and protected APIs.
- **Role-based rate limiting:** maintains independent request counters for each authenticated user.
- **Login brute-force protection:** tracks failed attempts by IP address and normalized email, then temporarily blocks further attempts.
- **JWT authentication:** protects private endpoints and loads the user's current role from MongoDB.
- **Password hashing:** hashes passwords with bcrypt before storing them.
- **Consistent API errors:** returns `429 Too Many Requests` when a configured limit is exceeded.

## Tech Stack

| Area | Technology |
|---|---|
| Runtime | Node.js |
| API framework | Express.js |
| Database / ODM | MongoDB / Mongoose |
| Authentication | JSON Web Token (JWT) |
| Password hashing | bcryptjs |
| Rate-limit counters | JavaScript Map |
| API testing | Postman |

## How It Works

Every request first passes through the global IP limiter. Protected API requests then pass through JWT authentication and the user-level limiter.

```text
                    INCOMING REQUEST
                           |
                    Express JSON Parser
                           |
                    IP RATE LIMITER
                           |
              +------------+------------+
              |            |            |
           /health      /api/auth    /api/v1
                           |            |
                   Login Protection   JWT Auth
                           |            |
                     Login / Auth   User Rate Limiter
                                        |
                              +---------+---------+
                              |         |         |
                            Normal   Premium     Admin
                              |         |         |
                           5/min     10/min    Unlimited*
```

`* Admin bypasses only the user-based quota. The global IP limiter still applies.`

## Rate-Limit Policy

All windows use the **Fixed Window** approach with a one-minute window.

| Protection layer | Key | Current limit |
|---|---|---:|
| Global IP limiter | Client IP | 20 requests/minute |
| Normal user | MongoDB user ID | 5 requests/minute |
| Premium user | MongoDB user ID | 10 requests/minute |
| Admin user | MongoDB user ID | No user-level limit |
| Login protection | Client IP + normalized email | 6 failed attempts, then a 1-minute lockout |

**Assignment configuration note:** The assignment brief specifies **20 requests/minute for Premium**. The repository currently contains a temporary **10 requests/minute** Premium setting used for demonstration. Change `Premium: 10` to `Premium: 20` in `src/middleware/userRateLimiter.js` before treating the implementation as aligned with the brief.

### Fixed Window Algorithm

Each counter stores a request count and the start time of its current window.

1. The first request creates a counter with count `1`.
2. If one minute has elapsed, the counter resets to `1`.
3. If the limit has already been reached, the middleware returns HTTP `429`.
4. Otherwise, the request is allowed and the counter increments.

## Project Structure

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

## Getting Started

### Prerequisites

- Node.js 20 or later
- npm
- MongoDB connection string (local MongoDB or MongoDB Atlas)

### 1. Clone the repository

```bash
git clone https://github.com/abirmondal7864/api-rate-limiter.git
cd api-rate-limiter
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env` file in the project root using `.env.example` as a template.

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=7d
```

Never commit your real `.env` file or expose database credentials or JWT secrets.

### 4. Start the server

Development:

```bash
npm run dev
```

Production-style:

```bash
npm start
```

The API starts at `http://localhost:5000`. Check `GET /health` to confirm that the server is running.

## API Endpoints

| Method | Endpoint | Authentication | Purpose |
|---|---|---|---|
| GET | `/health` | No | Health check; subject to IP limit |
| POST | `/api/auth/register` | No | Register a Normal user |
| POST | `/api/auth/login` | No | Login and receive a JWT |
| GET | `/api/auth/me` | Bearer token | Get the authenticated user's profile |
| GET | `/api/v1/data` | Bearer token | Example protected, user-limited endpoint |
| POST | `/api/v1/action` | Bearer token | Example protected, user-limited endpoint |

### Example request bodies

Register:

```json
{
  "name": "Abir",
  "email": "abir@example.com",
  "password": "your_password"
}
```

Login:

```json
{
  "email": "abir@example.com",
  "password": "your_password"
}
```

For protected endpoints, send the JWT in the request header:

```http
Authorization: Bearer <your_jwt>
```

Public registration always creates a **Normal** user. Premium and Admin roles must be assigned through a trusted administrative/database process; clients cannot choose their own role during registration.

## Postman Testing

Import the collection at `postman/API-Rate-Limiter.postman_collection.json` into Postman.

Recommended verification scenarios:

- Send requests from one IP until the global IP limit is reached; verify HTTP `429`.
- Authenticate as separate Normal users and verify their counters are independent.
- Verify the Premium user's higher quota.
- Verify Admin bypasses the user quota but is still subject to the IP quota.
- Submit incorrect credentials repeatedly and verify the temporary login lockout.
- Wait for the relevant one-minute window or lockout to expire and verify requests are accepted again.

Use your own local test accounts and credentials. Do not commit tokens, passwords, or exported Postman environments containing secrets.

## Important Implementation Notes

- **In-memory state:** `Map` counters are stored in the Node.js process. They reset when the server restarts.
- **Multiple instances:** separate application instances do not share counters. A production multi-instance deployment would need a shared store such as Redis; this project intentionally uses in-memory Maps for the assignment.
- **Fixed-window boundary:** a client may make a burst near the end of one window and another burst immediately after the next window begins.
- **Login key:** failed attempts are tracked per IP and normalized email combination.
- **Proxy configuration:** `trust proxy` is enabled for one reverse-proxy hop in `src/app.js`. Adjust it to match the actual trusted proxy topology before deployment.

## Scope

This project demonstrates custom rate-limiting middleware and authentication flows for learning and assignment purposes. The in-memory approach is not intended as a complete distributed production rate-limiting solution.

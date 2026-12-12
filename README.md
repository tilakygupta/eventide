# Eventide

Eventide is an event ticket booking application built for the Incubyte Software Craftsperson Apprenticeship assessment. Users can register, sign in, search upcoming events, book tickets, and cancel their own bookings. Admins can create and edit events, add seats, and remove events from the listings.

**Stack:** Next.js App Router, React, TypeScript, Tailwind CSS, Express, MySQL, mysql2, JWT, bcryptjs, Node.js test runner, and Supertest.

## Run locally on Windows

### 1. Set up MySQL

Start MySQL Server and connect to it in MySQL Workbench. Open and execute [database/schema.sql](database/schema.sql). It creates the `event_ticket_booking` database and the `users`, `events`, and `bookings` tables. Use a MySQL account that can create the schema for this step.

### 2. Configure and start Express

From the repository root, run these commands in Command Prompt:

```cmd
cd backend
npm ci
copy .env.example .env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Edit `backend/.env` and enter the host, port, username, and password for your MySQL connection. Paste the generated secret into `JWT_SECRET`.

```dotenv
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=your_local_mysql_user
DB_PASSWORD=your_local_mysql_password
DB_NAME=event_ticket_booking
JWT_SECRET=your_generated_secret
```

Start the backend:

```cmd
npm run dev
```

The backend development commands use Node.js 22.14.0 with the explicit TypeScript stripping flag. Express listens on port `5000`. Open [the API health endpoint](http://127.0.0.1:5000/api/health) to check that Express is running. The expected response is:

```json
{"status":"ok","service":"eventide-api"}
```

### 3. Start Next.js

Open a second Command Prompt from the repository root:

```cmd
cd frontend
npm ci
npm run dev
```

Open the Local address shown in the terminal, usually [http://localhost:3000](http://localhost:3000). The Next.js rewrite forwards requests under `/api` to Express. Leave both terminals running.

### 4. Create test accounts

Register a regular user and a separate account for admin testing. In MySQL Workbench, replace the sample email below with the second account's actual email and execute:

```sql
USE event_ticket_booking;

UPDATE users
SET role = 'admin'
WHERE email = 'eventide-admin@example.com';
```

Sign out and sign back in as that account. Open **Manage events** and create a future event to populate the listing. Sign in as the regular user to test discovery and booking.

## Project layout

| Path | Responsibility |
| --- | --- |
| `database/schema.sql` | Database schema and constraints |
| `backend/src/app.ts`, `backend/src/server.ts` | Express setup, authentication routes, and router registration |
| `backend/src/auth.ts` | JWT verification and admin authorization |
| `backend/src/user-store.ts`, `event-store.ts`, `booking-store.ts` | MySQL queries and booking transactions |
| `backend/src/event-routes.ts`, `event-read-routes.ts`, `event-admin-routes.ts` | Event creation, search, and administration |
| `backend/src/booking-routes.ts` | Booking, booking history, and cancellation |
| `backend/test/` | Automated backend tests |
| `frontend/src/app/page.tsx` | Sign-in, registration, discovery, and booking screens |
| `frontend/src/components/AdminEvents.tsx` | Admin event management |
| `frontend/src/lib/api.ts` | Frontend API request helper |

## API reference

Send protected requests with the `Authorization` header set to `Bearer <token>`, using the token returned by login. For JSON request bodies, use `Content-Type: application/json`.

| Method | Endpoint | Access | Input |
| --- | --- | --- | --- |
| GET | `/api/health` | Public | None |
| POST | `/api/auth/register` | Public | `name`, `email`, `password` |
| POST | `/api/auth/login` | Public | `email`, `password` |
| GET | `/api/events` | Signed in | None |
| GET | `/api/events/search` | Signed in | Optional `name`, `venue`, `category`, `from`, `to`, `minPrice`, `maxPrice` |
| POST | `/api/events` | Admin | Event details and `seats_available` |
| PUT | `/api/events/:id` | Admin | Event details |
| DELETE | `/api/events/:id` | Admin | Event ID in the URL |
| POST | `/api/events/:id/add-seats` | Admin | `seats` |
| POST | `/api/events/:id/book` | Signed in | `tickets` |
| GET | `/api/bookings/me` | Signed in | None |
| POST | `/api/bookings/:id/cancel` | Booking owner | Booking ID in the URL |

Event details are `event_code`, `name`, `venue`, `category`, `date_time`, and `ticket_price`. Send `date_time` with a timezone offset or a trailing `Z`. Search date ranges accept `YYYY-MM-DD` and include both UTC boundary days. The interface displays event times and accepts admin event times in IST.

## Design decisions

- **Booking and cancellation are transactional.** Booking locks the event row before checking availability and inserting the booking. Cancellation locks the booking row so a repeated request cannot restore seats twice.
- **Prices and user identity come from the server.** A booking uses the authenticated user's ID and stores a total calculated from the database ticket price.
- **Admin actions check the current database role.** After verifying the token, the backend looks up the user before granting access.
- **Removing an event preserves booking history.** A removed event stays in MySQL with a `deleted_at` timestamp and is excluded from discovery. Event detail edits and seat additions use separate operations.
- **The browser session is kept in memory.** Refreshing the page requires signing in again. Bookings persist in MySQL.

## Testing

From `backend`, run the automated test suite:

```cmd
npm test
```

The suite covers health, registration, login, authorization, event creation and search, event administration, and booking routes. It uses simulated stores to check API behavior.

To save the actual test output as a report, run these commands from `backend` in Command Prompt:

```cmd
if not exist "..\test-report" mkdir "..\test-report"
npm test > "..\test-report\backend-tests.txt" 2>&1
```

From `frontend`, verify the Next.js production build:

```cmd
npm run build
```

### Manual MySQL verification

Use a disposable future event priced at ₹499 with five seats. Use a regular account for booking and a separate admin account for event management.

| Action | Expected result |
| --- | --- |
| Book two tickets as a regular user | Confirmed booking for ₹998 and three available seats |
| Cancel the booking before the event starts | Booking status changes to `cancelled` and five seats are available |
| Repeat the cancellation through the API | HTTP `409` and five seats still available |
| Add three seats as admin | Eight seats available |
| Try adding seats with a regular user token | HTTP `403` and eight seats still available |
| Remove the event as admin | Event disappears from discovery and the booking remains in history |
| Try two simultaneous bookings for an event with one remaining seat | One booking succeeds and the available count reaches zero |

## Screenshots

### Event discovery
![Upcoming events and search filters](screenshots/01-events.png)

### Confirmed booking
![Confirmed ticket booking](screenshots/02-booking-confirmed.png)

### Cancelled booking
![Cancelled booking in My bookings](screenshots/03-booking-cancelled.png)

### Admin event management
![Admin event management screen](screenshots/04-admin-events.png)

## My AI Usage

I used ChatGPT to plan the implementation, generate code and test examples,
troubleshoot setup, and draft documentation. Its suggestions helped structure
the work and identify edge cases such as repeated cancellation.
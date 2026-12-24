# Khelbo (server)

Express API for Khelbo, an hourly turf booking app with three roles: player, turf owner and admin.

- Live server: https://khelbo-server.vercel.app
- Live site: https://khelbo-client.vercel.app
- Client repo: https://github.com/DressedHuman/khelbo-client
- Admin login: `admin@khelbo.com` / `Khelbo123`

## Tech stack

Node.js, Express, MongoDB (Mongoose), JWT, Zod, SSLCommerz (sandbox)

## Folders

```
models      database collections
routes      API endpoints
middleware  login, role and input checks
utils       SSLCommerz payment, input rules, error helper
seed.js     demo data
```

## Booking status

```
pending -> paid -> approved -> completed
      \       \         \
       +-------+---------+--> cancelled (refunded if already paid)
```

## Design decision: the database stops double booking

If two players click the same hour together, "check, then save" can let both pass. So `models/Booking.js` has a unique index on turf, date and hour. MongoDB saves the first booking and rejects the second. Cancelled bookings are left out of the index, so the hour becomes free again.

A pending booking holds the hour for about 30 minutes. Before the server frees it, it asks SSLCommerz if the payment was made. A player who paid but closed the tab keeps the slot.

## API

| Endpoint | Access |
| --- | --- |
| `POST /api/auth/register`, `/login`, `/google`, `/logout` | Public |
| `GET /api/auth/me` | Logged in |
| `GET /api/turfs?search=&sport=&sort=&page=` | Public |
| `GET /api/turfs/:id`, `/:id/booked-hours?date=` | Public |
| `GET /api/turfs/mine` | Owner |
| `POST /api/turfs`, `PUT /:id`, `DELETE /:id` | Owner, own turfs |
| `GET /api/bookings` | Logged in, own bookings (admin sees all) |
| `POST /api/bookings/:id/payment-return` | SSLCommerz, only redirects |
| `POST /api/bookings`, `PATCH /:id/verify-payment` | Player |
| `PATCH /api/bookings/:id/approve`, `/:id/complete` | Owner |
| `PATCH /api/bookings/:id/cancel` | Player or owner |
| `GET /api/bookings/payments` | Admin |
| `GET /api/reviews/:turfId` | Public |
| `POST /api/reviews/:turfId`, `PUT /:id`, `DELETE /:id` | Player, own reviews |
| `GET /api/users`, `PATCH /:id` | Admin |
| `GET /api/stats` | Logged in |

## Run locally

```
npm install
cp .env.example .env
npm run seed
npm run dev
```

Fill in `.env` before seeding. The SSLCommerz values already work: they are its public test store. `npm run seed` deletes everything in the database and adds the demo data.

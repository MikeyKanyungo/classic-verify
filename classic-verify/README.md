# 🧺 Classic Verify — Pickup Verification System

> **Classic Cleaners · Lusaka, Zambia**
> Secure laundry pickup using QR codes, SMS/WhatsApp, and OTP verification.

---

## What It Does

Classic Verify ensures only the legitimate owner (or an authorised person) can collect laundry orders. It replaces paper receipts with:

- **QR codes** sent via SMS & WhatsApp at drop-off
- **OTP verification** (6-digit, 10-minute expiry) triggered at pickup
- **WhatsApp bot** — customers can text their Order ID to receive an OTP
- **Staff dashboard** — order management, status updates, audit trail
- **Admin panel** — reports, analytics, staff management

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18 + Vite + Tailwind CSS |
| Backend | Node.js + Express |
| Database | MongoDB + Mongoose |
| SMS / WhatsApp | Africa's Talking |
| QR Codes | `qrcode` npm package + `html5-qrcode` (scanner) |
| Auth | JWT (7-day tokens) |

---

## Prerequisites

- **Node.js** v18 or later
- **MongoDB** — local (`mongodb://localhost:27017`) or cloud (MongoDB Atlas)
- **Africa's Talking account** — sign up at [africastalking.com](https://africastalking.com)
  - Free sandbox available for testing

---

## Quick Start

### 1. Extract and install dependencies

```bash
cd classic-verify
npm run install:all
```

### 2. Configure the backend

```bash
cp backend/.env.example backend/.env
```

Edit `backend/.env` and fill in:

```env
MONGODB_URI=mongodb://localhost:27017/classic-verify

JWT_SECRET=your_random_secret_here_make_it_long

AT_API_KEY=your_africastalking_api_key
AT_USERNAME=your_africastalking_username
AT_SENDER_ID=ClassicDry          # Your approved sender ID (or leave blank for sandbox)
AT_WHATSAPP_NUMBER=+260XXXXXXXXX # Your AT WhatsApp Business number

BUSINESS_PHONE=+260XXXXXXXXX
FRONTEND_URL=http://localhost:5173
```

> **Sandbox mode:** In AT sandbox, use `AT_USERNAME=sandbox` and any API key.
> Messages won't actually send but you can test the flow.

### 3. Seed the database (creates admin user)

```bash
cd classic-verify
node scripts/seed.js
```

This creates:
- Admin: `admin` / `admin1234`
- Staff: `counter1` / `staff1234`
- One demo customer

**⚠️ Change these passwords after first login!**

### 4. Start the app

```bash
# From project root — starts both backend (port 5000) and frontend (port 5173)
npm run dev
```

Open **http://localhost:5173** and log in with `admin` / `admin1234`.

---

## Project Structure

```
classic-verify/
├── backend/
│   ├── src/
│   │   ├── server.js          # Express app entry point
│   │   ├── config/
│   │   │   └── database.js    # MongoDB connection
│   │   ├── models/
│   │   │   ├── Customer.js    # Customer schema
│   │   │   ├── Order.js       # Order + OTP schema
│   │   │   └── User.js        # Staff/admin schema
│   │   ├── routes/
│   │   │   ├── auth.js        # Login, register staff
│   │   │   ├── customers.js   # Customer CRUD
│   │   │   ├── orders.js      # Order management
│   │   │   ├── pickup.js      # OTP scan/verify flow
│   │   │   ├── admin.js       # Dashboard, reports, audit
│   │   │   └── webhook.js     # WhatsApp bot (AT inbound SMS)
│   │   ├── middleware/
│   │   │   └── auth.js        # JWT protect + adminOnly
│   │   └── utils/
│   │       ├── messaging.js   # Africa's Talking SMS/WhatsApp + templates
│   │       ├── otp.js         # OTP generation + expiry
│   │       └── orderIdGen.js  # CC-YYYY-MMDD-XXX generator
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── App.jsx            # Router setup
│   │   ├── main.jsx
│   │   ├── index.css          # Tailwind + component styles
│   │   ├── context/
│   │   │   └── AuthContext.jsx
│   │   ├── utils/
│   │   │   └── api.js         # Axios client with auth interceptor
│   │   ├── components/
│   │   │   └── layout/
│   │   │       └── Layout.jsx # Sidebar navigation
│   │   └── pages/
│   │       ├── LoginPage.jsx
│   │       ├── DashboardPage.jsx   # Stats + quick actions
│   │       ├── PickupPage.jsx      # ⭐ Core QR scan + OTP flow
│   │       ├── NewOrderPage.jsx    # Customer lookup + order creation
│   │       ├── OrdersPage.jsx      # Orders list + status updates
│   │       ├── CustomersPage.jsx   # Customer management
│   │       ├── ReportsPage.jsx     # Analytics (admin)
│   │       ├── AuditPage.jsx       # Pickup audit trail (admin)
│   │       └── StaffPage.jsx       # Staff management (admin)
│   ├── index.html
│   ├── vite.config.js
│   ├── tailwind.config.js
│   └── package.json
├── scripts/
│   └── seed.js                # Initial data setup
└── package.json
```

---

## Core Workflows

### Drop-Off (New Order)
1. Staff opens **New Drop-Off** → searches customer phone
2. If new customer → register phone + optional name/secondary numbers
3. Fill order details (item count, ready date, description)
4. System generates **Order ID** (`CC-2024-0115-001`) + **QR code**
5. SMS + WhatsApp sent automatically to all registered phones

### Pickup (Verification)
1. Staff opens **Pickup Desk**
2. Customer shows QR code → staff taps camera icon to scan
   - **OR** customer quotes Order ID → staff types it in
3. System validates order is `Ready`, sends 6-digit OTP to customer's phone(s)
4. Customer reads OTP aloud → staff enters it
5. OTP verified → order marked **Collected**, confirmation SMS sent

### WhatsApp Bot
Customers can text their Order ID to get an OTP without visiting first:
```
Customer: PICKUP CC-2024-0115-001
Bot:      Classic Verify: Your pickup OTP is *847291*
          Order: CC-2024-0115-001
          Valid for 10 minutes. Do NOT share this code.
```
Configure the AT inbound webhook URL to:
```
https://your-domain.com/api/webhook/at-incoming
```

---

## API Endpoints

### Auth
| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/login` | Staff login |
| POST | `/api/auth/register` | Create staff account (admin only) |
| GET | `/api/auth/me` | Current user |

### Customers
| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/customers` | List / search customers |
| GET | `/api/customers/phone/:phone` | Lookup by phone |
| POST | `/api/customers` | Create customer |
| PATCH | `/api/customers/:id` | Update customer |

### Orders
| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/orders` | List orders (filter by status/search) |
| GET | `/api/orders/:id` | Single order |
| POST | `/api/orders` | Create order (sends SMS) |
| PATCH | `/api/orders/:id/status` | Update status |
| GET | `/api/orders/:id/qr` | Get QR code |

### Pickup
| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/pickup/scan` | Scan QR / enter Order ID → send OTP |
| POST | `/api/pickup/verify` | Verify OTP → mark collected |
| POST | `/api/pickup/resend-otp` | Resend OTP (60s cooldown) |

### Admin
| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/admin/dashboard` | Stats summary |
| GET | `/api/admin/reports` | Date-range analytics |
| GET | `/api/admin/audit` | Pickup audit trail |
| GET | `/api/admin/staff` | List staff |
| PATCH | `/api/admin/staff/:id` | Update staff |

---

## Security Notes

- OTPs are **single-use**, expire after **10 minutes**, max **3 attempts**
- OTP codes are cleared from the database after successful use
- Resend limited to once per **60 seconds** per order
- All routes require JWT authentication
- Role-based access: admin routes return 403 for staff
- Phone numbers stored normalised (`+260XXXXXXXXX`)
- Rate limiting: 200 req/15min globally, 10 req/10min on OTP routes
- Passwords hashed with bcrypt (12 rounds)

---

## Production Deployment

### Backend (e.g. Railway, Render, VPS)
```bash
cd backend
npm install --production
npm start
```

Set all environment variables from `.env.example` on your hosting platform.

### Frontend (e.g. Vercel, Netlify, or serve from backend)
```bash
cd frontend
npm run build
# Outputs to frontend/dist/
```

Update `vite.config.js` proxy target to your production backend URL,
or serve the `dist/` folder from your Express backend:
```js
// Add to backend/src/server.js for single-server deployment:
const path = require('path');
app.use(express.static(path.join(__dirname, '../../frontend/dist')));
app.get('*', (req, res) => res.sendFile(path.join(__dirname, '../../frontend/dist/index.html')));
```

### MongoDB
Use [MongoDB Atlas](https://www.mongodb.com/atlas) free tier for Zambia.
Update `MONGODB_URI` in your environment.

### Africa's Talking Production
1. Go to AT dashboard → create **Live** API key
2. Register your **Sender ID** (`ClassicDry`) — takes 1–3 business days
3. Set webhook URL for inbound SMS: `https://yourdomain.com/api/webhook/at-incoming`
4. For WhatsApp Business API, contact AT support

---

## Monthly Cost Estimate (500–1,000 orders/month)

| Item | Estimated Cost |
|---|---|
| SMS (2 per order × 1,000) | ~K400–800 |
| WhatsApp messages | ~K200–400 |
| Hosting (Railway/Render) | ~K200–500 |
| MongoDB Atlas (free tier) | K0 |
| **Total** | **~K800–1,700/month** |

---

## Troubleshooting

**SMS not sending**
- Check `AT_API_KEY` and `AT_USERNAME` in `.env`
- In sandbox mode, add test phone numbers to AT sandbox
- Check backend logs for AT error messages

**QR scanner not working**
- Browser must have camera permissions
- Use HTTPS in production (camera API requires secure context)
- Chrome on Android works best; Safari on iOS also supported

**MongoDB connection fails**
- Ensure MongoDB is running: `mongod --dbpath /data/db`
- Or update `MONGODB_URI` to your Atlas connection string

**OTP expired**
- Default expiry is 10 minutes — adjust `OTP_EXPIRY_MINUTES` in `.env`
- Staff can click "Resend OTP" after 60 seconds

---

## Support & Handover

For post-launch support, check:
1. Backend logs for API errors
2. AT dashboard for SMS delivery reports
3. MongoDB Atlas metrics for database performance

**Admin credentials** (change after first login):
- Username: `admin` | Password: `admin1234`
- Username: `counter1` | Password: `staff1234`

---

*Classic Verify v1.0 — Built for Classic Cleaners, Lusaka, Zambia*

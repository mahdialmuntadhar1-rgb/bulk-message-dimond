# 💎 Bulk Messaging Dashboard

Production-ready bulk messaging system with queue, real-time monitoring, and deduplication.

## Stack
- **Backend**: Node.js + Express + Bull (Redis) + Prisma (PostgreSQL)
- **Frontend**: React + Vite + Tailwind CSS + React Query
- **Real-time**: Socket.IO
- **Messaging**: Mock adapter (plug in WhatsApp/Twilio in `backend/src/adapters/messagingAdapter.js`)

## Project Structure
```
bulk-message-dimond/
├── backend/
│   ├── prisma/schema.prisma        # DB models: Contact, Campaign, MessageLog
│   ├── src/
│   │   ├── server.js               # Express + Socket.IO entry
│   │   ├── adapters/messagingAdapter.js   # MOCK → swap for real API here
│   │   ├── queue/messageQueue.js   # Bull queue processor + retry logic
│   │   ├── lib/phoneUtils.js       # Normalize, validate, deduplicate phones
│   │   └── routes/
│   │       ├── campaigns.js        # CRUD + pause/resume/stop/retry
│   │       ├── contacts.js         # Contact listing + filters
│   │       └── upload.js           # CSV parsing endpoint
│   └── .env.example
└── frontend/
    └── src/
        ├── pages/
        │   ├── NewCampaign.jsx     # CSV upload + filters + launch
        │   ├── CampaignsList.jsx   # All campaigns + retry button
        │   └── LiveMonitor.jsx     # Real-time stats + log feed
        └── lib/
            ├── api.js              # Axios API client
            └── useSocket.js        # Socket.IO hook
```

## Prerequisites
- Node.js 18+
- PostgreSQL running locally
- Redis running locally (`redis-server`)

## Setup

### 1. Clone & install
```bash
git clone https://github.com/mahdialmuntadhar1-rgb/bulk-message-dimond.git
cd bulk-message-dimond

# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install
```

### 2. Configure backend environment
```bash
cd backend
cp .env.example .env
# Edit .env — set DATABASE_URL and REDIS_URL
```

```env
DATABASE_URL="postgresql://postgres:yourpassword@localhost:5432/bulkmsg"
REDIS_URL="redis://127.0.0.1:6379"
PORT=4000
FRONTEND_URL="http://localhost:5173"
```

### 3. Run DB migration
```bash
cd backend
npx prisma generate
npx prisma db push
# or: npx prisma migrate dev --name init
```

### 4. Start Redis
```bash
# macOS/Linux
redis-server

# Windows (via WSL or Docker)
docker run -d -p 6379:6379 redis:alpine
```

### 5. Start backend
```bash
cd backend
npm run dev
# → http://localhost:4000
```

### 6. Start frontend
```bash
cd frontend
npm run dev
# → http://localhost:5173
```

## CSV Format
```csv
phone,name,governorate,category
+9647801234567,Ali Hassan,Baghdad,Restaurant
07701234568,Sara Ahmed,Erbil,Cafe
964 780 123 4569,Omar,Basra,
```
Columns `name`, `governorate`, `category` are optional.  
Phone numbers are auto-normalized to `+964XXXXXXXXXX` format.

## Plugging in a Real Messaging API
Edit `backend/src/adapters/messagingAdapter.js`.  
The `sendMessage(to, body)` function is the only thing to replace:

```js
// WhatsApp Business API example (uncomment in the file):
const res = await fetch(`https://graph.facebook.com/v18.0/${process.env.WA_PHONE_ID}/messages`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${process.env.WA_TOKEN}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ messaging_product: 'whatsapp', to, type: 'text', text: { body } })
});
```

## Features
- ✅ CSV upload with validation and preview
- ✅ Governorate + category filter chips
- ✅ Batch size + delay throttling
- ✅ Bull queue with exponential backoff retry (3x)
- ✅ Deduplication: same phone cannot receive same campaign twice
- ✅ Phone normalization for Iraqi numbers (+964)
- ✅ Pause / Resume / Stop / Retry-failed controls
- ✅ Real-time Socket.IO progress + live log feed
- ✅ Graceful shutdown

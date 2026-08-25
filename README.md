# Amazon Instant Engine ⚡

> Intent-first quick-commerce — tell us what you want to do, we'll build the cart.

**🌐 Live Demo → [hackon-zeta.vercel.app](https://hackon-zeta.vercel.app)**

---

## What is this?

Amazon Instant Engine flips the traditional shopping model. Instead of searching for products one by one, you express what you're trying to accomplish:

- *"Make paneer bhurji"*
- *"Movie night for two"*
- *"Office emergency kit"*
- *"Gym starter pack"*

The system understands your intent — via text, voice, or image — and assembles a complete, ready-to-purchase shopping bundle in seconds, with Budget / Balanced / Premium tier options.

Built for a 48-hour hackathon.

---

## Features

- **Intent Bar** — Type any goal in English, Hindi, or Hinglish
- **Voice Input** — Speak your intent via mic (Web Speech API, server fallback via Gemini)
- **Snap & Order** — Upload a photo of a recipe, product, or shelf — Gemini Vision classifies and builds a bundle
- **Quick Mode** — Category grid with brand alternatives per row, swipeable
- **Flash Mode** — One-tap 3-tier baskets (Budget / Balanced / Premium)
- **Smart Bundles** — Pre-assembled bundles for common use cases
- **Cross-Sell** — Contextually relevant add-ons based on your bundle's themes
- **Homepage Personalization** — Time-of-day, weather, and order history aware suggestions
- **Auth** — Email/password + Google OAuth, JWT-based

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 14, React 18, Tailwind CSS |
| Backend | Node.js, Express, TypeScript |
| Database | MongoDB Atlas (Mongoose) |
| Cache | Redis (best-effort, silent fallback) |
| AI | Google Gemini API (text + vision + audio) |
| Auth | JWT (HS256) + Google OAuth2 via Passport.js |
| Validation | Zod |
| Testing | Vitest + fast-check (property-based) |

---

## How the AI Pipeline Works

```
User Intent (text / voice / image)
        ↓
  Gemini Pass 1 — Intent → Category keys
  e.g. "paneer bhurji" → ["paneer", "onion", "tomato", "cooking oil"]
        ↓
  MongoDB — Indexed query per category (top 20 by ratings)
  Compound index: { category, availability, ratings DESC }
        ↓
  Gemini Pass 2 — Strict relevance filter + semantic ranking
  "Onion Hair Oil" → REJECTED | "Fresh Red Onion" → KEPT
        ↓
  Deterministic TypeScript — Tier building
  Budget:   cheapest per category
  Balanced: best valueScore = (ratings × log(reviews)) / price
  Premium:  highest rated per category
        ↓
  Confidence Score + Cross-sell + Redis Cache
```

---

## Project Structure

```
hackon/
├── frontend/          # Next.js app (deployed on Vercel)
│   ├── src/
│   │   ├── app/       # Pages (home, shop, checkout, orders)
│   │   ├── components/
│   │   └── lib/       # API client, auth context, types
│   └── next.config.mjs
│
└── backend/           # Express + TypeScript API (deployed on Render)
    └── src/
        ├── controllers/
        ├── services/  # Gemini, bundle generation, cross-sell, ranking
        ├── models/    # MongoDB schemas
        ├── repositories/
        ├── routes/
        └── middlewares/
```

---

## Local Development

### Prerequisites
- Node.js 20+
- MongoDB (local or Atlas)
- Redis (optional, app works without it)
- Google Gemini API key

### Backend

```bash
cd backend
cp .env.example .env
# Fill in your MONGODB_URI, GEMINI_API_KEY, JWT_SECRET
npm install
npm run dev
# Runs on http://localhost:4000
```

### Frontend

```bash
cd frontend
npm install
# Create .env.local
echo "NEXT_PUBLIC_API_BASE_URL=http://localhost:4000" > .env.local
npm run dev
# Runs on http://localhost:3000
```

---

## Backend Environment Variables

| Variable | Description |
|---|---|
| `MONGODB_URI` | MongoDB Atlas connection string |
| `GEMINI_API_KEY` | Google Gemini API key |
| `JWT_SECRET` | Secret for signing JWTs |
| `CORS_ORIGIN` | Frontend URL (e.g. `https://hackon-zeta.vercel.app`) |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret |
| `GOOGLE_CALLBACK_URL` | OAuth callback (e.g. `https://your-backend.onrender.com/api/auth/google/callback`) |
| `SESSION_SECRET` | Express session secret |
| `NODE_ENV` | `production` in prod |

### Graceful Degradation

The app works even when services are unavailable:
- **No Gemini key** → local keyword matching for categories
- **No MongoDB** → in-memory sample product catalog
- **No Redis** → cache skipped silently, bundles regenerated each time

---

## Deployment

| Service | Platform | URL |
|---|---|---|
| Frontend | Vercel | [hackon-zeta.vercel.app](https://hackon-zeta.vercel.app) |
| Backend | Render | [hackon-zgp5.onrender.com](https://hackon-zgp5.onrender.com) |

> Note: Render free tier spins down after inactivity. First request after idle may take ~30 seconds.

---

## API Endpoints

| Method | Path | Description |
|---|---|---|
| `POST` | `/api/shop` | Full smart shop (Gemini x2 pipeline) |
| `POST` | `/api/quick` | Quick mode category grid |
| `POST` | `/api/flash` | Flash mode 3-tier baskets |
| `POST` | `/api/vision` | Image → bundle |
| `POST` | `/api/image-intent` | Image → intent + categories |
| `POST` | `/api/audio-intent` | Audio → recognized intent text |
| `GET` | `/api/smart-bundles` | Pre-assembled bundle list |
| `GET` | `/api/homepage/full` | Personalized homepage data |
| `POST` | `/api/cross-sell` | Contextual cross-sell products |
| `POST` | `/api/checkout` | Place order (JWT required) |
| `GET` | `/api/orders` | Order history (JWT required) |
| `POST` | `/api/auth/signup` | Register |
| `POST` | `/api/auth/login` | Login |
| `GET` | `/api/auth/google` | Google OAuth |
| `GET` | `/health` | Health check |

---

## License

MIT

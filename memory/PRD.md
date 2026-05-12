# IRON CLUB — Fitness Membership App

Premium private gym membership app built with Expo (React Native) + FastAPI + MongoDB.

## Roles & Test Credentials
- **Admin (recepcionista):** `admin` / `admin123`
- **Active members (password `1234`):** `carlos`, `maria`, `juan`, `luis`
- **Expired member (test expired flow):** `ana` / `1234`

## Features

### Admin Panel
- **Dashboard:** Active/Expired/Total routines/Weekly activity stat cards + retention summary
- **Users:** Search, create, edit, delete (long-press). Set membership type (Weekly/Monthly/Yearly), extend expiration (+7/+30/+90/+365 days), activate/deactivate accounts
- **Routines:** Filter by split (Push/Pull/Legs/Upper/Lower/Full Body/Calisthenics Skills). CRUD routines with dynamic exercise lists (sets, reps, rest, video URL, notes)
- **Settings:** Account info + logout

### Client App
- Username + password login (no email)
- Membership verification on login → expired members see dedicated `/membership-expired` screen with renew CTA
- Workout home: filter by level (Beginner/Intermediate/Advanced), routines grouped by split, premium card grid
- Routine detail: Hero image with stats (exercises, total sets, est. duration), Hevy-style exercise cards with demo image + sets/reps/rest metrics + notes, INICIAR ENTRENAMIENTO bar

## Architecture
- **Backend:** FastAPI + Motor (async MongoDB) + JWT + passlib bcrypt. All routes under `/api`
- **Frontend:** Expo Router file-based routing, AuthContext with expo-secure-store (mobile) / localStorage (web) session persistence
- **Theme:** Dark obsidian (#0A0A0A) + crimson red (#FF3B30) + Barlow Condensed–style heavy headings

## Key Endpoints
- `POST /api/auth/login` — Returns JWT + role + membership info
- `GET /api/auth/me` — Current user
- `GET /api/dashboard/stats` — Admin metrics
- `GET/POST/PUT/DELETE /api/users` — Admin user management (with `?search=`)
- `GET/POST/PUT/DELETE /api/routines` — Routine CRUD (admin); list/view for active members

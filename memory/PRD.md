# DealsConnect - PRD

## Problem Statement (original)
A website to connect people who have deals — sellers post deals (hot, urgent, emergency, exchange, offers) and interested buyers can browse and connect.

## Architecture
- Backend: FastAPI + MongoDB + JWT auth (httpOnly cookies, bcrypt) at `/api/*`
- Frontend: React 19 + Tailwind + Shadcn UI components
- Design system: Swiss/high-contrast (white/black) with Signal Red (URGENT), Yellow (HOT), Green (EXCHANGE)

## User Personas
1. **Sellers** — register and post deals with title, description, price, contact, image, category, tags
2. **Buyers** — browse without login, filter by category/tag/search, view contact info and connect via phone/email

## Core Requirements
- Register/login (simple: name, email, phone, password)
- Browse all deals (public)
- Filter by category and tag (HOT, URGENT, EMERGENCY, EXCHANGE, OFFER)
- Search by keyword
- Post deal (auth required)
- View deal detail with seller contact
- Manage own deals (delete)

## What's Been Implemented (Feb 2026)
- ✅ JWT auth: register, login, logout, /me with httpOnly cookies + bcrypt
- ✅ Admin seed (admin@dealsconnect.com / admin123)
- ✅ Deals CRUD: list, create, get, delete (owner or admin)
- ✅ Filters: category, tag, q (search)
- ✅ MongoDB indexes on email/id/category/tags
- ✅ Frontend pages: Home (hero, filters, deals grid), Login, Register, PostDeal, DealDetail, MyDeals
- ✅ AuthContext + ProtectedRoute
- ✅ Swiss/minimal design with Outfit + Work Sans fonts
- ✅ Tag badges (HOT yellow, URGENT red, EMERGENCY black/red, EXCHANGE green, OFFER blue)
- ✅ End-to-end tested (18/18 backend, 9/9 frontend)

## Prioritised Backlog
### P1 (next)
- Image upload (instead of URL) via object storage
- Edit deal (currently only delete)
- Pagination for deals list
- Location field + location-based filter

### P2
- In-app messaging between buyer and seller
- Favorites/wishlist
- Email notification when someone views deal
- Deal expiry date with auto-archive
- Admin moderation dashboard

### P3
- Reviews/ratings for sellers
- Stripe payments for premium "boosted" deals (revenue stream)
- Mobile app (PWA)

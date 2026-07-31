# TheDeals

A community deals marketplace where users can register, post deals (with images,
categories, tags, price, and expiry), browse and search listings, and manage their
own posts. Built with a React frontend, a FastAPI backend, and MongoDB for storage.

This project is fully portable — no proprietary platform or vendor lock-in is
required to run or deploy it.

## Tech stack

- **Frontend:** React (Create React App) via [CRACO](https://craco.js.org/),
  Tailwind CSS, React Router, axios
- **Backend:** [FastAPI](https://fastapi.tiangolo.com/) (Python), served with Uvicorn
- **Database:** MongoDB (local, self-hosted, or MongoDB Atlas)
- **Auth:** JWT tokens (HTTP-only cookie or `Authorization: Bearer` header),
  passwords hashed with bcrypt

## Project layout

```
thedeals/
├── backend/
│   ├── server.py           # FastAPI app — all API routes
│   ├── requirements.txt    # Python dependencies
│   └── .env.example        # Backend env template (copy to .env)
├── frontend/
│   ├── public/             # index.html and static assets
│   ├── src/                # React app (pages, components, contexts, lib)
│   ├── package.json
│   ├── craco.config.js     # CRA build overrides
│   ├── tailwind.config.js
│   └── .env.example        # Frontend env template (copy to .env)
└── README.md
```

## API routes

All routes are prefixed with `/api`.

| Method | Path                  | Auth | Description                                   |
|--------|-----------------------|------|-----------------------------------------------|
| POST   | `/api/auth/register`  | No   | Register a new user, returns user + token     |
| POST   | `/api/auth/login`     | No   | Log in, returns user + token                  |
| POST   | `/api/auth/logout`    | No   | Clear the auth cookie                         |
| GET    | `/api/auth/me`        | Yes  | Current authenticated user                    |
| GET    | `/api/meta/categories`| No   | Available categories, tags, and upload limits |
| GET    | `/api/deals`          | No   | List deals (filter by category/tag/query, paginated) |
| GET    | `/api/deals/mine`     | Yes  | Deals created by the current user             |
| GET    | `/api/deals/{id}`     | No   | Get a single deal                             |
| POST   | `/api/deals`          | Yes  | Create a deal                                 |
| PUT    | `/api/deals/{id}`     | Yes  | Update a deal (owner or admin)                |
| DELETE | `/api/deals/{id}`     | Yes  | Delete a deal (owner or admin)                |
| POST   | `/api/upload`         | Yes  | Upload an image (requires object storage key) |
| GET    | `/api/files/{path}`   | No   | Fetch an uploaded file                        |

> Note: `/api/upload` and `/api/files/{path}` use an optional object-storage
> integration. If no storage key is configured the rest of the API works
> normally; image uploads are simply disabled.

## Prerequisites

- Node.js 18+ and npm
- Python 3.11+
- A MongoDB instance (local or [MongoDB Atlas](https://www.mongodb.com/atlas))

## Backend setup

```bash
cd backend
python -m venv venv
source venv/bin/activate           # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env               # then edit .env with real values
uvicorn server:app --host 0.0.0.0 --port 8000
```

The API is now available at `http://localhost:8000/api`.
On first startup a seed admin account is created from `ADMIN_EMAIL` /
`ADMIN_PASSWORD` — change these before deploying.

### Backend environment variables

| Variable         | Required | Description                                                        |
|------------------|----------|--------------------------------------------------------------------|
| `MONGO_URL`      | Yes      | MongoDB connection string                                          |
| `DB_NAME`        | Yes      | Database name                                                      |
| `JWT_SECRET`     | Yes      | Secret for signing JWTs (use a long random string)                |
| `CORS_ORIGINS`   | No       | Comma-separated allowed origins, or `*` (default). `*` disables cookie credentials |
| `FRONTEND_URL`   | No       | Public frontend URL, appended to the CORS allow-list              |
| `ADMIN_EMAIL`    | No       | Seed admin email (default `admin@dealsconnect.com`)               |
| `ADMIN_PASSWORD` | No       | Seed admin password (default `admin123` — change it)             |
| `EMERGENT_LLM_KEY` | No     | Optional object-storage key enabling image upload endpoints        |

## Frontend setup

```bash
cd frontend
npm install --legacy-peer-deps     # --legacy-peer-deps avoids a date-fns peer conflict
cp .env.example .env               # then edit .env
npm start                          # dev server at http://localhost:3000
```

### Production build

```bash
CI=false npm run build             # outputs static files to frontend/build/
```

`CI=false` prevents CRA from treating warnings as errors in CI environments.

### Frontend environment variables

| Variable                  | Required | Description                                          |
|---------------------------|----------|------------------------------------------------------|
| `REACT_APP_BACKEND_URL`   | Yes      | Base URL of the backend (e.g. `http://localhost:8000`). The app calls `${REACT_APP_BACKEND_URL}/api/...` |

> CRA only exposes variables prefixed with `REACT_APP_`, and they are baked in
> at build time — rebuild after changing them.

## Deploy anywhere

This stack has no platform-specific dependencies and can be deployed on any host.

**Database — MongoDB Atlas (recommended)**
1. Create a free cluster at [mongodb.com/atlas](https://www.mongodb.com/atlas).
2. Add a database user and allow-list your backend's IP (or `0.0.0.0/0` for testing).
3. Use the `mongodb+srv://...` connection string as `MONGO_URL`.

**Backend — Railway / Render / Fly.io / any VPS**
- Deploy the `backend/` folder.
- Start command: `uvicorn server:app --host 0.0.0.0 --port $PORT`
- Set all backend env vars (`MONGO_URL`, `DB_NAME`, `JWT_SECRET`, and set
  `CORS_ORIGINS` to your frontend's URL so cookie auth works).

**Frontend — any static host / CDN (Netlify, Vercel, Cloudflare Pages, S3+CloudFront, Nginx)**
- Build with `CI=false npm run build` and deploy the `frontend/build/` directory.
- Set `REACT_APP_BACKEND_URL` to your deployed backend URL **before** building.
- Configure an **SPA fallback** so all routes serve `index.html`
  (e.g. Netlify `_redirects`: `/* /index.html 200`, or the equivalent Nginx
  `try_files $uri /index.html;`). This is required for client-side routing.

## License

Provided as-is. Add your own license as needed.

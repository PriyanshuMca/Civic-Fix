# CivicFix AI — Integrated Backend

This folder combines both uploaded backend versions. It includes authentication, user/role management, image upload, Gemini AI analysis (optional), complaint creation/listing/tracking, department/status assignment, verification, progress history, and the extended complaint workflow.

## Setup (Windows / VS Code)
1. Install Node.js LTS and MongoDB (or use a MongoDB Atlas connection).
2. Open this folder in VS Code.
3. Run `npm install`.
4. Copy `.env.example` to `.env` and set `MONGO_URI` and a strong `JWT_SECRET`. `GEMINI_API_KEY` is optional; without it AI analysis returns a safe fallback.
5. Run `npm run dev` (or `npm start`). Server: `http://localhost:5000`.

## Main endpoints
- `GET /health` and `GET /api/health`
- `POST /api/auth/register`, `POST /api/auth/login`
- `GET /api/auth/users` (admin), `PATCH /api/auth/users/:id/role` (admin)
- `POST /api/complaints/analyze` (Bearer token; multipart image optional)
- `POST /api/complaints` (Bearer token; multipart image optional)
- `GET /api/complaints` (Bearer token; citizens see own, staff/admin see all)
- `GET /api/complaints/track/:trackingId` (public tracking)
- `PATCH /api/complaints/:id` (staff/admin)
- Extended workflow endpoints are under `/api/legacy/complaints` (create/list/track/status/assign/verify).

## Important integration note
The two source archives used different complaint API shapes. The newer API remains at `/api/complaints`; the extended controller-based workflow is preserved under `/api/legacy/complaints` to avoid route collisions. Both use the combined Complaint model. Check your frontend API paths and use the matching namespace.

## Security
The original archives contained local `.env` files with credentials. Those files were deliberately not copied. Create your own `.env`; do not upload it to GitHub. If the original MongoDB or Gemini credentials were real, rotate them.

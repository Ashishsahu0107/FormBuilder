# Production Deployment & Operations Guide

## 1. Architecture Overview
- **Frontend**: React 19 + Vite SPA deployed on **Vercel** (`client/vercel.json` handles SPA rewrites).
- **Backend**: Express 5 + TypeScript API deployed on **Render** (or Node 22+ container).
- **Database**: **MongoDB Atlas** with connection pooling (`maxPoolSize: 20`, `minPoolSize: 5`) and TTL/compound indexes.

## 2. Backend Deployment (Render)
1. Create a Web Service pointing to `server/`.
2. **Build Command**: `npm ci && npm run build`
3. **Start Command**: `npm start`
4. **Health Check Path**: `/api/health`
5. Set all environment variables from `server/.env.example`. Never commit `.env`.

## 3. Frontend Deployment (Vercel)
1. Import repository in Vercel with Root Directory = `client`.
2. **Build Command**: `npm run build`
3. **Output Directory**: `dist`
4. Set `VITE_API_URL=https://your-backend.onrender.com/api` in Vercel Environment Variables.

## 4. MongoDB Atlas Security & Automated Backups
- **Least Privilege**: Create a dedicated database user with `readWrite` on the `formbuilder` database only (never `atlasAdmin`).
- **Network Access**: Restrict IP access list to Render's outbound IPs (or VPC peering).
- **Automated Backups**: Enable Atlas Continuous Cloud Backup (daily snapshots + point-in-time recovery).
- **Backup & Restore Verification**:
  ```bash
  # Logical backup
  mongodump --uri="$MONGODB_URI" --archive=backup-$(date +%F).gz --gzip
  # Restore test to staging DB
  mongorestore --uri="$STAGING_MONGODB_URI" --archive=backup-YYYY-MM-DD.gz --gzip --drop
  ```

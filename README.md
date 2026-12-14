# AliSocialPilot AI

Multi-tenant AI-powered Social Media Management & Automation platform built with Next.js 16, React 19, TypeScript, Tailwind CSS v4, and Prisma (PostgreSQL).

## Features

- **Admin Portal (`/admin`)**: Client onboarding & management, social accounts, AI Content Studio, Reel & Video Studio, Post Composer, Content Calendar, Publishing Queue, Trending & Discovery, Competitor Analysis, Analytics & PDF Reports, AI Agents, Automation Workflows (n8n webhook support), Media Library, Brand Management, Team Management, AI API Settings, Notifications, and System Settings.
- **Client Portal (`/client`)**: Dedicated workspace for client organizations with social accounts, AI studios, post composer, calendar, approval center, published posts, trending content, analytics, brand profile, media library, content requests, notifications, and settings.
- **Security & Auth**: JWT session cookies (`jose`), bcrypt password hashing (`bcryptjs`), AES-256-GCM encryption for OAuth tokens and AI provider keys, and audit logging.

## Prerequisites

- Node.js 20+
- Docker & Docker Compose (or a local PostgreSQL 16+ instance)

## Quick Start

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   Copy `.env.example` to `.env` and fill in `DATABASE_URL`, `AUTH_SECRET`, `ENCRYPTION_KEY`, `NEXT_PUBLIC_APP_URL`, and `N8N_WEBHOOK_SECRET` (plus any optional social OAuth credentials).

3. **Start PostgreSQL**
   ```bash
   docker compose up -d
   ```

4. **Push Prisma schema & seed database**
   ```bash
   npm run db:push
   npm run db:seed
   ```

5. **Run the development server**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

## Scripts

- `npm run dev` — Start Next.js development server
- `npm run build` — Build production bundle
- `npm run start` — Start production server
- `npm run lint` — Run ESLint
- `npm run db:push` — Push Prisma schema to PostgreSQL
- `npm run db:seed` — Seed initial database records

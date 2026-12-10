# OpenLeave — Leave Management System

A full-stack leave management web application built with Next.js 16 (App Router), TypeScript, Tailwind CSS, and Supabase.

## Features

- **Role-based access control**: Admin, Approver/Manager, and User roles
- **Leave requests**: Apply, view, cancel
- **Approval workflow**: Approve/decline with notes
- **Real-time notifications**: Instant updates via Supabase Realtime
- **Leave balance tracking**: Auto-calculated per leave type
- **Team visibility**: See who's on leave
- **Public holidays**: Shared calendar
- **Leave types management**: Configurable by admin
- **User management**: Admin can create and manage users

## Getting Started

### 1. Setup Supabase

1. Create a project at [supabase.com](https://supabase.com)
2. Go to **SQL Editor** and run `supabase/setup.sql` (creates all tables, rules and default data; safe to re-run)
3. Collect your project URL and keys from **Settings > API**

### 2. Configure Environment

```bash
cp .env.local.example .env.local
```

Fill in `.env.local`:
```
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# Optional branding
NEXT_PUBLIC_APP_NAME=OpenLeave
NEXT_PUBLIC_LOGO_URL=
```

`SUPABASE_SERVICE_ROLE_KEY` is server-only. Never prefix it with `NEXT_PUBLIC_` or commit it.

### 3. Create First Admin User

Quickest for testing: run `supabase/test-data.sql` and log in as `admin@test.com` / `Password123!` (see below).

For real use: in Supabase Dashboard → **Authentication → Users**, create a user manually. Then in SQL Editor:

```sql
UPDATE profiles SET role = 'admin' WHERE email = 'your-email@company.com';
```

Optional: run `supabase/test-data.sql` in the SQL Editor to get ready-to-use test accounts (emails pre-confirmed, no verification needed) plus sample leave (pending, approved, declined):

| Email | Password | Role |
|---|---|---|
| admin@test.com | Password123! | Admin |
| user@test.com | Password123! | Employee |
| temp@test.com | TempPass123! | Employee (admin-created style temp password) |

Re-running it resets these accounts and their leave. `supabase/test-data-remove.sql` deletes them. Test only: never run it on production.

### 4. Install & Run

```bash
yarn install
yarn dev
```

Open [http://localhost:3000](http://localhost:3000)

## Branding

The app ships unbranded. To use your own name and logo, set:

- `NEXT_PUBLIC_APP_NAME`: shown in the browser tab, sidebar and login page (default `OpenLeave`)
- `NEXT_PUBLIC_LOGO_URL`: a path under `public/` (e.g. `/brand/logo.svg`) or an absolute URL. Leave empty for a text logo.

`public/brand/` is git-ignored, so private logos stay out of the repo. When deploying from Git, host the logo
at an absolute URL (e.g. a public Supabase Storage file) instead. Colours live in `app/globals.css`.

## Deploying to Netlify

`netlify.toml` tells Netlify's secret scanner to skip the `NEXT_PUBLIC_*` variables, which are public by design.
Set all environment variables in **Site settings → Environment variables**.

## Architecture

```
app/
├── (auth)/login           # Login page
└── (dashboard)/
    ├── dashboard          # Role-based dashboard
    ├── leaves/            # My leave requests + apply
    ├── approvals          # Pending approvals (admin/approver)
    ├── users              # User management (admin)
    ├── leave-types        # Leave type config (admin)
    ├── holidays           # Public holidays
    └── notifications      # Notification centre

components/
├── ui/                    # Base UI components (shadcn-style)
├── layout/                # Sidebar, Header
├── dashboard/             # Role-specific dashboards
├── leaves/                # Leave request components
├── users/                 # User management components
└── notifications/         # Notification components

lib/
├── hooks/                 # React Query hooks
├── supabase/              # Supabase client (client + server)
├── types.ts               # TypeScript interfaces
└── utils.ts               # Helpers
```

## Tech Stack

- **Framework**: Next.js 16 (App Router), React 19 (requires Node 20.9+)
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **Components**: Custom (shadcn/ui inspired)
- **Backend**: Supabase (PostgreSQL + Auth + Realtime + RLS)
- **Data fetching**: TanStack Query v5
- **Forms**: React Hook Form + Zod
- **Notifications**: Sonner
- **Icons**: Lucide React
- **Date handling**: date-fns

## License

[MIT](LICENSE)

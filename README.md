# Bookify

A calm, editorial book discovery and cloud-synced reading tracker powered by Next.js, Firebase, Google Books, and a 3-tier resilient AI cascade.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-bookify--owl.netlify.app-6D3B63?style=for-the-badge&logo=netlify&logoColor=white)](https://bookify-owl.netlify.app/)
[![Next.js](https://img.shields.io/badge/Next.js-14.2-141016?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Chakra UI](https://img.shields.io/badge/Chakra%20UI-2.8-319795?style=for-the-badge&logo=chakraui&logoColor=white)](https://chakra-ui.com/)
[![Framer Motion](https://img.shields.io/badge/Framer%20Motion-10.16-0055FF?style=for-the-badge&logo=framer&logoColor=white)](https://www.framer.com/motion/)
[![Firebase](https://img.shields.io/badge/Firebase-Auth%20%26%20Firestore-FFCA28?style=for-the-badge&logo=firebase&logoColor=141016)](https://firebase.google.com/)
[![Groq](https://img.shields.io/badge/Groq-Tier%201%20AI-F55036?style=for-the-badge)](https://groq.com/)
[![OpenRouter](https://img.shields.io/badge/OpenRouter-Tier%202%20AI-6D3B63?style=for-the-badge)](https://openrouter.ai/)
[![Cloudflare Workers AI](https://img.shields.io/badge/Cloudflare-Tier%203%20AI-F38020?style=for-the-badge&logo=cloudflare&logoColor=white)](https://developers.cloudflare.com/workers-ai/)

---

## Table of Contents

- [Overview and Mascots](#overview-and-mascots)
- [Key Features](#key-features)
- [Architecture and Diagrams](#architecture-and-diagrams)
  - [System Architecture](#system-architecture)
  - [Use Case Diagram](#use-case-diagram)
  - [Jawa AI Curation and Fallback Sequence](#jawa-ai-curation-and-fallback-sequence)
- [Firestore Data Model](#firestore-data-model)
- [Getting Started](#getting-started)
- [Deployment Checklist](#deployment-checklist)

---

## Overview and Mascots

Bookify reimagines online book discovery as a quiet reading room instead of a cluttered storefront. Built with Next.js (Pages Router), TypeScript, Chakra UI, and Framer Motion, it pairs literary typography (`Fraunces`, `Literata`, and `Plus Jakarta Sans`) with a custom **Warm Fig and Plum** light palette and a flash-free **Deep Aubergine** dark mode.

Two original animated SVG mascots guide the experience:

- **Bookify Owl (`components/mascots/BookifyOwl.tsx`):** The calm library custodian appearing in the sidebar emblem, authentication views, reading schedule, and library states.
- **Jawa (`components/mascots/JawaMascot.tsx`):** The playful AI archivist powering natural-language mood search, spoiler-free book insights, scavenging loaders, and friendly rate-limit or empty states.

---

## Key Features

### Editorial Discovery and Quick Preview
- Curated home rails, `/trending` shelves, and `/explore` filtering by subject, language, sort order, and free sample availability.
- Responsive **Quick Preview Drawer** (right-hand panel on desktop, bottom sheet on mobile) with synopsis expansion, reading-time estimates, direct Google Books sample links, and one-click shelf actions.
- Hydration-safe Framer Motion transitions, staggered book reveals, and `prefers-reduced-motion` support.

### Jawa AI Mood Search and Book Insights
- Natural-language **Mood Search** (`/explore?mode=vibe`, `POST /api/ai/vibe-search`) translates prompts like *"cozy rainy-day mystery"* into clean Google Books queries, verifies real editions, and guarantees populated shelves via broad-genre fallback when fewer than 6 editions match.
- Spoiler-free **Jawa Book Insights** (`GET`/`POST /api/ai/book-insights`) generate a hook, best-for audience list, vibe tags, pacing note, and similar-book queries, backed by a shared Firestore `bookInsights/{bookId}` cache for zero-token reuse.
- Automatic **3-tier AI cascade** (**Groq** -> **OpenRouter** -> **Cloudflare Workers AI**) with per-provider cooldowns (60s on HTTP 429, 5m on auth/billing errors), 12s request timeouts, strict JSON parsing, and an in-memory LRU cache (300 entries).

### Zero-"Image Not Available" Cover Pipeline
- Server-side `strictQuality` over-fetching filters out editions missing valid artwork or real authors.
- `BookCover` (`components/BookUI/BookCover.tsx`) upgrades Google Books cover URLs safely, checks rendered dimensions (`< 80px` placeholder detection), automatically falls back to **Open Library Covers** by ISBN-13/ISBN-10, and finally renders a deterministic **Bespoke Cloth Hardcover** in six muted literary palettes.

### Cloud-Synced Reading Tracker, Shelves, and Schedule
- Real-time Cloud Firestore synchronization (`onSnapshot` in `hooks/useReaderStore.ts`) across devices when signed in with Email/Password or Google OAuth.
- Unified bookshelves (`reading`, `want-to-read`, `finished`), custom cloud bookshelves, and synced favourites.
- Page progress tracking with live completion percentage and automatic finish-date estimation based on your daily pace.
- Weekly Sun-Sat reading session logger (`/schedule`) tracking daily goals (pages or minutes), current day streak, longest day streak, and weekly streaks, plus per-book margin notes and saved quotes.

### Warm Fig and Plum Light/Dark Mode
- CSS custom properties (`styles/globals.css` and `theme/editorialTheme.ts`) power instant, flash-free switching between **Warm Fig and Plum** (light) and **Deep Aubergine** (dark).

### Security and Rate Limiting
- Server-side sliding-window rate limiter (`lib/rateLimit.ts`) with verified Firebase Bearer ID token lookup for higher signed-in daily quotas:
  - `vibe-search`: 3 requests/minute burst; 15/day (guest) or 25/day (signed-in).
  - `book-insights`: 5 requests/minute burst; 30/day (guest) or 50/day (signed-in); shared cache hits consume zero quota.
- Strict 16KB JSON payload limits, 240-character AI prompt caps, control-character stripping, and `sanitizeBookHtml()` stripping `<script>`, `<iframe>`, `<object>`, `<embed>`, `<svg>`, and `javascript:` URIs.
- Hardened HTTP response headers in `next.config.js` (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, and `poweredByHeader: false`).

---

## Architecture and Diagrams

### System Architecture

![Bookify System Architecture](./assets/system-architecture.svg)

<details>
<summary>View editable Mermaid diagram (System Architecture)</summary>

```mermaid
flowchart TB
    Reader(["Reader Browser<br/>Desktop · Tablet · Mobile"])

    subgraph Frontend["Frontend Layer (Next.js 14 Pages Router)"]
        direction LR
        Pages["Pages & Editorial UI<br/>Home · Explore · Trending · Book Detail · Schedule · Bookshelves"]
        Design["Chakra UI 2.8 + CSS Tokens<br/>Warm Fig & Plum Light / Deep Aubergine Dark"]
        Motion["Framer Motion + Mascots<br/>Bookify Owl · Jawa · Quick Preview Drawer"]
        Store["useReaderStore & aiClient<br/>Real-time Firestore Hooks · Client Memory Cache"]
    end

    subgraph ApiSecurity["API & Security Layer (Next.js API Routes)"]
        direction LR
        Guards["Input Validation & HTML Sanitizer<br/>16KB Limit · 240-Char Cap · sanitizeBookHtml"]
        RateLimit["Sliding-Window Rate Limiter<br/>IP / Verified Firebase ID Token Quotas"]
        BookRoutes["Catalog API Routes<br/>/api/books/discover · search · details · volumes"]
        AiRoutes["AI API Routes + LRU Cache<br/>/api/ai/vibe-search · /api/ai/book-insights"]
    end

    subgraph DataAuth["Data & Auth Layer (Firebase)"]
        direction LR
        Auth["Firebase Authentication<br/>Email/Password · Google OAuth"]
        Firestore["Cloud Firestore (onSnapshot + Rules)<br/>users/{uid}/library · readingLog · bookshelves<br/>Shared bookInsights/{bookId} Cache"]
    end

    subgraph ExternalServices["External Services"]
        direction TB
        subgraph CatalogExt["Book Catalog & Cover Fallback"]
            GBooks["Google Books API v1<br/>Strict Cover & Author Filtering"]
            OpenLib["Open Library Covers API<br/>ISBN-13 / ISBN-10 Cover Fallback"]
        end
        subgraph AiCascade["3-Tier AI Provider Cascade"]
            Groq["Tier 1: Groq<br/>gpt-oss-120b · qwen3.8-27b · gpt-oss-20b"]
            OpenRouter["Tier 2: OpenRouter<br/>openrouter/free"]
            Cloudflare["Tier 3: Cloudflare Workers AI<br/>@cf/openai/gpt-oss-120b · gpt-oss-20b"]
            Groq -.->|"429 / 5xx / Timeout"| OpenRouter
            OpenRouter -.->|"Fallback"| Cloudflare
        end
    end

    Reader --> Pages
    Pages --> Design
    Pages --> Motion
    Pages --> Store

    Pages -->|"Catalog & AI Requests"| Guards
    Store -->|"Sign-In & ID Token"| Auth
    Store <-->|"Real-Time Sync & Shared Cache"| Firestore

    Guards --> RateLimit
    Guards --> BookRoutes
    RateLimit -->|"Verify Bearer Token"| Auth
    RateLimit --> AiRoutes

    BookRoutes --> GBooks
    Pages -.->|"Broken / Missing Cover Fallback"| OpenLib
    AiRoutes <-->|"Shared Insights Read"| Firestore
    AiRoutes --> Groq
    AiRoutes -->|"Verify Suggested Editions"| GBooks
```

</details>

### Use Case Diagram

![Bookify Use Case Diagram](./assets/use-case-diagram.svg)

<details>
<summary>View editable Mermaid diagram (Use Case Diagram)</summary>

```mermaid
flowchart LR
    Guest(["Guest Reader"])
    SignedIn(["Signed-In Reader"])

    subgraph SystemBoundary["System Boundary: Bookify Platform"]
        subgraph GuestScope["Public Discovery (No Sign-In Required)"]
            UC1(["Browse Editorial Home & Trending"])
            UC2(["Search & Filter Book Catalog"])
            UC3(["Open Quick Preview Drawer"])
            UC4(["Read Free Google Books Samples"])
            UC5(["Ask Jawa AI Mood Search & Insights"])
            UC6(["Toggle Light / Dark Editorial Mode"])
        end

        subgraph AuthScope["Cloud-Synced Reader Library (Firebase Auth)"]
            UC7(["Sign In via Email or Google OAuth"])
            UC8(["Manage Bookshelves: Reading, Want to Read, Finished"])
            UC9(["Create Custom Bookshelves & Toggle Favourites"])
            UC10(["Track Page Progress & Finish-Date Estimator"])
            UC11(["Log Sun-Sat Reading Schedule & Streaks"])
            UC12(["Save Per-Book Quotes & Margin Notes"])
        end
    end

    GBooksExt(["Google Books &<br/>Open Library"])
    AiExt(["3-Tier AI Cascade<br/>Groq · OpenRouter · Cloudflare"])
    FirebaseExt(["Firebase Auth &<br/>Cloud Firestore"])

    Guest --> UC1
    Guest --> UC2
    Guest --> UC3
    Guest --> UC4
    Guest --> UC5
    Guest --> UC6
    Guest -.->|"Upgrade Session"| UC7

    SignedIn -.->|"Inherits All Guest Actions"| Guest
    SignedIn --> UC7
    SignedIn --> UC8
    SignedIn --> UC9
    SignedIn --> UC10
    SignedIn --> UC11
    SignedIn --> UC12

    UC1 --> GBooksExt
    UC2 --> GBooksExt
    UC3 -.->|"include"| UC4
    UC5 --> AiExt
    UC5 --> GBooksExt
    UC7 --> FirebaseExt
    UC8 --> FirebaseExt
    UC9 --> FirebaseExt
    UC10 --> FirebaseExt
    UC11 --> FirebaseExt
    UC12 --> FirebaseExt
```

</details>

### Jawa AI Curation and Fallback Sequence

![Bookify Jawa AI Curation and Fallback Pipeline](./assets/jawa-ai-pipeline.svg)

<details>
<summary>View editable Mermaid diagram (Jawa AI Fallback Sequence)</summary>

```mermaid
sequenceDiagram
    autonumber
    actor User as Reader
    participant UI as Next.js UI (/explore)
    participant API as POST /api/ai/vibe-search
    participant RL as Rate Limiter & Auth Check
    participant Cache as Server LRU Cache (6h)
    participant Groq as Tier 1 (Groq)
    participant OR as Tier 2 (OpenRouter)
    participant CF as Tier 3 (Cloudflare AI)
    participant GB as Google Books API v1

    User->>UI: Enter reading mood prompt
    UI->>API: POST { prompt, langRestrict } + optional Bearer token
    API->>API: Validate JSON body (<=16KB) & prompt (<=240 chars)
    API->>RL: Check burst (3/min) & daily quota (15 guest / 25 auth)

    alt Quota exceeded
        RL-->>API: Blocked + Retry-After seconds
        API-->>UI: HTTP 429 ("Uttini! The Sandcrawler needs a breather.")
        UI-->>User: Show Jawa cooldown message
    else Request allowed
        API->>Cache: Lookup normalized vibe key
        alt Cache hit
            Cache-->>API: Cached { curatorNote, queries, fallbackGenre }
        else Cache miss
            API->>Groq: Request JSON (gpt-oss-120b -> qwen3.8-27b -> gpt-oss-20b)
            alt Groq succeeds with valid JSON
                Groq-->>API: Structured queries & curator note
            else Groq 429 / 5xx / timeout (12s) / invalid JSON
                Groq-->>API: Failover (provider enters cooldown)
                API->>OR: Fallback request (openrouter/free)
                alt OpenRouter succeeds
                    OR-->>API: Structured queries & curator note
                else OpenRouter unavailable
                    OR-->>API: Failover (provider enters cooldown)
                    API->>CF: Final fallback (@cf/openai/gpt-oss-120b -> gpt-oss-20b)
                    CF-->>API: Structured queries & curator note
                end
            end
            API->>Cache: Store AI output (6h TTL)
        end

        API->>GB: Parallel search per query (strictQuality cover & author filter)
        GB-->>API: Verified book editions
        opt Fewer than 6 verified books returned
            API->>GB: Broad-genre fallback queries
            GB-->>API: Additional verified editions
        end

        API-->>UI: HTTP 200 { curatorNote, queries, books, provider, model }
        UI-->>User: Render staggered Framer Motion book cards
    end
```

</details>

---

## Firestore Data Model

All personal reader state lives in Cloud Firestore under `users/{uid}` and synchronizes in real time via `onSnapshot`. Shared AI book insights live in a top-level cache collection.

```text
firestore/
├── users/{uid}                         # Profile & reading goals (dailyPageGoal, weeklyTargetDays, goalType)
│   ├── library/{bookId}                # Unified book record: shelf, isFavourite, currentPage, totalPages, notes[]
│   ├── readingLog/{YYYY-MM-DD}         # Daily reading session completion (completed, pagesLogged, minutesLogged)
│   └── bookshelves/{shelfId}           # Custom user-created bookshelves (name, description, bookCount)
│       └── books/{bookId}              # Books assigned to a custom bookshelf
└── bookInsights/{bookId}               # Shared Jawa AI book insights cache (hook, bestFor, vibes, pacing, similarQueries)
```

### Security Rules Summary (`firestore.rules`)

| Collection Path | Read Access | Write Access | Validation Guards |
| :--- | :--- | :--- | :--- |
| `users/{uid}` | Owner only | Owner create/update/delete | Max 20 fields; bounded string lengths and goal ranges (`1..2000` pages, `1..7` weekly days) |
| `users/{uid}/library/{bookId}` | Owner only | Owner create/update/delete | Allowed shelves (`reading`, `want-to-read`, `finished`), page bounds (`0..50000`), max 100 notes |
| `users/{uid}/readingLog/{dateKey}` | Owner only | Owner create/update/delete | Enforces `YYYY-MM-DD` document IDs, max 8 fields, bounded pages/minutes |
| `users/{uid}/bookshelves/{shelfId}` | Owner only | Owner create/update/delete | Required non-empty `name` (`<= 120` chars), bounded metadata and nested `books/{bookId}` |
| `bookInsights/{bookId}` | Public (`true`) | Authenticated create-only (`update`/`delete` denied) | Strict key allowlist, validated `bookId` pattern, bounded hook and array sizes |
| `/{document=**}` | Denied | Denied | Catch-all default deny rule |

---

## Getting Started

### Prerequisites

- **Node.js 18+** and **npm**
- A **Firebase** project with **Authentication** (Email/Password and Google provider) and **Cloud Firestore** enabled
- At least one AI provider key (**Groq** recommended as primary, plus **OpenRouter** and **Cloudflare Workers AI** for automatic fallback)
- A **Google Books API** key

### 1. Clone and Install

```bash
git clone https://github.com/zanceballos/books-tailwind-nextjs.git
cd books-tailwind-nextjs
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local` and fill in your credentials:

```bash
cp .env.example .env.local
```

```env
# Public Site URL (used for OpenRouter HTTP-Referer header)
NEXT_PUBLIC_SITE_URL=http://localhost:3000

# Multi-Provider AI Client (cascades Groq -> OpenRouter -> Cloudflare Workers AI)
# Tier 1: Primary (Groq)
GROQ_API_KEY=your_groq_api_key

# Tier 2: Fallback 1 (OpenRouter free router)
OPENROUTER_API_KEY=your_openrouter_api_key

# Tier 3: Fallback 2 (Cloudflare Workers AI)
CLOUDFLARE_ACCOUNT_ID=your_cloudflare_account_id
CLOUDFLARE_API_TOKEN=your_cloudflare_api_token

# Optional: override provider priority (default: groq,openrouter,cloudflare)
# AI_PROVIDER_ORDER=groq,openrouter,cloudflare

# Google Books API
GOOGLE_BOOKS_API_KEY=your_google_books_api_key

# Firebase (Authentication & Cloud Firestore)
NEXT_PUBLIC_FIREBASE_API_KEY=your_firebase_api_key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
NEXT_PUBLIC_FIREBASE_APP_ID=your_app_id
```

### 3. Run Locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Build the production application |
| `npm run start` | Run the compiled production server |
| `npm run lint` | Run ESLint via `next lint` |

---

## Deployment Checklist

1. **Set Environment Variables (Netlify or Vercel):** Add every variable from `.env.local` in your hosting dashboard, setting `NEXT_PUBLIC_SITE_URL` to your production URL (for example, `https://bookify-owl.netlify.app`). Keep `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, and `GOOGLE_BOOKS_API_KEY` as server-side secrets.
2. **Deploy Firestore Security Rules:** Publish `firestore.rules` to your Firebase project so owner-scoped library collections and write-once `bookInsights` caching are enforced in production:
   ```bash
   firebase deploy --only firestore:rules
   ```
3. **Authorize Production Domain in Firebase Auth:** In the Firebase Console, go to **Authentication -> Settings -> Authorized domains** and add your production hostname (and any custom preview domains) so Google OAuth sign-in succeeds.
4. **Verify Smoke Tests:** Test guest mood search (`/explore?mode=vibe`), Quick Preview Drawer sample links, Google sign-in, shelf persistence across reloads, and Light/Dark theme switching.

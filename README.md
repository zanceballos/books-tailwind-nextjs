# JawaShelf (v2.0.3)

A calm, editorial book discovery and cloud-synced reading tracker powered by Next.js, Firebase, Google Books, and a 3-tier resilient AI cascade.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-jawashelf.netlify.app-6D3B63?style=for-the-badge&logo=netlify&logoColor=white)](https://jawashelf.netlify.app/)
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
  - [AI Reading Companion & Fallback Sequence](#ai-reading-companion--fallback-sequence)
- [Firestore Data Model](#firestore-data-model)
- [Getting Started](#getting-started)
- [Deployment Checklist](#deployment-checklist)

---

## Overview and Mascots

JawaShelf reimagines online book discovery as a quiet reading room instead of a cluttered storefront. Built with Next.js (Pages Router), TypeScript, Chakra UI, and Framer Motion, it pairs literary typography (`Fraunces`, `Literata`, and `Plus Jakarta Sans`) with a custom **Warm Fig and Plum** light palette and a flash-free **Deep Aubergine** dark mode.

Two original animated SVG mascots guide the experience (both honoring `prefers-reduced-motion` via hydration-safe hooks):

- **JawaShelf Owl (`components/mascots/BookifyOwl.tsx`):** The calm library custodian appearing in the sidebar emblem, authentication views, reading schedule, and empty shelf states (`idle`, `searching`, `success`, `empty`, `error`).
- **Jawa (`components/mascots/JawaMascot.tsx`):** The playful AI archivist powering mood search, cross-media discovery, spoiler-free recaps, match badges, shelf vibe checks, and friendly `"Uttini!"` rate-limit states (`idle`, `searching`, `excited`, `success`, `confused`, `empty`, `error`, `rate_limited`).

---

## Key Features

### Editorial Discovery, Recency-First Search & Quick Preview
- Curated home rails, `/trending` shelves, and `/explore` filtering by subject, author, language, sort order, and free sample availability.
- **Recency-first discovery** (`lib/googleBooks.ts`, `pages/api/books/discover.ts`) defaults to `orderBy=newest` for general browsing and falls back to `orderBy=relevance` when upstream returns 0 items for quoted `inauthor:`/`isbn:` searches, preserving local publication-date sorting.
- Responsive **Quick Preview Drawer** (`components/BookUI/QuickPreviewDrawer.tsx`) with synopsis expansion, reading-time estimates, direct Google Books sample links, compact match badge, and one-click shelf actions (with portaled `BookQuickActions` popovers to prevent mobile clipping).

### AI Reading Companion (`pages/api/ai/companion.ts`, `lib/aiCache.ts`)
- **Spoiler-Safe "Previously On…" Recap (`mode: "recap"`):**
  - On-demand **"Jawa, catch me up"** button inside `CurrentlyReadingCard.tsx` and `ReadingTrackerNotes.tsx` (never auto-fires on page load).
  - Caches under `aiCache/recap_${volumeId}_${progressBucket}` with progress rounded **down** to the nearest `25%` (`0 | 25 | 50 | 75 | 100`) while displaying the reader's exact `p. X · Y%` (or `p. X` when total pages is unknown).
  - Capped at ≤ 45 words, strictly spoiler-safe, gracefully noting uncertainty rather than inventing twists.
- **"Why You'll Like This" Match Explanation (`mode: "match"`):**
  - Caches under `aiCache/match_${volumeId}_${userTasteHash}` (short SHA-256 hash of up to 3 favourite/finished IDs).
  - Surfaced on `EditorialBookDetail.tsx` and `QuickPreviewDrawer.tsx` with zero-token cached reads on mount and an on-demand **Check Match** trigger.
  - Returns 1 crisp sentence + a 2-word mood badge (< 30 words total), falling back deterministically to `buildDeterministicMatchExplanation` in `lib/recommendations.ts` on `429`/upstream error.
- **Shelf "Vibe Check" & Gap Analysis (`mode: "vibe"`):**
  - Caches under `users/${uid}/insights/shelfVibe` (owner-only Firestore doc, invalidated by **Refresh** or `shelfHash` changes when books are added/removed).
  - Reads only existing titles, authors, and categories from `useReaderStore` (**zero Google Books API quota**).
  - Surfaced in `MyLibraryView.tsx` (`/bookshelves` and `/favourites`) with a 2-sentence reading profile (≤ 58 words), mood tags, and 1–2 suggested custom shelves with one-click **Create Shelf** buttons.
- **Cross-Media Seed Search (`/explore?mode=vibe`, `POST /api/ai/vibe-search`):**
  - Translates moods and cross-media references (movies, anime, games, or songs such as *"Clair Obscur: Expedition 33"* or *"Interstellar"*) into clean Google Books search phrases and verifies real editions with broad-genre fallback when fewer than 6 editions match.
- **AI Guardrails & Capability Transparency:**
  - All mascot messages stay under ~60 words on mobile.
  - `SourceTransparencyPill` (`components/ui/SourceTransparencyPill.tsx`) marks the active source (`"Live catalog"`, `"Your Firestore shelf"`, `"AI summary / cached"`, or `"AI summary"`).
  - Consistent **`"Uttini!"`** + `JawaMascot` `mood="rate_limited"` cooldown UX on HTTP `429`.

### Zero-"Image Not Available" Cover Pipeline
- Server-side `strictQuality` over-fetching filters out editions missing valid artwork or real authors.
- `BookCover` (`components/BookUI/BookCover.tsx`) upgrades Google Books artwork safely, detects `< 80px` placeholders, falls back to **Open Library Covers** by ISBN-13/ISBN-10, and finally renders a bespoke cloth hardcover in six muted literary palettes.

### Cloud-Synced Reading Tracker, Hydration Hygiene & SEO
- Real-time Cloud Firestore synchronization (`onSnapshot` in `hooks/useReaderStore.ts`) across devices for Email/Password and Google OAuth sessions.
- Strict **sign-out and account-switch hygiene**: unsubscribes all listeners, guards callbacks with isolated generation refs (`listenerGenRef`, `customShelvesGenRef`), and clears all user-scoped state on sign-out or UID switch.
- Domain hydration status pills (`SyncStatusPill`) surface syncing, stale, or quota/permission-paused states with a one-click **Retry sync** action.
- Unified bookshelves (`reading`, `want-to-read`, `finished`), custom cloud shelves, synced favourites, page progress with finish-date estimation, Sun–Sat reading streak logger (`/schedule`), and per-book quotes & margin notes.
- SEO infrastructure via `components/Global/SeoHead.tsx` (canonical URLs, Open Graph, Book JSON-LD structured data), `public/robots.txt`, and dynamic `pages/sitemap.xml.ts`.

### Quota, Caching & Security Hardening
- **3-tier AI cascade** (`lib/ai.ts`): **Groq** → **OpenRouter** → **Cloudflare Workers AI** with per-provider cooldowns (60s on `429`, 5m on auth/billing), 12s timeouts, strict JSON validation, and bounded in-memory LRU caching.
- **Dual-layer companion cache** (`lib/aiCache.ts`): bounded server LRU `Map` (300 entries, 24h TTL) + Firestore REST persistence (no Admin SDK required; gracefully degrades to in-memory cache when unconfigured).
- **Sliding-window rate limiter** (`lib/rateLimit.ts`) with verified Firebase Bearer ID token lookup (10m cache) for higher signed-in daily quotas:
  - `vibe-search`: 3/min burst; 15/day guest, 25/day signed-in.
  - `book-insights`: 5/min burst; 30/day guest, 50/day signed-in.
  - `companion`: 5/min burst; 30/day guest, 50/day signed-in (zero quota on cache hits and `cacheOnly` probes).
- **API safety:** upstream `400`/`401`/`403`/`404`/`429` status passthrough (no `502` masking), `AbortController` timeouts, `Cache-Control: no-store` on **all** non-200 responses, `private, max-age=300` on user-scoped `vibe` responses, 16KB–32KB JSON body limits, and `sanitizeBookHtml()`.
- Security headers configured in `next.config.js` (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `poweredByHeader: false`).

---

## Architecture and Diagrams

Standalone editable Mermaid sources and rendered snapshots live in `docs/diagrams/`:

- `docs/diagrams/system-architecture.mmd` (`.svg` / `.tldr`)
- `docs/diagrams/entity-access-map.mmd` (`.svg` / `.tldr`)
- `docs/diagrams/state-machine-lifecycle.mmd` (`.svg` / `.tldr`)
- `docs/diagrams/screen-ui-dialog-map.mmd` (`.svg` / `.tldr`)

### System Architecture

![JawaShelf v2.0.3 System Architecture](./assets/system-architecture.svg)

<details>
<summary>View editable Mermaid diagram (System Architecture)</summary>

```mermaid
flowchart TB
    Reader(["Reader Browser<br/>Desktop · Tablet · Mobile"])

    subgraph Frontend["Frontend Layer (Next.js 14 Pages Router)"]
        direction LR
        Pages["Pages & Editorial UI<br/>/, /trending, /explore, /books/details/[bookid], /bookshelves, /favourites, /schedule"]
        CompanionUI["AI Companion UI<br/>JawaRecapControl · JawaMatchCard · ShelfVibeCheckCard · SourceTransparencyPill"]
        Mascots["Mascots & Motion<br/>BookifyOwl · JawaMascot · QuickPreviewDrawer · prefers-reduced-motion"]
        Store["useReaderStore & aiClient<br/>onSnapshot Sync · Sign-Out Hygiene · Client Cache"]
    end

    subgraph ApiSecurity["API & Security Layer (Next.js API Routes)"]
        direction LR
        Guards["Validation & Sanitizer<br/>lib/rateLimit.ts · sanitizeBookHtml · no-store on Errors"]
        BookRoutes["Catalog APIs<br/>/api/books/discover · search · details · volumes"]
        AiRoutes["AI APIs<br/>/api/ai/companion · book-insights · vibe-search"]
    end

    subgraph DataCache["Data, Auth & Cache Layer"]
        direction LR
        Auth["Firebase Auth<br/>Email/Password · Google OAuth"]
        Firestore["Cloud Firestore<br/>users/{uid}/** · bookInsights · aiCache · users/{uid}/insights/shelfVibe"]
        AiCache["lib/aiCache.ts + Server LRU<br/>In-Memory Map + Firestore REST"]
        Reco["lib/recommendations.ts<br/>0-Quota Ranker & Match Fallback"]
    end

    subgraph External["External Services"]
        direction LR
        GBooks["Google Books API v1<br/>8s Timeout · Status Passthrough"]
        OpenLib["Open Library Covers<br/>ISBN-13/10 Fallback"]
        AiCascade["3-Tier AI Cascade (lib/ai.ts)<br/>Groq → OpenRouter → Cloudflare Workers AI"]
    end

    Reader --> Pages
    Pages --> CompanionUI
    Pages --> Mascots
    Pages --> Store

    Pages --> Guards
    CompanionUI -->|"POST + Optional Bearer Token"| Guards
    Store --> Auth
    Store <-->|"onSnapshot + Rules"| Firestore

    Guards --> BookRoutes
    Guards --> AiRoutes
    Guards -.->|"Verify ID Token"| Auth

    BookRoutes --> GBooks
    Pages -.->|"Cover Fallback"| OpenLib
    AiRoutes <--> AiCache
    AiCache <-->|"REST Read/Write"| Firestore
    AiRoutes --> Reco
    AiRoutes --> AiCascade
    AiRoutes -->|"Verify Editions"| GBooks
```

</details>

### Use Case Diagram

![JawaShelf v2.0.3 Use Case Diagram](./assets/use-case-diagram.svg)

<details>
<summary>View editable Mermaid diagram (Use Case Diagram)</summary>

```mermaid
flowchart LR
    Guest(["Guest Reader"])
    SignedIn(["Signed-In Reader"])

    subgraph SystemBoundary["System Boundary: JawaShelf Platform"]
        subgraph GuestScope["Public Discovery (No Sign-In Required)"]
            UC1(["Browse Editorial Home & Trending"])
            UC2(["Search Catalog & Quick Preview"])
            UC3(["Ask Jawa Mood & Cross-Media Search"])
            UC4(["Toggle Light / Dark Editorial Mode"])
            UC5(["Read Free Google Books Samples"])
            UC6(["Recap, Match & Spoiler-Free Insights"])
        end

        subgraph AuthScope["Cloud-Synced Reader Library (Firebase Auth)"]
            UC7(["Sign In via Email or Google OAuth"])
            UC8(["Manage Bookshelves & Favourites"])
            UC9(["Track Progress & Weekly Schedule"])
            UC10(["Run Shelf Vibe Check & Create Shelf"])
            UC11(["Save Margin Notes & Quotes"])
            UC12(["Sync Real-Time Reading Logs"])
        end
    end

    GBooksExt(["Google Books & Open Library"])
    AiExt(["3-Tier AI Cascade"])
    FirebaseExt(["Firebase Auth & Firestore"])

    Guest --> UC1 & UC2 & UC3 & UC4 & UC5 & UC6
    SignedIn -.->|"Inherits Guest"| Guest
    SignedIn --> UC7 & UC8 & UC9 & UC10 & UC11 & UC12
    UC2 & UC3 --> GBooksExt
    UC3 & UC6 & UC10 --> AiExt
    UC7 & UC8 & UC9 & UC10 & UC11 & UC12 --> FirebaseExt
```

</details>

### AI Reading Companion & Fallback Sequence

![JawaShelf v2.0.3 Jawa AI Companion and Fallback Pipeline](./assets/jawa-ai-pipeline.svg)

<details>
<summary>View editable Mermaid diagram (AI Companion & Fallback Sequence)</summary>

```mermaid
sequenceDiagram
    autonumber
    actor User as Reader
    participant UI as Card / Drawer / Library UI
    participant API as POST /api/ai/companion
    participant Cache as lib/aiCache.ts (LRU + Firestore REST)
    participant RL as lib/rateLimit.ts
    participant AI as lib/ai.ts (Groq → OpenRouter → CF)

    User->>UI: Click "Jawa, catch me up" / "Check Match" / "Run Vibe Check"
    UI->>API: POST { mode, metadata, progress / tasteBooks / shelfBooks } + Bearer token
    API->>Cache: Lookup deterministic key (recap_id_bucket / match_id_hash / users/uid/insights/shelfVibe)

    alt Cache hit (and shelfHash matches)
        Cache-->>API: Cached insight
        API-->>UI: 200 { text, badge/tags/suggestedShelves, cached: true }
    else Cache miss
        API->>RL: Check companion quota (5/min · 30 guest / 50 auth)
        alt Rate limited (429)
            RL-->>API: Blocked + Retry-After
            API-->>UI: 429 (Cache-Control: no-store) + deterministic fallback
            UI-->>User: JawaMascot mood="rate_limited" ("Uttini!") + fallback note
        else Allowed
            API->>AI: Generate strict capped JSON
            alt Provider succeeds
                AI-->>API: Validated text + optional badge / tags / suggestedShelves
                API->>Cache: Store in LRU Map + best-effort Firestore REST
                API-->>UI: 200 { text, cached: false, fallback: false }
            else Upstream unavailable / missing keys
                API-->>UI: 503 (Cache-Control: no-store) + deterministic fallback
            end
        end
    end
```

</details>

---

## Firestore Data Model

```text
firestore/
├── users/{uid}                         # Profile & reading goals (dailyTarget, weeklyTargetDays, goalType)
│   ├── library/{bookId}                # Unified book record: shelf, isFavourite, currentPage, totalPages, notes[]
│   ├── readingLog/{YYYY-MM-DD}         # Daily reading session logs (completed, pagesLogged, minutesLogged)
│   ├── insights/shelfVibe              # Per-user Shelf Vibe Check cache (text, tags, suggestedShelves, shelfHash)
│   ├── bookshelves/{shelfId}           # Custom user-created bookshelves (name, description, bookCount)
│   │   └── books/{bookId}              # Books assigned to a custom bookshelf
│   └── favourites/{favId}              # Legacy compatibility collection (auto-cleaned on unfavourite)
├── bookInsights/{bookId}               # Shared Jawa AI literary notes cache (write-once immutable)
└── aiCache/{cacheId}                   # Shared AI companion cache: recap_{id}_{bucket} & match_{id}_{tasteHash}
```

### Security Rules Summary (`firestore.rules`)

| Collection Path | Read Access | Write Access | Validation Guards |
| :--- | :--- | :--- | :--- |
| `users/{uid}` | Owner only | Owner R/C/U/D | Max 20 fields; bounded strings and goal ranges (`1..2000`, `1..7`) |
| `users/{uid}/library/{bookId}` | Owner only | Owner R/C/U/D | Allowed shelves, page bounds (`0..50000`), max 100 notes |
| `users/{uid}/readingLog/{dateKey}` | Owner only | Owner R/C/U/D | Enforces `YYYY-MM-DD` IDs, max 8 fields, bounded pages/minutes |
| `users/{uid}/insights/shelfVibe` | Owner only | Owner C/U/D | `isValidAiCacheDoc` allowlist (`mode`, `text`, `tags`, `badge`, `suggestedShelves`, `shelfHash`, `progressBucket`, `updatedAt`) |
| `users/{uid}/bookshelves/{shelfId}` | Owner only | Owner R/C/U/D | Required `name` (`<= 120` chars), bounded nested `books/{bookId}` |
| `bookInsights/{bookId}` | Public (`true`) | Auth create-only | Strict key allowlist, validated `bookId` pattern |
| `aiCache/{cacheId}` | Public (`true`) | Auth create-only | Enforces `^(recap\|match)_[A-Za-z0-9_-]{1,100}$` + `isValidAiCacheDoc` |
| `/{document=**}` | Denied | Denied | Default deny catch-all |

---

## Getting Started

### Prerequisites

- **Node.js 18+** and **npm**
- A **Firebase** project with **Authentication** (Email/Password and Google provider) and **Cloud Firestore** enabled
- A **Google Books API** key
- At least one AI provider key (**Groq** recommended as primary, plus **OpenRouter** and **Cloudflare Workers AI** for automatic fallback)

### 1. Clone and Install

```bash
git clone https://github.com/zanceballos/books-tailwind-nextjs.git
cd books-tailwind-nextjs
npm install
```

### 2. Configure Environment Variables

Create `.env.local` with the required values (never commit real secrets):

```env
# Public Site URL (canonical URLs, sitemap.xml, OpenRouter HTTP-Referer)
NEXT_PUBLIC_SITE_URL=https://jawashelf.netlify.app

# Google Books API (server-only)
GOOGLE_BOOKS_API_KEY=your_google_books_api_key

# Multi-Provider AI Client (server-only; cascades Groq -> OpenRouter -> Cloudflare)
GROQ_API_KEY=your_groq_api_key
OPENROUTER_API_KEY=your_openrouter_api_key
CLOUDFLARE_ACCOUNT_ID=your_cloudflare_account_id
CLOUDFLARE_API_TOKEN=your_cloudflare_api_token
# Optional override:
# AI_PROVIDER_ORDER=groq,openrouter,cloudflare

# Firebase (Authentication & Cloud Firestore)
NEXT_PUBLIC_FIREBASE_API_KEY=your_firebase_api_key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your_project.firebasestorage.app
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
NEXT_PUBLIC_FIREBASE_APP_ID=your_app_id

# Optional: Firebase App Check (reCAPTCHA v3)
# NEXT_PUBLIC_RECAPTCHA_V3_SITE_KEY=your_recaptcha_site_key
```

### 3. Run Locally

```bash
npm run dev
```

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Build the production application |
| `npm run start` | Run the compiled production server |
| `npm run lint` | Run ESLint via `next lint` |
| `npx tsc --noEmit -p .` | Run TypeScript type checking |

---

## Deployment Checklist

1. **Set Environment Variables (Netlify or Vercel):** Configure all server-only secrets (`GOOGLE_BOOKS_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`) and public Firebase/site variables (`NEXT_PUBLIC_SITE_URL=https://jawashelf.netlify.app`).
2. **Deploy Firestore Security Rules:** Publish `firestore.rules` so `users/{uid}`, `bookInsights`, `aiCache`, and `users/{uid}/insights/shelfVibe` rules are live:
   ```bash
   firebase deploy --only firestore:rules
   ```
3. **Authorize Production Domain in Firebase Auth:** Add `jawashelf.netlify.app` (and any preview domains) under **Authentication → Settings → Authorized domains**.
4. **Verify Smoke Tests:** Test `/explore?mode=vibe` with a cross-media seed, **"Jawa, catch me up"** on home & book details, **"Why You'll Like This"** on details & Quick Preview Drawer, **Shelf Vibe Check** + **Create Shelf** on `/bookshelves`, sign-out/switch hygiene, and Light/Dark theme switching.

# FAMILY FOREST — Product Requirements Document
## Version 1.3 | Jambo AI Studio | 2026
### Target: AI Coding Agent — React Native (Expo) iOS + Android

---

> **Changelog v1.2 → v1.3**
> All 15 production hardening suggestions adopted in full:
> (1) 2-server architecture with Hetzner VPC private network
> (2) Hard generation limits (1 audio + 1 video/month/user) with DB enforcement
> (3) Async story processing_status column — prevents incomplete stories in chat/search
> (4) Redis-based rate limiting on all endpoints
> (5) Auth hardening — OTP lockout + session binding
> (6) Payment reliability — idempotency keys, retry logic, reconciliation worker, grace period
> (7) Socket.io Redis adapter + Nginx ip_hash sticky sessions
> (8) pgvector weekly reindex + query guard + token truncation
> (9) Observability stack — pino + Sentry + Prometheus + Grafana
> (10) BullMQ concurrency limits + paid user priority queues
> (11) MinIO server-side MIME + size validation + upload rate limiting
> (12) Zod input validation on all API endpoints
> (13) Job failure handling — try/catch + 3 retries with exponential backoff
> (14) Encrypted remote backups (secondary Hetzner volume)
> (15) Soft delete (deleted_at) on stories + trees + version field for optimistic locking

---

## TABLE OF CONTENTS

1. [Product Overview](#1-product-overview)
2. [Infrastructure Architecture](#2-infrastructure-architecture)
3. [Design System](#3-design-system)
4. [Tree Symbolism System](#4-tree-symbolism-system)
5. [User Roles & Permissions](#5-user-roles--permissions)
6. [Authentication & Onboarding](#6-authentication--onboarding)
7. [Core Data Models](#7-core-data-models)
8. [Navigation & Screen Map](#8-navigation--screen-map)
9. [Screen Specifications](#9-screen-specifications)
10. [AI Integration](#10-ai-integration)
11. [Gamification & Streak System](#11-gamification--streak-system)
12. [Content Generation System](#12-content-generation-system)
13. [Payments & Subscription](#13-payments--subscription)
14. [Push Notifications](#14-push-notifications)
15. [PostgreSQL Schema](#15-postgresql-schema)
16. [Backend API Reference](#16-backend-api-reference)
17. [Rate Limiting](#17-rate-limiting)
18. [File Storage Architecture](#18-file-storage-architecture)
19. [Observability](#19-observability)
20. [Environment Variables](#20-environment-variables)
21. [Server Configuration](#21-server-configuration)
22. [Project Structure](#22-project-structure)
23. [V1.3 Scope & Out of Scope](#23-v13-scope--out-of-scope)
24. [Agent Build Order](#24-agent-build-order)
25. [80/20 Build Time Analysis](#25-8020-build-time-analysis)

---

## 1. PRODUCT OVERVIEW

### What is Family Forest?

Family Forest is a mobile app that lets users capture, preserve, and experience the life stories of people they love — visualised as a living, growing tree. The more stories added, the bigger and richer the tree grows.

### Core Value Proposition

> *"Capture your aging parent's story in their own words. We store it for you. If they pass away, we use technology to make them come alive again."*

**Tagline:** *"Cryogenics for Stories. Because stories — unlike cells — are immortal."*

### Story Modes

| Mode | Description |
|---|---|
| Autobiography | User captures their own story |
| Biography | User captures someone else's (e.g. a parent) |
| Family Forest | Multiple linked trees for a whole family |

### Six Growth Stages

| Stage | Stories | Visual |
|---|---|---|
| Seed | 0 | Glowing orb in dark soil |
| Sprout | 1–5 | Tiny shoot, 2 leaves |
| Seedling | 6–15 | Knee-high sapling |
| Young Tree | 16–35 | Recognisable tree, sparse crown |
| Mature Tree | 36–70 | Full canopy, fruits appearing |
| Ancient Tree | 71+ | Massive, glowing landmark |

---

## 2. INFRASTRUCTURE ARCHITECTURE

### Two-Server Architecture (NEW in v1.3)

The system is split across two Hetzner dedicated servers connected via a private Hetzner VPC. The data layer is **never exposed to the public internet**.

```
┌─────────────────────────────────┐     Hetzner VPC      ┌─────────────────────────────────┐
│         SERVER A                │     Private Network   │         SERVER B                │
│         App Layer               │─────────────────────▶│         Data Layer              │
│                                 │   10.0.0.1 → 10.0.0.2│                                 │
│  ┌────────────┐ ┌─────────────┐ │                       │  ┌────────────────────────────┐ │
│  │  Nginx     │ │  Fastify    │ │                       │  │  PostgreSQL 16 + pgvector  │ │
│  │  :443/:80  │ │  API :3000  │ │                       │  │  :5432 (internal only)     │ │
│  └────────────┘ └─────────────┘ │                       │  └────────────────────────────┘ │
│  ┌────────────┐ ┌─────────────┐ │                       │  ┌────────────────────────────┐ │
│  │  Socket.io │ │  BullMQ     │ │                       │  │  Redis 7                   │ │
│  │  WS :3001  │ │  Workers    │ │                       │  │  :6379 (internal only)     │ │
│  └────────────┘ └─────────────┘ │                       │  └────────────────────────────┘ │
│                                 │                       │  ┌────────────────────────────┐ │
│  ┌────────────┐                 │                       │  │  MinIO                     │ │
│  │Prometheus  │                 │                       │  │  :9000 (internal only)     │ │
│  │ + Grafana  │                 │                       │  │  :9001 admin (internal)    │ │
│  └────────────┘                 │                       │  └────────────────────────────┘ │
└─────────────────────────────────┘                       └─────────────────────────────────┘
        │ Public :443                                               ▲
        ▼                                                           │
  Mobile Apps (iOS/Android)                               No public exposure
                                                          VPC only

External APIs (outbound from Server A):
  OpenAI    → GPT-4.1 nano/mini + Whisper + embeddings
  ElevenLabs → Audiobook TTS + voice cloning (V2)
  xAI Grok  → Aurora video generation
  NanoBanana2 → Image generation
  Daraja    → M-Pesa STK Push
  Stripe    → Card payments
  Africa's Talking → SMS OTP
  APNS + FCM → Push notifications
```

### Server Specifications

| | Server A (App) | Server B (Data) |
|---|---|---|
| **Model** | Hetzner AX52 | Hetzner AX102 |
| **CPU** | 8-core AMD | 24-core AMD |
| **RAM** | 64GB | 128GB |
| **Storage** | 512GB NVMe | 2TB NVMe |
| **OS** | Ubuntu 24.04 LTS | Ubuntu 24.04 LTS |
| **Public IP** | Yes (Nginx) | **No** (VPC only) |
| **Firewall** | 80, 443, 22 only | Internal ports only |

### Network Security Rules

```bash
# Server B — ufw rules (data layer)
ufw default deny incoming
ufw allow from 10.0.0.1 to any port 5432   # PostgreSQL from Server A only
ufw allow from 10.0.0.1 to any port 6379   # Redis from Server A only
ufw allow from 10.0.0.1 to any port 9000   # MinIO from Server A only
ufw allow from <your-ip> to any port 22    # SSH from admin IP only
ufw enable

# Server A — ufw rules (app layer)
ufw default deny incoming
ufw allow 80
ufw allow 443
ufw allow from <your-ip> to any port 22
ufw enable
```

### Technology Stack

| Layer | Technology |
|---|---|
| Mobile | React Native + Expo SDK 52 (managed) |
| Language | TypeScript 5.x throughout |
| API Server | Fastify 5.x |
| WebSocket | Socket.io 4.x + Redis Adapter |
| Database | PostgreSQL 16 + pgvector 0.7 |
| Cache / Queue | Redis 7 (sessions + BullMQ) |
| File Storage | MinIO (S3-compatible) |
| Background Jobs | BullMQ 5.x |
| Auth | Custom JWT RS256 + Redis refresh tokens |
| Reverse Proxy | Nginx 1.26 + Let's Encrypt |
| Containers | Docker + Docker Compose 26 |
| Input Validation | Zod (shared between client + server) |
| Logging | pino (Fastify native) |
| Error Tracking | Sentry |
| Metrics | Prometheus + Grafana |
| Tree Rendering | React Native Skia |
| Navigation | Expo Router 4 |
| State | Zustand 4 |
| Animations | React Native Reanimated 3 |

---

## 3. DESIGN SYSTEM

### Colour Palette — "Sunny Beach Day"

```typescript
export const C = {
  teal:       "#2A9D8F",   // Primary action, active states
  tealDark:   "#1E7A6E",   // Dark panels
  tealLight:  "#3DBFB0",   // Highlights
  sand:       "#E9C46A",   // Headlines, stat numbers
  orange:     "#F4A261",   // Secondary, voice recorder
  coral:      "#E76F51",   // CTAs, record active
  coralDark:  "#C45835",   // Pressed coral
  bgDeep:     "#1A3040",   // Deepest background
  bgMid:      "#1E3D50",   // Mid panels
  bgPanel:    "#253F52",   // Cards
  bgSurface:  "#2D4F64",   // Dividers
  cream:      "#FDF6E3",   // Primary text
  creamMuted: "#C8B89A",   // Bio, quotes
  muted:      "#5A8090",   // Disabled
  mutedLight: "#7AAABB",   // Captions
  white:      "#FFFFFF",
  charcoal:   "#264653",
};
```

### Typography

```typescript
export const FONTS = {
  display: "'Playfair Display', Georgia, serif",
  body:    "'Crimson Pro', Georgia, serif",
  ui:      "'DM Sans', system-ui, sans-serif",
};
```

### Glassmorphism Style

```typescript
export const glassStyle = {
  background:           "rgba(22,42,58,0.88)",
  backdropFilter:       "blur(28px)",
  WebkitBackdropFilter: "blur(28px)",
  border:               "1px solid rgba(61,191,176,0.18)",
  boxShadow:            "0 24px 64px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.06)",
};
```

### Key Animations

| Name | Usage | Spec |
|---|---|---|
| `breathe` | Tree idle | scale 1→1.025→1, 4s loop |
| `slideUp` | Modal entry | translateY 100%→0, cubic-bezier spring, 0.32s |
| `float` | Profile icons | translateY 0→-5px, 3s loop |
| `spin` | Avatar ring | rotate 0→360deg, 4s loop |
| `pop` | Success states | scale 0.5→1.15→1, 0.5s |
| `ringPulse` | Voice ripples | scale 1→1.5, opacity fade, 2s |
| `loading` | Progress bar | width 0→92%, 3s ease-forwards |
| `bounce` | Chat typing dots | translateY, staggered 0.15s |

---

## 4. TREE SYMBOLISM SYSTEM

### Positive Symbolism

| Tree Part | Archive Category (UI label) | Life Meaning |
|---|---|---|
| Roots | Childhood | Grounding — faith, culture, ancestry |
| Trunk | Career | Core pillars — work, marriage, beliefs |
| Bark | Community | Resilience — what they survived |
| Branches | Family | Service — family roles, mentorship |
| Leaves | Hobbies | Nourishment — friendships, travel, joy |
| Flowers | Legacy | Public reputation |
| Fruits | Legacy | Outcomes — children, businesses, impact |
| Crown | Wisdom | Highest achievement, final wisdom |

> **Rule:** Users never choose tree parts. The AI classifies every story automatically. Only `archive_category` (human labels) is shown in the UI.

### Shadow Symbolism (Owner-only)

| Visual | Meaning | `shadow_type` |
|---|---|---|
| Broken branch | Tragedy | `broken_branch` |
| Dry leaves | Illness, lost joy | `dry_leaves` |
| Diseased fruits | Addiction, toxic outcomes | `diseased_fruits` |
| Scarred bark | Trauma survived | `scarred_bark` |

Shadow stories are always hidden on public trees.

### Child Trees

Family members shown as smaller trees beside the main trunk. Size proportional to their story count. Tap → their tree or prompt to create one.

---

## 5. USER ROLES & PERMISSIONS

| Role | Permissions |
|---|---|
| Owner | Full CRUD, shadow states, avatar activation, privacy, billing |
| Contributor | Add stories + media + answer prompts. No delete, no shadow |
| Viewer | Read + play voice only |
| Public | Public trees only, no shadow content |

---

## 6. AUTHENTICATION & ONBOARDING

### Custom JWT Auth (Self-Hosted)

```
Access token:   JWT RS256, 15-minute expiry
Refresh token:  Opaque SHA-256 hash, 30-day expiry, stored in Redis
OTP:            6-digit, stored in Redis, 10-minute TTL
```

### OTP Hardening (NEW v1.3)

```typescript
// Redis OTP structure
interface OTPRecord {
  otp:        string;    // bcrypt hash of the OTP
  attempts:   number;    // increment on each failed verify
  locked_at?: number;    // timestamp when locked
  created_at: number;
}

// Rules:
// - Max 5 failed attempts → lock for 30 minutes
// - After 30 min → auto-unlock, reset attempts
// - On success → delete key immediately

// Redis key: otp:{phone}   TTL: 10 minutes
// Redis key: otp:lock:{phone}   TTL: 30 minutes (set on lockout)
```

### Session Binding (NEW v1.3)

Every refresh token is bound to the device context at creation:

```typescript
interface SessionRecord {
  user_id:    string;
  device_id:  string;   // UUID generated on first app launch, stored in SecureStore
  ip_hash:    string;   // SHA-256 of client IP (for logging, not hard-blocking)
  user_agent: string;
  created_at: number;
}

// Redis key: session:{refresh_token_hash}
// On refresh: verify device_id matches. Mismatch → revoke + alert user.
```

### Auth Endpoints

```
POST /api/auth/send-otp           { phone }
POST /api/auth/verify-otp         { phone, otp, device_id } → { access_token, refresh_token }
POST /api/auth/register-email     { email, password, full_name, device_id }
POST /api/auth/login-email        { email, password, device_id }
POST /api/auth/refresh            { refresh_token, device_id } → { access_token }
POST /api/auth/logout             { refresh_token }
GET  /api/auth/me                 → User profile
```

### Onboarding Flow — 7 Steps

1. **Welcome** — "Every family has a story." → "Plant Your First Tree"
2. **Register** — Phone OTP (default) or Email/password
3. **Who for** — Myself / Someone I Love / My Family
4. **About the person** — name, DOB, country, still living?
5. **Tree species** — 12 African + 6 global species grid
6. **Payment** — KSH 5,000 setup + KSH 1,000/mo (M-Pesa or Card)
7. **First watering** — AI first question → voice or text → seed sprouts

---

## 7. CORE DATA MODELS

```typescript
interface User {
  id:                     string;
  phone?:                 string;
  email?:                 string;
  password_hash?:         string;       // bcrypt — server-side only, never in API response
  full_name:              string;
  avatar_url?:            string;
  voice_sample_url?:      string;       // For ElevenLabs voice cloning (V2)
  currency:               'KES'|'USD'|'GBP'|'EUR';
  country_code:           string;
  timezone_offset:        number;       // UTC offset in hours (e.g. 3 for EAT)
  subscription_status:    'trial'|'active'|'grace'|'expired'|'cancelled';
  subscription_plan:      'monthly'|'annual';
  subscription_expires_at?: string;
  grace_period_ends_at?:  string;       // NEW v1.3 — 3-day grace before downgrade
  notification_prefs:     NotificationPrefs;
  device_push_token?:     string;
  device_platform?:       'ios'|'android';
  created_at:             string;
  updated_at:             string;
  deleted_at?:            string;       // NEW v1.3 — soft delete
}

interface Tree {
  id:                       string;
  owner_id:                 string;
  subject_name:             string;
  subject_nickname?:        string;
  subject_dob?:             string;
  subject_birth_country:    string;
  subject_current_country:  string;
  subject_is_living:        boolean;
  tree_mode:                'autobiography'|'biography'|'family_forest';
  tree_species:             TreeSpecies;
  story_count:              number;
  is_public:                boolean;
  avatar_activated:         boolean;
  avatar_consent_given:     boolean;
  is_featured:              boolean;
  figure_role?:             string;
  figure_bio?:              string;
  family_forest_id?:        string;
  version:                  number;     // NEW v1.3 — optimistic locking
  created_at:               string;
  updated_at:               string;
  deleted_at?:              string;     // NEW v1.3 — soft delete
}

interface Story {
  id:                string;
  tree_id:           string;
  contributor_id:    string;
  title?:            string;
  content_text?:     string;
  content_type:      'text'|'voice'|'photo'|'mixed';
  voice_url?:        string;
  photo_urls?:       string[];
  tree_part:         TreePart;          // AI-classified
  archive_category:  ArchiveCategory;
  tags:              string[];
  processing_status: 'pending'|'processing'|'complete'|'failed';  // NEW v1.3
  is_shadow:         boolean;
  shadow_reason?:    string;
  shadow_type?:      ShadowType;
  is_approved:       boolean;
  ai_prompt_id?:     string;
  memory_date?:      string;
  embedding?:        number[];          // 1536-dim — only set when processing_status = 'complete'
  version:           number;            // NEW v1.3 — optimistic locking
  created_at:        string;
  updated_at:        string;
  deleted_at?:       string;            // NEW v1.3 — soft delete
}

// Story processing_status flow:
// POST /stories → status = 'pending'
// transcription job starts → status = 'processing'
// classification + embedding complete → status = 'complete'
// any failure → status = 'failed'
//
// RULE: Only stories with status = 'complete' appear in:
//   - chat semantic search
//   - chatbot context
//   - public tree views
//   - archive (show pending/processing with spinner in UI)

interface GeneratedMedia {
  id:            string;
  tree_id:       string;
  created_by:    string;
  type:          'audio'|'video';
  title:         string;
  chapter:       string;
  length:        'short'|'medium'|'long';
  duration?:     string;
  file_url?:     string;
  thumbnail_url?: string;
  privacy:       'private'|'family'|'public';
  job_id?:       string;
  status:        'queued'|'processing'|'completed'|'failed';
  created_at:    string;
}

// NEW v1.3 — generation usage tracking
interface GenerationUsage {
  id:       string;
  user_id:  string;
  type:     'audio'|'video';
  month:    string;           // "2026-03" — YYYY-MM format
  count:    number;
}
// Hard limits: 1 audio/month, 1 video/month per user
// Enforced at API layer before job is enqueued
```

---

## 8. NAVIGATION & SCREEN MAP

### Bottom Tab Bar — 4 Tabs

```
Tab 1: 🌳  My Tree    → Home screen
Tab 2: 📖  Archive    → Story list + generate CTA
Tab 3: 🌍  Browse     → Public figure trees
Tab 4: 😊  Me         → Opens profile glass modal (not a new screen)
```

### Expo Router Map

```
app/
├── _layout.tsx                    ← Root: auth guard, socket provider, Sentry
├── (auth)/
│   ├── welcome.tsx
│   ├── register.tsx
│   ├── otp-verify.tsx
│   └── onboarding/
│       ├── step-1-who-for.tsx
│       ├── step-2-about-person.tsx
│       ├── step-3-tree-species.tsx
│       ├── step-4-payment.tsx
│       └── step-5-first-watering.tsx
└── (tabs)/
    ├── _layout.tsx
    ├── home/index.tsx
    ├── capture/index.tsx
    ├── story-done/index.tsx
    ├── archive/
    │   ├── index.tsx
    │   └── [storyId].tsx
    ├── chat/index.tsx
    ├── browse/
    │   ├── index.tsx
    │   └── [figureId]/
    │       ├── index.tsx
    │       ├── generate.tsx
    │       └── player.tsx
    └── invite/index.tsx
```

---

## 9. SCREEN SPECIFICATIONS

### 9.1 Home — Tree Canvas

**Top bar:** Subject name (sand) + species · stage | "+ Invite" pill

**Tree canvas (65%):**
- React Native Skia — species-specific canopy, leaf colour, fruit style
- `breathe` idle animation, 4s loop
- Growth animation on story submission (spring, 800ms)
- Pinch-to-zoom (0.8×–2×), pan when zoomed
- Tap tree part → filter archive to that category

**Bottom panel (35%):**
- Stats: 📖 Stories | 🔥 Streak | 👨‍👩‍👧 Family
- Contribution bar (colour-segmented, percentages)
- Buttons: **🤖 Chat Avatar** | **✏️ Add Story**
- Streak strip: current count + nudge

---

### 9.2 Add Story — Capture

**4 swipeable question cards:**

| # | Tag | Icon | Colour |
|---|---|---|---|
| 1 | Childhood & Roots | 🌿 | Teal |
| 2 | Career & Purpose | 💼 | Orange |
| 3 | Faith & Values | 🙏 | Sand |
| 4 | Your Own Story | ✏️ | Muted |

‹ › arrows + dot indicators. Answer: **🎙️ Voice** | **✍️ Text**

System note: *"The system will automatically place your story in the right part of Babu's tree."*

**Voice mode:** Hold to record (84px button) + waveform + timer + photo attach
**Text mode:** Textarea + char counter + photo attach

---

### 9.3 Archive

Filters: All | Childhood | Career | Faith | Community | Hobbies | Legacy | Family | Wisdom

Generate CTA banner (orange): ✨ Create Audiobook or Video

Story cards: show `processing_status` — `complete` stories display normally, `pending`/`processing` show a subtle spinner indicator, `failed` show a retry option.

---

### 9.4 Story Detail

View: full story text + photo + contributor + date
Edit mode: textarea + photo + optimistic lock (check `version` before PATCH)

---

### 9.5 Chat — Text Mode

Streaming via Socket.io. Voice | ✨ Create header buttons.
Only stories with `processing_status = 'complete'` are used in chatbot context.

---

### 9.6 Chat — Voice Mode

Full-screen. Mic → Whisper → GPT-4.1 mini → ElevenLabs TTS.

---

### 9.7 Browse

6 Kenyan public figures. Tap → Avatar Detail.

---

### 9.8 Avatar Detail

Hero header + 2×2 action grid (Chat | Voice Chat | Audiobook | Video) + media shelves.

---

### 9.9 Generate Flow (4 steps)

Format → Chapter → Length → Review + Privacy → Create
Loading state → Success → Privacy picker → Play Now

---

### 9.10 Player

Circular/rect artwork + progress bar + ⏮ ▶/⏸ ⏭ + privacy picker.

---

### 9.11–9.16 Profile Modals

Glass bottom-sheet system. "Me" tab triggers ProfilePanel.
Sub-modals: Account | Voice | Subscription | Payment | Notifications.
(Full spec unchanged from v1.2 — see §9.11–9.16 of v1.2 for pixel detail.)

---

## 10. AI INTEGRATION

### 10.1 Model Selection

| Task | Model | Rationale |
|---|---|---|
| Daily prompt generation | `gpt-4.1-nano` | Fast, cheap, short output |
| Story classification | `gpt-4.1-nano` | JSON output, 20 tokens max |
| Chatbot responses | `gpt-4.1-mini` | Longer context, better reasoning |
| Audiobook scripting | `gpt-4.1-mini` | Long-form narrative |
| Video scripting | `gpt-4.1-mini` | Scene + narration format |
| Embeddings | `text-embedding-3-small` | 1536 dims, cost-efficient |
| Transcription | `whisper-1` | Multi-language (Swahili, English, Kikuyu) |
| Audiobook TTS | ElevenLabs `eleven_turbo_v2_5` | Natural narration |
| Video generation | Grok Aurora (`aurora`) | Cinematic quality |
| Tree illustrations | NanoBanana2 | On-device friendly output |

### 10.2 Daily Prompt Generation

BullMQ cron: 7AM per user's timezone (`timezone_offset` field).

```typescript
// server/workers/promptWorker.ts
import OpenAI from 'openai';
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export async function generateDailyPrompt(params: {
  subjectName: string;
  isLiving: boolean;
  leastCoveredCategory: string;
  recentSummaries: string[];
}): Promise<string> {
  try {
    const res = await openai.chat.completions.create({
      model: 'gpt-4.1-nano',
      max_tokens: 150,
      messages: [
        {
          role: 'system',
          content: 'You are a compassionate oral historian. Generate exactly one emotionally resonant question.',
        },
        {
          role: 'user',
          content: `Generate a memory-prompting question about ${params.subjectName}.
Category: ${params.leastCoveredCategory}
Subject is living: ${params.isLiving}
Avoid repeating: ${params.recentSummaries.slice(0, 5).join(', ')}
Rules: specific, warm, answerable in 1–5 minutes. Respond with ONLY the question.`,
        },
      ],
    });
    return res.choices[0].message.content?.trim() ?? '';
  } catch (err) {
    logger.error({ err }, 'prompt generation failed — falling back to bank');
    return await getRandomPromptFromBank(params.leastCoveredCategory);
  }
}
```

**Fallback:** `prompt_bank` table in PostgreSQL. Queried randomly by category when OpenAI fails.

---

### 10.3 Story Auto-Classification

Background job triggered immediately after story submission. Updates `tree_part`, `archive_category`, and advances `processing_status`.

```typescript
export async function classifyStory(storyText: string): Promise<{
  treePart: TreePart;
  archiveCategory: ArchiveCategory;
}> {
  const truncated = storyText.substring(0, 500); // cost control
  const res = await openai.chat.completions.create({
    model: 'gpt-4.1-nano',
    max_tokens: 30,
    messages: [
      { role: 'system', content: 'Classify life stories. Respond only with JSON.' },
      {
        role: 'user',
        content: `Classify: "${truncated}"
Respond exactly: {"tree_part":"roots|trunk|bark|branches|leaves|flowers|fruits|crown","archive_category":"Childhood|Career|Faith|Community|Hobbies|Legacy|Family|Wisdom"}`,
      },
    ],
  });

  const raw = res.choices[0].message.content?.trim() ?? '{}';
  const parsed = JSON.parse(raw);
  return {
    treePart:        parsed.tree_part       ?? 'leaves',
    archiveCategory: parsed.archive_category ?? 'Hobbies',
  };
}
```

---

### 10.4 Embeddings + Semantic Search

Token truncation (NEW v1.3 — max 2,000 tokens before embedding):

```typescript
export async function embedStory(text: string): Promise<number[]> {
  // Truncate to ~2,000 tokens (approx 8,000 chars) before embedding
  const truncated = text.substring(0, 8000);
  const res = await openai.embeddings.create({
    model: 'text-embedding-3-small',
    input: truncated,
  });
  return res.data[0].embedding;
}

export async function searchSimilarStories(
  treeId: string,
  queryText: string,
  limit = 5
): Promise<Story[]> {
  const embedding = await embedStory(queryText);
  // Only search COMPLETE stories (NEW v1.3)
  const result = await db.query(`
    SELECT * FROM stories
    WHERE tree_id = $1
      AND is_shadow = false
      AND processing_status = 'complete'
      AND deleted_at IS NULL
    ORDER BY embedding <=> $2::vector
    LIMIT $3
  `, [treeId, JSON.stringify(embedding), limit]);
  return result.rows;
}
```

**Weekly reindex job (NEW v1.3):**
```typescript
// server/workers/maintenanceWorker.ts
export const weeklyReindexJob = new Queue('maintenance', { connection });

// Every Sunday 03:00 UTC
weeklyReindexJob.add('reindex-embeddings', {}, {
  repeat: { cron: '0 3 * * 0' },
});

// Worker
new Worker('maintenance', async (job) => {
  if (job.name === 'reindex-embeddings') {
    await db.query('REINDEX INDEX CONCURRENTLY idx_stories_embedding');
    logger.info('pgvector index reindexed');
  }
}, { connection });
```

---

### 10.5 Chatbot (Streaming via Socket.io)

```typescript
// server/routes/chat.ts
export async function streamChatResponse(params: {
  subjectName:         string;
  relevantStories:     Story[];   // Only 'complete' stories
  conversationHistory: { role: string; content: string }[];
  userMessage:         string;
  socket:              Socket;
}) {
  const stream = await openai.chat.completions.create({
    model: 'gpt-4.1-mini',
    max_tokens: 500,
    stream: true,
    messages: [
      {
        role: 'system',
        content: `You are ${params.subjectName}. Speak only in first person.
Be warm, wise, and present.
Base all responses ONLY on the documented stories below.
Never invent facts not present in these stories.
If you do not know something, say warmly that you do not recall.

DOCUMENTED MEMORIES:
${params.relevantStories
  .map(s => `[${s.archive_category.toUpperCase()}] ${s.content_text}`)
  .join('\n\n')}`,
      },
      ...params.conversationHistory.map(m => ({
        role: m.role as 'user' | 'assistant',
        content: m.content,
      })),
      { role: 'user', content: params.userMessage },
    ],
  });

  for await (const chunk of stream) {
    const delta = chunk.choices[0]?.delta?.content ?? '';
    if (delta) params.socket.emit('chat:chunk', { text: delta });
  }
  params.socket.emit('chat:done');
}
```

---

### 10.6 Voice Chat

```
1. Client records audio → POST /api/voice/transcribe (multipart, server-side MIME check)
2. Server → OpenAI Whisper → text
3. Server → chatbot stream → response text
4. Server → ElevenLabs TTS → audio buffer
5. Store audio in MinIO → return presigned URL to client
6. Client plays audio
```

---

### 10.7 Audiobook Generation (ElevenLabs)

```typescript
// server/workers/audiobookWorker.ts
new Worker('audiobook', async (job) => {
  const { treeId, chapter, length, subjectName, mediaId } = job.data;

  try {
    await db.query(
      `UPDATE generated_media SET status = 'processing' WHERE id = $1`,
      [mediaId]
    );

    const wordCounts = { short: 750, medium: 2250, long: 4500 };
    const stories = await getStoriesByChapter(treeId, chapter);  // complete only

    // Step 1: Script
    const scriptRes = await openai.chat.completions.create({
      model: 'gpt-4.1-mini',
      max_tokens: wordCounts[length] * 1.5,
      messages: [{
        role: 'system',
        content: 'You are a documentary narrator. Write warm, intimate audiobook narration in third person.',
      }, {
        role: 'user',
        content: `Write a ${wordCounts[length]}-word audiobook about ${subjectName}'s ${chapter}.
Use ONLY these stories — do not invent:
${stories.map(s => `- ${s.content_text}`).join('\n')}`,
      }],
    });
    const script = scriptRes.choices[0].message.content ?? '';

    // Step 2: TTS via ElevenLabs
    const audioRes = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${process.env.ELEVENLABS_DEFAULT_VOICE_ID}`,
      {
        method: 'POST',
        headers: {
          'xi-api-key': process.env.ELEVENLABS_API_KEY!,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text: script,
          model_id: 'eleven_turbo_v2_5',
          voice_settings: { stability: 0.5, similarity_boost: 0.75 },
        }),
      }
    );
    const audioBuffer = Buffer.from(await audioRes.arrayBuffer());

    // Step 3: Store in MinIO
    const key = `generated-audio/${treeId}/${mediaId}.mp3`;
    await minioClient.putObject('family-forest', key, audioBuffer);
    const fileUrl = `${process.env.MINIO_PUBLIC_URL}/${key}`;

    await db.query(
      `UPDATE generated_media SET status = 'completed', file_url = $1 WHERE id = $2`,
      [fileUrl, mediaId]
    );

    // Notify client via Socket.io
    io.to(`user:${job.data.userId}`).emit('media:ready', { mediaId, fileUrl });

  } catch (err) {
    await db.query(
      `UPDATE generated_media SET status = 'failed' WHERE id = $1`,
      [mediaId]
    );
    logger.error({ err, jobId: job.id, mediaId }, 'audiobook generation failed');
    throw err; // BullMQ will retry
  }
}, {
  connection,
  concurrency: 3,  // NEW v1.3 — max 3 concurrent audiobook jobs
});
```

---

### 10.8 Video Generation (Grok Aurora)

```typescript
// server/workers/videoWorker.ts
new Worker('video', async (job) => {
  const { treeId, chapter, length, subjectName, mediaId } = job.data;

  try {
    await db.query(`UPDATE generated_media SET status = 'processing' WHERE id = $1`, [mediaId]);

    const durations = { short: 60, medium: 180, long: 360 };
    const stories = await getStoriesByChapter(treeId, chapter);

    // Step 1: Script
    const scriptRes = await openai.chat.completions.create({
      model: 'gpt-4.1-mini',
      max_tokens: 800,
      messages: [{
        role: 'user',
        content: `Write a ${durations[length]}-second documentary video script about ${subjectName}'s ${chapter}.
Format: [SCENE: visual description]\nNARRATOR: narration
Style: cinematic, warm African aesthetic.
Use ONLY these stories: ${stories.map(s => s.content_text).join(' | ')}`,
      }],
    });
    const script = scriptRes.choices[0].message.content ?? '';

    // Step 2: Grok Aurora video generation
    const xaiRes = await fetch('https://api.x.ai/v1/video/generate', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.XAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'aurora',
        prompt: script,
        duration_seconds: durations[length],
        style: 'cinematic documentary, warm African aesthetic, natural lighting',
        aspect_ratio: '16:9',
      }),
    });
    const xaiData = await xaiRes.json();

    // Poll for completion (Grok Aurora is async)
    const videoUrl = await pollWithBackoff(
      () => checkGrokJobStatus(xaiData.job_id),
      { maxAttempts: 20, initialDelay: 15000, factor: 1.5 }
    );

    // Step 3: Store in MinIO
    const videoBuffer = await downloadBuffer(videoUrl);
    const key = `generated-video/${treeId}/${mediaId}.mp4`;
    await minioClient.putObject('family-forest', key, videoBuffer);
    const fileUrl = `${process.env.MINIO_PUBLIC_URL}/${key}`;

    await db.query(
      `UPDATE generated_media SET status = 'completed', file_url = $1 WHERE id = $2`,
      [fileUrl, mediaId]
    );

    io.to(`user:${job.data.userId}`).emit('media:ready', { mediaId, fileUrl });

  } catch (err) {
    await db.query(`UPDATE generated_media SET status = 'failed' WHERE id = $1`, [mediaId]);
    logger.error({ err, jobId: job.id, mediaId }, 'video generation failed');
    throw err;
  }
}, {
  connection,
  concurrency: 2,  // NEW v1.3 — max 2 concurrent video jobs (GPU-heavy)
});
```

---

### 10.9 Image Generation (NanoBanana2)

```typescript
// server/services/imageGen.ts
export async function generateTreeImage(params: {
  species:     string;
  stage:       number;
  subjectName: string;
}): Promise<string> {
  const res = await fetch('https://api.banana.dev/v1/generate', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.BANANA_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'nanobanana-2',
      prompt: `A ${params.species} tree at growth stage ${params.stage} of 6,
African savanna background, cinematic warm golden hour, illustration style,
representing ${params.subjectName}'s life story`,
      negative_prompt: 'photo realistic, urban, cold colors',
      width: 512,
      height: 512,
      steps: 20,
    }),
  });
  const data = await res.json();
  const imgBuffer = Buffer.from(data.image_base64, 'base64');
  const key = `tree-images/${params.species}_stage${params.stage}_${Date.now()}.png`;
  await minioClient.putObject('family-forest', key, imgBuffer);
  return `${process.env.MINIO_PUBLIC_URL}/${key}`;
}
```

---

### 10.10 Job Failure Handling (NEW v1.3)

Every worker follows this pattern:

```typescript
// Retry policy on every queue
const defaultJobOptions = {
  attempts: 3,
  backoff: {
    type: 'exponential',
    delay: 5000,  // 5s → 25s → 125s
  },
  removeOnComplete: 100,   // Keep last 100 completed jobs for debugging
  removeOnFail:    500,    // Keep last 500 failed jobs for audit
};

// Every worker wraps logic in try/catch:
try {
  // ... job logic
} catch (err) {
  await markJobFailed(jobId, mediaId);
  logger.error({ err, jobId: job.id }, `${queueName} job failed`);
  throw err;  // BullMQ triggers retry
}
```

---

### 10.11 Job Queue Priorities (NEW v1.3)

```typescript
// Paid users get higher priority
const priority = user.subscription_status === 'active' ? 1 : 5;
// Lower number = higher priority in BullMQ

await audiobookQueue.add('generate', jobData, {
  ...defaultJobOptions,
  priority,
});
```

---

## 11. GAMIFICATION & STREAK SYSTEM

### Watering Rules

A watering = answering the daily AI question OR submitting any story. One per calendar day.

### Streak States

| Missed Days | Visual | Action |
|---|---|---|
| 0 | Lush tree | — |
| 1 | Grace period | Notification sent |
| 2 | Leaves yellow | Warning notification |
| 3+ | Reset + leaves dry | Streak = 0 |

Recovery: 3 consecutive waterings restores dry leaves.

### Milestone Celebrations

`react-native-confetti-cannon`: first story, each growth stage, 7-day streak, 30-day streak, 10/25/50/100 stories, first family member joins.

---

## 12. CONTENT GENERATION SYSTEM

### Generation Limits (NEW v1.3 — HARD ENFORCEMENT)

```typescript
// server/routes/generate.ts
export async function checkGenerationLimit(userId: string, type: 'audio'|'video'): Promise<void> {
  const month = new Date().toISOString().slice(0, 7); // "2026-03"

  const result = await db.query(`
    INSERT INTO generation_usage (user_id, type, month, count)
    VALUES ($1, $2, $3, 1)
    ON CONFLICT (user_id, type, month)
    DO UPDATE SET count = generation_usage.count + 1
    RETURNING count
  `, [userId, type, month]);

  const count = result.rows[0].count;

  // Hard limit: 1 per type per month
  if (count > 1) {
    // Rollback the increment
    await db.query(`
      UPDATE generation_usage SET count = count - 1
      WHERE user_id = $1 AND type = $2 AND month = $3
    `, [userId, type, month]);

    throw new GenerationLimitError(
      `Monthly ${type} generation limit reached. Your limit resets on the 1st of next month.`
    );
  }
}

// Called BEFORE enqueuing the job:
// POST /api/generate → checkGenerationLimit() → enqueue job
```

**UI behaviour:** When limit is reached, the generate button is disabled with the message "1 [audiobook/video] per month included. Next generation available [date]."

### Generate Flow

```
IDLE
  → format (audio|video)      Step 1
  → chapter                   Step 2
  → length                    Step 3
  → review + privacy          Step 4
  → checkGenerationLimit()    — throw if over limit
  → enqueue BullMQ job        — returns job_id + media_id
  → poll GET /api/generate/:jobId/status  (every 5s)
  → status: completed → play
  → status: failed → show error + retry option
```

### Privacy Rules

| Setting | Visibility |
|---|---|
| private | Owner only |
| family | Owner + all Contributors + Viewers |
| public | Anyone — appears in Browse / Avatar Detail |

---

## 13. PAYMENTS & SUBSCRIPTION

### Pricing

| Tier | KES | USD |
|---|---|---|
| Tree Setup (one-time) | 5,000 | $50 |
| Monthly | 1,000/mo | $10/mo |
| Annual | 10,800/yr | $108/yr |
| Additional tree | 2,500 | $25 |

7-day free trial. Subscription status: `trial` → `active` → `grace` → `expired`.

### Grace Period (NEW v1.3)

```typescript
// On payment failure (Stripe failed renewal or M-Pesa callback timeout):
// 1. Set subscription_status = 'grace'
// 2. Set grace_period_ends_at = NOW() + INTERVAL '3 days'
// 3. Schedule retry billing job in BullMQ (attempt every 24h)
// 4. After 3 days with no payment → set status = 'expired'
// 5. User notified at: 1 day before grace ends, on expiry

// App behaviour during grace:
// - Full access continues
// - Banner shown: "Your payment failed. Update billing to continue."
```

### Payment Idempotency (NEW v1.3)

```typescript
// Every payment request requires an idempotency key
// Client generates: crypto.randomUUID() stored in SecureStore per payment attempt
// Server checks: if idempotency_key already exists in payments table → return existing result

interface PaymentRequest {
  idempotency_key: string;  // UUID, generated client-side, sent in header
  amount:          number;
  currency:        string;
  plan_type:       string;
}

// Stripe: pass as idempotencyKey option
// M-Pesa: stored in payments.external_reference before STK push
```

### M-Pesa Reliability (NEW v1.3)

```typescript
// server/workers/mpesaRetryWorker.ts
// Retry failed M-Pesa callbacks (network failures between Daraja and our server)
new Worker('mpesa-retry', async (job) => {
  const { checkoutRequestId } = job.data;
  const status = await queryMpesaTransactionStatus(checkoutRequestId);
  if (status.ResultCode === 0) {
    await activateSubscription(checkoutRequestId);
    io.to(`user:${job.data.userId}`).emit('payment:confirmed');
  } else if (status.ResultCode !== null) {
    await markPaymentFailed(checkoutRequestId);
  }
  // If status is still null (pending) — BullMQ will retry
}, {
  connection,
  concurrency: 5,
  defaultJobOptions: {
    attempts: 5,
    backoff: { type: 'exponential', delay: 30000 }, // 30s → 2.5min → 12.5min
  },
});
```

### Daily Reconciliation Worker (NEW v1.3)

```typescript
// Runs every night at 01:00 UTC
// Fetches all payments with status = 'pending' older than 2 hours
// Queries Stripe/Daraja for actual status
// Corrects any mismatches in the database
reconciliationQueue.add('reconcile', {}, {
  repeat: { cron: '0 1 * * *' },
});
```

### Stripe Integration

```typescript
import Stripe from 'stripe';
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

export async function createPaymentIntent(params: {
  amountCents:     number;
  currency:        string;
  userId:          string;
  planType:        string;
  idempotencyKey:  string;
}): Promise<string> {
  const intent = await stripe.paymentIntents.create(
    {
      amount:   params.amountCents,
      currency: params.currency,
      metadata: { user_id: params.userId, plan_type: params.planType },
    },
    { idempotencyKey: params.idempotencyKey }
  );
  return intent.client_secret!;
}

// Webhook: POST /api/payments/stripe/webhook
// Verify signature: stripe.webhooks.constructEvent(body, sig, secret)
```

---

## 14. PUSH NOTIFICATIONS

Direct APNS + FCM (no third-party push service).

| Trigger | Copy |
|---|---|
| Daily watering (9AM local) | *"🌿 Babu's tree is waiting. Answer today's question."* |
| 2-day streak miss | *"🍂 Babu's leaves are drying. Water the tree today."* |
| New contributor joined | *"👨‍👩‍👧 [Name] just joined Babu's tree."* |
| Contributor adds story | *"📖 [Name] added a memory to Babu's tree."* |
| Growth stage reached | *"🌳 Babu's tree just became a [stage]!"* |
| Weekly summary (Sunday) | *"This week, Babu's tree grew {N} new stories."* |
| Media ready | *"✨ Your [audiobook/video] is ready to play."* |
| Payment failed | *"⚠️ Your payment failed. Tap to update billing."* |
| Grace period ending | *"⚠️ 1 day left on your grace period. Update billing now."* |

---

## 15. POSTGRESQL SCHEMA

```sql
-- ── Extensions ────────────────────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS vector;

-- ── Profiles ──────────────────────────────────────────────────────────────
CREATE TABLE profiles (
  id                       UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  phone                    TEXT UNIQUE,
  email                    TEXT UNIQUE,
  password_hash            TEXT,
  full_name                TEXT NOT NULL,
  avatar_url               TEXT,
  voice_sample_url         TEXT,
  currency                 TEXT DEFAULT 'KES'
                           CHECK (currency IN ('KES','USD','GBP','EUR')),
  country_code             TEXT DEFAULT 'KE',
  timezone_offset          INTEGER DEFAULT 3,
  subscription_status      TEXT DEFAULT 'trial'
                           CHECK (subscription_status IN ('trial','active','grace','expired','cancelled')),
  subscription_plan        TEXT DEFAULT 'monthly'
                           CHECK (subscription_plan IN ('monthly','annual')),
  subscription_expires_at  TIMESTAMPTZ,
  grace_period_ends_at     TIMESTAMPTZ,            -- NEW v1.3
  notification_prefs       JSONB DEFAULT '{
    "daily_watering":true,
    "streak_warning":true,
    "family_activity":true,
    "milestones":false
  }'::jsonb,
  device_push_token        TEXT,
  device_platform          TEXT CHECK (device_platform IN ('ios','android')),
  created_at               TIMESTAMPTZ DEFAULT NOW(),
  updated_at               TIMESTAMPTZ DEFAULT NOW(),
  deleted_at               TIMESTAMPTZ            -- NEW v1.3 — soft delete
);

-- ── Refresh Tokens ─────────────────────────────────────────────────────────
CREATE TABLE refresh_tokens (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id      UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  token_hash   TEXT NOT NULL UNIQUE,              -- SHA-256 of the opaque token
  device_id    TEXT NOT NULL,                     -- NEW v1.3 — session binding
  user_agent   TEXT,                              -- NEW v1.3
  revoked      BOOLEAN DEFAULT FALSE,
  expires_at   TIMESTAMPTZ NOT NULL,
  created_at   TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_refresh_tokens_user ON refresh_tokens(user_id);

-- ── Trees ──────────────────────────────────────────────────────────────────
CREATE TABLE trees (
  id                       UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_id                 UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  subject_name             TEXT NOT NULL,
  subject_nickname         TEXT,
  subject_dob              DATE,
  subject_birth_country    TEXT,
  subject_current_country  TEXT,
  subject_is_living        BOOLEAN DEFAULT TRUE,
  tree_mode                TEXT NOT NULL
                           CHECK (tree_mode IN ('autobiography','biography','family_forest')),
  tree_species             TEXT NOT NULL,
  story_count              INTEGER DEFAULT 0,
  is_public                BOOLEAN DEFAULT FALSE,
  avatar_activated         BOOLEAN DEFAULT FALSE,
  avatar_consent_given     BOOLEAN DEFAULT FALSE,
  is_featured              BOOLEAN DEFAULT FALSE,
  figure_role              TEXT,
  figure_bio               TEXT,
  family_forest_id         UUID,
  version                  INTEGER DEFAULT 1,     -- NEW v1.3 — optimistic locking
  created_at               TIMESTAMPTZ DEFAULT NOW(),
  updated_at               TIMESTAMPTZ DEFAULT NOW(),
  deleted_at               TIMESTAMPTZ            -- NEW v1.3 — soft delete
);
CREATE INDEX idx_trees_owner    ON trees(owner_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_trees_featured ON trees(is_featured) WHERE is_featured = TRUE AND deleted_at IS NULL;
CREATE INDEX idx_trees_public   ON trees(is_public)   WHERE is_public   = TRUE AND deleted_at IS NULL;

-- ── Stories ────────────────────────────────────────────────────────────────
CREATE TABLE stories (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tree_id           UUID NOT NULL REFERENCES trees(id) ON DELETE CASCADE,
  contributor_id    UUID NOT NULL REFERENCES profiles(id),
  title             TEXT,
  content_text      TEXT,
  content_type      TEXT NOT NULL
                    CHECK (content_type IN ('text','voice','photo','mixed')),
  voice_url         TEXT,
  photo_urls        TEXT[],
  tree_part         TEXT
                    CHECK (tree_part IN ('roots','trunk','bark','branches','leaves','flowers','fruits','crown')),
  archive_category  TEXT
                    CHECK (archive_category IN ('Childhood','Career','Faith','Community','Hobbies','Legacy','Family','Wisdom')),
  processing_status TEXT NOT NULL DEFAULT 'pending'
                    CHECK (processing_status IN ('pending','processing','complete','failed')),  -- NEW v1.3
  tags              TEXT[] DEFAULT '{}',
  is_shadow         BOOLEAN DEFAULT FALSE,
  shadow_reason     TEXT,
  shadow_type       TEXT
                    CHECK (shadow_type IN ('broken_branch','dry_leaves','diseased_fruits','scarred_bark')),
  is_approved       BOOLEAN DEFAULT TRUE,
  ai_prompt_id      UUID,
  memory_date       DATE,
  embedding         vector(1536),                 -- Only populated when processing_status = 'complete'
  version           INTEGER DEFAULT 1,            -- NEW v1.3 — optimistic locking
  created_at        TIMESTAMPTZ DEFAULT NOW(),
  updated_at        TIMESTAMPTZ DEFAULT NOW(),
  deleted_at        TIMESTAMPTZ                   -- NEW v1.3 — soft delete
);
CREATE INDEX idx_stories_tree         ON stories(tree_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_stories_category     ON stories(archive_category) WHERE deleted_at IS NULL;
CREATE INDEX idx_stories_status       ON stories(processing_status);   -- NEW v1.3
CREATE INDEX idx_stories_embedding    ON stories
  USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);

-- ── AI Prompts ─────────────────────────────────────────────────────────────
CREATE TABLE ai_prompts (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tree_id          UUID NOT NULL REFERENCES trees(id) ON DELETE CASCADE,
  question_text    TEXT NOT NULL,
  archive_category TEXT NOT NULL,
  tree_part_target TEXT NOT NULL,
  answered         BOOLEAN DEFAULT FALSE,
  answered_at      TIMESTAMPTZ,
  story_id         UUID REFERENCES stories(id),
  created_at       TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_prompts_tree ON ai_prompts(tree_id);

-- ── Prompt Bank (fallback) ─────────────────────────────────────────────────
CREATE TABLE prompt_bank (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  question_text    TEXT NOT NULL,
  archive_category TEXT NOT NULL,
  tree_part        TEXT NOT NULL,
  language         TEXT DEFAULT 'en'
);

-- ── Generated Media ────────────────────────────────────────────────────────
CREATE TABLE generated_media (
  id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tree_id        UUID NOT NULL REFERENCES trees(id) ON DELETE CASCADE,
  created_by     UUID NOT NULL REFERENCES profiles(id),
  type           TEXT NOT NULL CHECK (type IN ('audio','video')),
  title          TEXT NOT NULL,
  chapter        TEXT NOT NULL,
  length         TEXT NOT NULL CHECK (length IN ('short','medium','long')),
  duration       TEXT,
  file_url       TEXT,
  thumbnail_url  TEXT,
  privacy        TEXT DEFAULT 'private' CHECK (privacy IN ('private','family','public')),
  job_id         TEXT,
  status         TEXT DEFAULT 'queued'
                 CHECK (status IN ('queued','processing','completed','failed')),
  created_at     TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_media_tree    ON generated_media(tree_id);
CREATE INDEX idx_media_privacy ON generated_media(privacy);
CREATE INDEX idx_media_status  ON generated_media(status);

-- ── Generation Usage Limits (NEW v1.3) ─────────────────────────────────────
CREATE TABLE generation_usage (
  id       UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id  UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  type     TEXT NOT NULL CHECK (type IN ('audio','video')),
  month    TEXT NOT NULL,          -- "YYYY-MM" e.g. "2026-03"
  count    INTEGER DEFAULT 0,
  UNIQUE(user_id, type, month)
);
CREATE INDEX idx_usage_user_month ON generation_usage(user_id, month);

-- ── Tree Contributors ──────────────────────────────────────────────────────
CREATE TABLE tree_contributors (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tree_id             UUID NOT NULL REFERENCES trees(id) ON DELETE CASCADE,
  user_id             UUID REFERENCES profiles(id),
  invited_by          UUID NOT NULL REFERENCES profiles(id),
  phone_or_email      TEXT NOT NULL,
  role                TEXT DEFAULT 'contributor' CHECK (role IN ('contributor','viewer')),
  contribution_count  INTEGER DEFAULT 0,
  joined_at           TIMESTAMPTZ,
  invited_at          TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_contributors_tree ON tree_contributors(tree_id);
CREATE INDEX idx_contributors_user ON tree_contributors(user_id);

-- ── Streaks ────────────────────────────────────────────────────────────────
CREATE TABLE streaks (
  id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tree_id               UUID NOT NULL REFERENCES trees(id) ON DELETE CASCADE,
  user_id               UUID NOT NULL REFERENCES profiles(id),
  current_streak_days   INTEGER DEFAULT 0,
  longest_streak_days   INTEGER DEFAULT 0,
  last_watered_at       TIMESTAMPTZ,
  total_waterings       INTEGER DEFAULT 0,
  UNIQUE(tree_id, user_id)
);

-- ── Payments ───────────────────────────────────────────────────────────────
CREATE TABLE payments (
  id                 UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id            UUID NOT NULL REFERENCES profiles(id),
  tree_id            UUID REFERENCES trees(id),
  amount             INTEGER NOT NULL,
  currency           TEXT NOT NULL,
  payment_method     TEXT NOT NULL CHECK (payment_method IN ('mpesa','stripe')),
  payment_type       TEXT NOT NULL
                     CHECK (payment_type IN ('tree_setup','subscription','additional_tree')),
  status             TEXT NOT NULL
                     CHECK (status IN ('pending','completed','failed','refunded')),
  external_reference TEXT,
  idempotency_key    TEXT UNIQUE,       -- NEW v1.3 — prevent duplicate charges
  raw_callback       JSONB,             -- Store raw callbacks for audit
  created_at         TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_payments_user        ON payments(user_id);
CREATE INDEX idx_payments_status      ON payments(status);
CREATE INDEX idx_payments_idempotency ON payments(idempotency_key);

-- ── Family Forests ─────────────────────────────────────────────────────────
CREATE TABLE family_forests (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name         TEXT NOT NULL,
  home_tree_id UUID REFERENCES trees(id),
  created_by   UUID NOT NULL REFERENCES profiles(id),
  is_public    BOOLEAN DEFAULT FALSE,
  created_at   TIMESTAMPTZ DEFAULT NOW()
);

-- ── Triggers ───────────────────────────────────────────────────────────────

-- Auto-increment story_count (only for complete, non-deleted stories)
CREATE OR REPLACE FUNCTION increment_story_count()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.processing_status = 'complete' AND NEW.deleted_at IS NULL THEN
    UPDATE trees SET story_count = story_count + 1, updated_at = NOW()
    WHERE id = NEW.tree_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER on_story_complete
  AFTER UPDATE OF processing_status ON stories
  FOR EACH ROW
  WHEN (OLD.processing_status != 'complete' AND NEW.processing_status = 'complete')
  EXECUTE FUNCTION increment_story_count();

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION touch_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER touch_profiles BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
CREATE TRIGGER touch_trees    BEFORE UPDATE ON trees    FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
CREATE TRIGGER touch_stories  BEFORE UPDATE ON stories  FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

-- Optimistic locking — increment version on every update
CREATE OR REPLACE FUNCTION increment_version()
RETURNS TRIGGER AS $$
BEGIN NEW.version = OLD.version + 1; RETURN NEW; END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER version_trees   BEFORE UPDATE ON trees   FOR EACH ROW EXECUTE FUNCTION increment_version();
CREATE TRIGGER version_stories BEFORE UPDATE ON stories FOR EACH ROW EXECUTE FUNCTION increment_version();
```

---

## 16. BACKEND API REFERENCE

### Standard Response Shape

```typescript
// Success
{ success: true, data: T, meta?: { page?, total?, ... } }

// Error
{ success: false, error: { code: string, message: string, field?: string } }
```

### Auth

```
POST /api/auth/send-otp            { phone }
POST /api/auth/verify-otp          { phone, otp, device_id }
POST /api/auth/register-email      { email, password, full_name, device_id }
POST /api/auth/login-email         { email, password, device_id }
POST /api/auth/refresh             { refresh_token, device_id }
POST /api/auth/logout              { refresh_token }
GET  /api/auth/me
```

### Trees

```
POST   /api/trees
GET    /api/trees                  ?deleted=false (default hides soft-deleted)
GET    /api/trees/featured
GET    /api/trees/:id
PATCH  /api/trees/:id              { ...fields, version }  ← optimistic lock check
DELETE /api/trees/:id              → sets deleted_at (soft delete)
```

### Stories

```
POST   /api/trees/:treeId/stories  multipart: { content_text?, audio?, photos[], content_type }
GET    /api/trees/:treeId/stories  ?category=&status=complete&contributor=
GET    /api/trees/:treeId/stories/:id
PATCH  /api/trees/:treeId/stories/:id  { ...fields, version }  ← optimistic lock
DELETE /api/trees/:treeId/stories/:id  → sets deleted_at (soft delete)
PATCH  /api/trees/:treeId/stories/:id/shadow
```

### AI Prompts

```
GET  /api/trees/:treeId/prompt/today
POST /api/trees/:treeId/prompt/:id/answer  { story_id }
```

### Chat (Socket.io + HTTP fallback)

```
// Socket events
chat:message  { treeId, message, history[] }  →  chat:chunk { text }  →  chat:done

// HTTP SSE fallback
POST /api/chat/:treeId/message  { message, history[] }  → SSE stream
```

### Voice

```
POST /api/voice/transcribe    multipart: { audio }  →  { text }
POST /api/voice/synthesise    { text, voice_id? }   →  { audio_url }
```

### Generate

```
POST /api/generate                 { treeId, type, chapter, length, privacy, idempotency_key }
                                   Checks generation limits first
                                   →  { job_id, media_id }
GET  /api/generate/:jobId/status   →  { status, progress, result_url? }
```

### Media

```
GET    /api/trees/:treeId/media     ?privacy=public
PATCH  /api/media/:id/privacy       { privacy }
DELETE /api/media/:id
```

### Contributors

```
POST   /api/trees/:treeId/invite   { phone_or_email, role }
GET    /api/trees/:treeId/contributors
DELETE /api/trees/:treeId/contributors/:id
```

### Payments

```
POST /api/payments/mpesa/initiate   { amount, phone, treeId, planType, idempotency_key }
POST /api/payments/mpesa/callback   (Daraja webhook — public)
POST /api/payments/stripe/intent    { amount, currency, planType, idempotency_key }
POST /api/payments/stripe/webhook   (Stripe webhook — public)
GET  /api/payments/status/:paymentId
```

### Profile

```
PATCH /api/profile
POST  /api/profile/avatar          multipart: { image }
POST  /api/profile/voice-sample    multipart: { audio }
PATCH /api/profile/notifications
PATCH /api/profile/device-token    { token, platform }
```

### Streaks

```
GET  /api/trees/:treeId/streak
POST /api/trees/:treeId/water
```

---

## 17. RATE LIMITING

All rate limiting uses Redis with the key pattern `rate:{userId}:{endpoint}`.

### Limits Table

| Endpoint / Type | Limit | Window | Scope |
|---|---|---|---|
| `POST /api/auth/send-otp` | 5 requests | 1 hour | Per phone number |
| `POST /api/auth/verify-otp` | 5 attempts | Per OTP TTL | Per phone (lockout 30min after) |
| `POST /api/chat/:treeId/message` | 50 messages | Per day | Per user |
| `POST /api/voice/transcribe` | 20 minutes of audio | Per day | Per user |
| `POST /api/generate` | 2 jobs | Per day | Per user |
| `POST /api/trees/:treeId/stories` | 50 stories | Per day | Per user |
| `POST /api/profile/avatar` | 10 uploads | Per day | Per user |
| Global API | 100 requests | Per minute | Per IP |

### Implementation

```typescript
// server/middleware/rateLimit.ts
import { FastifyRequest, FastifyReply } from 'fastify';
import { redisClient } from '../services/redis';

interface RateLimitConfig {
  max:     number;
  window:  number;  // seconds
  keyFn:   (req: FastifyRequest) => string;
  message: string;
}

export function rateLimit(config: RateLimitConfig) {
  return async (req: FastifyRequest, reply: FastifyReply) => {
    const key    = `rate:${config.keyFn(req)}`;
    const count  = await redisClient.incr(key);
    if (count === 1) await redisClient.expire(key, config.window);

    reply.header('X-RateLimit-Limit',     config.max);
    reply.header('X-RateLimit-Remaining', Math.max(0, config.max - count));

    if (count > config.max) {
      const ttl = await redisClient.ttl(key);
      reply.header('Retry-After', ttl);
      return reply.status(429).send({
        success: false,
        error: { code: 'RATE_LIMITED', message: config.message },
      });
    }
  };
}

// Usage examples:
app.post('/api/auth/send-otp', {
  preHandler: rateLimit({
    max:     5,
    window:  3600,
    keyFn:   req => `otp:${(req.body as any).phone}`,
    message: 'Too many OTP requests. Try again in 1 hour.',
  }),
}, sendOtpHandler);

app.post('/api/chat/:treeId/message', {
  preHandler: rateLimit({
    max:     50,
    window:  86400,
    keyFn:   req => `chat:${req.user.id}`,
    message: 'Daily chat limit reached (50 messages/day).',
  }),
}, chatHandler);
```

---

## 18. FILE STORAGE ARCHITECTURE

### MinIO Buckets (on Server B)

| Bucket | Contents | Policy | Max Size |
|---|---|---|---|
| `voice-notes` | Story voice recordings | Private — presigned URLs | 50MB |
| `voice-samples` | User voice samples | Private — presigned URLs | 20MB |
| `story-photos` | Story photos | Private — presigned URLs | 10MB each |
| `profile-avatars` | Profile photos | Public | 5MB |
| `generated-audio` | ElevenLabs audiobooks | Privacy-controlled presigned | 200MB |
| `generated-video` | Grok Aurora videos | Privacy-controlled presigned | 500MB |
| `tree-images` | NanoBanana2 illustrations | Public | 2MB |

### Server-Side Validation (NEW v1.3)

```typescript
// server/middleware/fileValidation.ts
const ALLOWED_MIME_TYPES = {
  audio: ['audio/m4a', 'audio/aac', 'audio/mpeg', 'audio/mp4', 'audio/webm'],
  image: ['image/jpeg', 'image/png', 'image/webp'],
  video: ['video/mp4', 'video/quicktime', 'video/webm'],
};

const MAX_SIZES = {
  'voice-notes':    50 * 1024 * 1024,   // 50MB
  'voice-samples':  20 * 1024 * 1024,   // 20MB
  'story-photos':   10 * 1024 * 1024,   // 10MB
  'profile-avatars': 5 * 1024 * 1024,   //  5MB
};

const DAILY_UPLOAD_LIMITS = {
  'story-photos':   20,   // max 20 photo uploads per user per day
  'voice-notes':    10,   // max 10 voice recordings per day
};

export async function validateUpload(params: {
  userId:    string;
  bucket:    string;
  mimeType:  string;
  sizeBytes: number;
  fileType:  keyof typeof ALLOWED_MIME_TYPES;
}): Promise<void> {
  // 1. MIME type check
  if (!ALLOWED_MIME_TYPES[params.fileType].includes(params.mimeType)) {
    throw new ValidationError(`File type ${params.mimeType} not allowed.`);
  }

  // 2. Size check
  const maxSize = MAX_SIZES[params.bucket as keyof typeof MAX_SIZES];
  if (maxSize && params.sizeBytes > maxSize) {
    throw new ValidationError(`File exceeds maximum size of ${maxSize / 1024 / 1024}MB.`);
  }

  // 3. Daily upload limit check
  const dailyLimit = DAILY_UPLOAD_LIMITS[params.bucket as keyof typeof DAILY_UPLOAD_LIMITS];
  if (dailyLimit) {
    const today = new Date().toISOString().slice(0, 10);
    const key   = `uploads:${params.userId}:${params.bucket}:${today}`;
    const count = await redisClient.incr(key);
    if (count === 1) await redisClient.expire(key, 86400);
    if (count > dailyLimit) {
      throw new RateLimitError(`Daily upload limit (${dailyLimit}) reached for this type.`);
    }
  }
}
```

### File Naming Convention

```
voice-notes/{treeId}/{storyId}/{timestamp}.m4a
voice-samples/{userId}/sample_{timestamp}.m4a
story-photos/{treeId}/{storyId}/{index}_{timestamp}.jpg
profile-avatars/{userId}/avatar.jpg
generated-audio/{treeId}/{mediaId}.mp3
generated-video/{treeId}/{mediaId}.mp4
tree-images/{species}_stage{N}_{timestamp}.png
```

---

## 19. OBSERVABILITY

### Logging — pino (Fastify native)

```typescript
// server/logger.ts
import pino from 'pino';

export const logger = pino({
  level: process.env.LOG_LEVEL ?? 'info',
  transport: process.env.NODE_ENV === 'development'
    ? { target: 'pino-pretty' }
    : undefined,
  redact: ['req.headers.authorization', 'password', 'password_hash', 'otp'],
});

// Every log line includes:
// { time, level, requestId, userId?, jobId?, treeId?, message }
```

### Error Tracking — Sentry

```typescript
// server/app.ts
import * as Sentry from '@sentry/node';

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.NODE_ENV,
  tracesSampleRate: 0.1,   // 10% of requests
  integrations: [
    Sentry.fastifyIntegration(),
    Sentry.postgresIntegration(),
  ],
});
```

### Metrics — Prometheus + Grafana

```typescript
// server/metrics.ts
import { register, Counter, Histogram, Gauge } from 'prom-client';

export const httpRequestDuration = new Histogram({
  name:    'http_request_duration_seconds',
  help:    'Duration of HTTP requests',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.05, 0.1, 0.3, 0.5, 1, 2, 5],
});

export const activeWebsockets = new Gauge({
  name: 'active_websocket_connections',
  help: 'Number of active Socket.io connections',
});

export const jobsProcessed = new Counter({
  name:       'bullmq_jobs_processed_total',
  help:       'Total BullMQ jobs processed',
  labelNames: ['queue', 'status'],
});

export const aiCostEstimate = new Counter({
  name:       'ai_api_cost_usd_total',
  help:       'Estimated AI API spend in USD',
  labelNames: ['model', 'operation'],
});

// Metrics endpoint (Server A only, internal or Grafana-accessible)
app.get('/metrics', async (req, reply) => {
  reply.header('Content-Type', register.contentType);
  return register.metrics();
});
```

**Key Grafana dashboards to build:**
- API request rate + error rate + p95 latency
- Active WebSocket connections
- BullMQ queue depths (audio, video, transcription, embeddings)
- AI cost per day (track by model + operation)
- Storage usage (MinIO bucket sizes)
- DB query performance (pg_stat_statements)
- Active subscriptions + trial conversions

---

## 20. ENVIRONMENT VARIABLES

### Server A (.env)

```bash
# Server
NODE_ENV=production
PORT=3000
WS_PORT=3001
API_BASE_URL=https://api.familyforest.app
LOG_LEVEL=info

# JWT
JWT_PRIVATE_KEY_PATH=/run/secrets/jwt_private.pem
JWT_PUBLIC_KEY_PATH=/run/secrets/jwt_public.pem

# Database (Server B via Hetzner VPC)
DATABASE_URL=postgresql://ff_user:${POSTGRES_PASSWORD}@10.0.0.2:5432/familyforest

# Redis (Server B via VPC)
REDIS_URL=redis://:${REDIS_PASSWORD}@10.0.0.2:6379

# MinIO (Server B via VPC)
MINIO_ENDPOINT=10.0.0.2
MINIO_PORT=9000
MINIO_ACCESS_KEY=...
MINIO_SECRET_KEY=...
MINIO_PUBLIC_URL=https://storage.familyforest.app

# OpenAI
OPENAI_API_KEY=sk-...

# ElevenLabs
ELEVENLABS_API_KEY=...
ELEVENLABS_DEFAULT_VOICE_ID=pNInz6obpgDQGcFmaJgB

# xAI (Grok Aurora)
XAI_API_KEY=xai-...

# NanoBanana2
BANANA_API_KEY=...

# M-Pesa Daraja
MPESA_CONSUMER_KEY=...
MPESA_CONSUMER_SECRET=...
MPESA_SHORTCODE=...
MPESA_PASSKEY=...
MPESA_ENVIRONMENT=production

# Stripe
STRIPE_SECRET_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...

# Africa's Talking (SMS OTP)
AT_API_KEY=...
AT_USERNAME=familyforest

# Push Notifications
APNS_KEY_ID=...
APNS_TEAM_ID=...
APNS_KEY_PATH=/run/secrets/apns_key.p8
FCM_SERVICE_ACCOUNT_PATH=/run/secrets/fcm_service_account.json

# Observability
SENTRY_DSN=https://...@sentry.io/...
```

### Mobile App (.env — Expo)

```bash
EXPO_PUBLIC_API_URL=https://api.familyforest.app
EXPO_PUBLIC_WS_URL=wss://api.familyforest.app
EXPO_PUBLIC_STORAGE_URL=https://storage.familyforest.app
EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_...
EXPO_PUBLIC_APP_ENV=production
```

---

## 21. SERVER CONFIGURATION

### Docker Compose — Server A (App Layer)

```yaml
# docker-compose.server-a.yml
version: '3.9'

services:
  nginx:
    image: nginx:1.26-alpine
    ports: ["80:80", "443:443"]
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf:ro
      - certbot_certs:/etc/letsencrypt:ro
    depends_on: [api, websocket]
    restart: always

  api:
    build: ./server
    command: node dist/app.js
    env_file: .env
    restart: always
    logging:
      driver: json-file
      options: { max-size: "50m", max-file: "5" }

  websocket:
    build: ./server
    command: node dist/socket.js
    env_file: .env
    restart: always

  worker:
    build: ./server
    command: node dist/workers/index.js
    env_file: .env
    restart: always
    deploy:
      resources:
        limits:
          memory: 4G   # Prevent worker memory leaks from killing host

  prometheus:
    image: prom/prometheus:latest
    volumes:
      - ./prometheus.yml:/etc/prometheus/prometheus.yml
      - prometheus_data:/prometheus

  grafana:
    image: grafana/grafana:latest
    volumes:
      - grafana_data:/var/lib/grafana
    environment:
      GF_SERVER_ROOT_URL: https://metrics.familyforest.app
      GF_SECURITY_ADMIN_PASSWORD: ${GRAFANA_PASSWORD}

volumes:
  certbot_certs:
  prometheus_data:
  grafana_data:
```

### Docker Compose — Server B (Data Layer)

```yaml
# docker-compose.server-b.yml
version: '3.9'

services:
  postgres:
    image: pgvector/pgvector:pg16
    environment:
      POSTGRES_DB:       familyforest
      POSTGRES_USER:     ff_user
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
    volumes:
      - postgres_data:/var/lib/postgresql/data
      - ./db/init.sql:/docker-entrypoint-initdb.d/init.sql:ro
      - ./postgres.conf:/etc/postgresql/postgresql.conf:ro
    ports: ["5432:5432"]  # Accessible via VPC only (firewall enforced)
    restart: always
    shm_size: 1g          # Required for pgvector operations

  redis:
    image: redis:7-alpine
    command: >
      redis-server
      --requirepass ${REDIS_PASSWORD}
      --bind 0.0.0.0
      --protected-mode no
      --maxmemory 8gb
      --maxmemory-policy allkeys-lru
    volumes:
      - redis_data:/data
    ports: ["6379:6379"]  # VPC only
    restart: always

  minio:
    image: minio/minio:latest
    command: server /data --console-address ":9001"
    environment:
      MINIO_ROOT_USER:     ${MINIO_ROOT_USER}
      MINIO_ROOT_PASSWORD: ${MINIO_ROOT_PASSWORD}
    volumes:
      - minio_data:/data
    ports:
      - "9000:9000"   # VPC only
      - "9001:9001"   # Admin console — block externally
    restart: always

volumes:
  postgres_data:
  redis_data:
  minio_data:
```

### Nginx (Server A)

```nginx
upstream api_servers {
  ip_hash;           # NEW v1.3 — sticky sessions for WebSocket scaling
  server api:3000;
  server websocket:3001;
}

server {
  listen 443 ssl http2;
  server_name api.familyforest.app;

  ssl_certificate     /etc/letsencrypt/live/familyforest.app/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/familyforest.app/privkey.pem;
  ssl_protocols       TLSv1.2 TLSv1.3;
  ssl_ciphers         ECDHE-RSA-AES256-GCM-SHA512:DHE-RSA-AES256-GCM-SHA512;

  client_max_body_size 60M;    # Allow voice + photo uploads

  location / {
    proxy_pass         http://api:3000;
    proxy_http_version 1.1;
    proxy_set_header   Upgrade $http_upgrade;
    proxy_set_header   Connection 'upgrade';
    proxy_set_header   Host $host;
    proxy_set_header   X-Real-IP $remote_addr;
    proxy_set_header   X-Request-ID $request_id;
    proxy_cache_bypass $http_upgrade;
    proxy_read_timeout 300s;   # Allow long-running SSE streams
  }
}

server {
  listen 443 ssl http2;
  server_name storage.familyforest.app;

  ssl_certificate     /etc/letsencrypt/live/familyforest.app/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/familyforest.app/privkey.pem;

  # Serve MinIO public buckets directly via VPC
  location / {
    proxy_pass       http://10.0.0.2:9000;
    proxy_set_header Host $host;
  }
}

# Redirect HTTP → HTTPS
server {
  listen 80;
  server_name api.familyforest.app storage.familyforest.app;
  return 301 https://$host$request_uri;
}
```

### Backup Strategy — Hardened (NEW v1.3)

```bash
#!/bin/bash
# /opt/backup.sh — runs daily at 02:00 on Server B

DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/var/backups/familyforest"
REMOTE_VOLUME="hetzner-backup-volume"   # Attached Hetzner backup volume

mkdir -p $BACKUP_DIR

# 1. PostgreSQL dump
pg_dump -U ff_user familyforest | gzip > $BACKUP_DIR/pg_$DATE.sql.gz

# 2. Encrypt the backup
gpg --batch --yes --passphrase-file /run/secrets/backup_passphrase \
    --symmetric --cipher-algo AES256 \
    $BACKUP_DIR/pg_$DATE.sql.gz

rm $BACKUP_DIR/pg_$DATE.sql.gz   # Remove unencrypted

# 3. Copy to remote Hetzner volume (mounted at /mnt/backup)
cp $BACKUP_DIR/pg_$DATE.sql.gz.gpg /mnt/backup/

# 4. Optional: also push to S3-compatible remote
# aws s3 cp $BACKUP_DIR/pg_$DATE.sql.gz.gpg s3://ff-backups/ \
#   --endpoint-url https://s3.hetzner.com

# 5. Retain 30 days locally, 90 days on remote
find $BACKUP_DIR -name "*.gpg" -mtime +30 -delete
find /mnt/backup -name "*.gpg" -mtime +90 -delete

echo "Backup completed: pg_$DATE.sql.gz.gpg"
```

```bash
# Crontab on Server B:
0 2 * * * /opt/backup.sh >> /var/log/backup.log 2>&1
```

---

## 22. PROJECT STRUCTURE

```
family-forest/
│
├── app/                                   ← Expo Router (React Native)
│   ├── _layout.tsx                        ← Root: auth guard, Sentry init
│   ├── (auth)/
│   │   └── onboarding/
│   └── (tabs)/
│       ├── home/
│       ├── capture/
│       ├── archive/
│       ├── chat/
│       ├── browse/
│       └── invite/
│
├── components/
│   ├── tree/
│   │   ├── TreeCanvas.tsx                 ← React Native Skia
│   │   └── ChildTree.tsx
│   ├── ui/
│   │   ├── GlassModal.tsx
│   │   ├── Toggle.tsx
│   │   ├── PrivacyPicker.tsx
│   │   ├── AvatarOrb.tsx
│   │   ├── QuestionCard.tsx
│   │   └── ProgressDots.tsx
│   ├── profile/
│   │   ├── ProfilePanel.tsx
│   │   ├── AccountModal.tsx
│   │   ├── VoiceModal.tsx
│   │   ├── SubscriptionModal.tsx
│   │   ├── PaymentModal.tsx
│   │   └── NotificationsModal.tsx
│   ├── WaveformVisualiser.tsx
│   ├── AudioPlayer.tsx
│   └── ContributionBar.tsx
│
├── hooks/
│   ├── useTree.ts
│   ├── useStories.ts
│   ├── useStreak.ts
│   ├── useAuth.ts
│   ├── useChatSocket.ts
│   └── useProfile.ts
│
├── stores/                                ← Zustand
│   ├── authStore.ts
│   ├── treeStore.ts
│   ├── profileStore.ts
│   └── uiStore.ts
│
├── lib/
│   ├── api.ts                             ← Axios + JWT interceptor + refresh rotation
│   ├── socket.ts                          ← Socket.io singleton
│   ├── colors.ts
│   └── treeSpecies.ts
│
├── schemas/                               ← Zod schemas (shared client + server)
│   ├── auth.ts
│   ├── story.ts
│   ├── tree.ts
│   ├── payment.ts
│   └── generate.ts
│
├── server/                                ← Fastify API (Server A)
│   ├── src/
│   │   ├── app.ts                         ← Fastify init + plugin registration + Sentry
│   │   ├── socket.ts                      ← Socket.io + Redis adapter
│   │   ├── routes/
│   │   │   ├── auth.ts
│   │   │   ├── trees.ts
│   │   │   ├── stories.ts
│   │   │   ├── prompts.ts
│   │   │   ├── chat.ts
│   │   │   ├── voice.ts
│   │   │   ├── generate.ts
│   │   │   ├── media.ts
│   │   │   ├── contributors.ts
│   │   │   ├── payments.ts
│   │   │   └── profile.ts
│   │   ├── services/
│   │   │   ├── openai.ts                  ← GPT-4.1 nano/mini + Whisper + embeddings
│   │   │   ├── elevenlabs.ts
│   │   │   ├── grokAurora.ts
│   │   │   ├── nanoBanana.ts
│   │   │   ├── mpesa.ts
│   │   │   ├── stripe.ts
│   │   │   ├── storage.ts                 ← MinIO client
│   │   │   ├── sms.ts                     ← Africa's Talking OTP
│   │   │   └── push.ts                    ← APNS + FCM
│   │   ├── workers/
│   │   │   ├── index.ts                   ← Start all workers
│   │   │   ├── promptWorker.ts
│   │   │   ├── transcribeWorker.ts
│   │   │   ├── classifyWorker.ts
│   │   │   ├── embedWorker.ts
│   │   │   ├── audiobookWorker.ts
│   │   │   ├── videoWorker.ts
│   │   │   ├── notificationWorker.ts
│   │   │   ├── mpesaRetryWorker.ts
│   │   │   ├── reconciliationWorker.ts
│   │   │   └── maintenanceWorker.ts       ← pgvector reindex, cleanup
│   │   ├── middleware/
│   │   │   ├── auth.ts                    ← JWT verify
│   │   │   ├── rateLimit.ts               ← Redis rate limiter
│   │   │   └── fileValidation.ts          ← MIME + size + daily quota
│   │   ├── db/
│   │   │   ├── index.ts                   ← pg Pool (connects to Server B via VPC)
│   │   │   └── queries/
│   │   └── metrics.ts                     ← Prometheus counters + histograms
│   └── Dockerfile
│
├── db/
│   └── init.sql                           ← Full schema (§15)
│
├── schemas/                               ← Shared Zod schemas
│
├── docker-compose.server-a.yml
├── docker-compose.server-b.yml
├── nginx.conf
└── .env.example
```

---

## 23. V1.3 SCOPE & OUT OF SCOPE

### ✅ In Scope for V1.3

**Infrastructure:**
- [ ] 2-server Hetzner setup (Server A: app, Server B: data)
- [ ] Hetzner VPC private network between servers
- [ ] Server B: no public internet access
- [ ] Nginx with ip_hash sticky sessions
- [ ] Socket.io with Redis adapter
- [ ] Custom JWT RS256 + Redis session binding + OTP lockout
- [ ] PostgreSQL 16 + pgvector on Server B
- [ ] Redis on Server B (sessions + BullMQ + rate limiting)
- [ ] MinIO on Server B
- [ ] Encrypted remote backups to Hetzner backup volume
- [ ] Prometheus + Grafana on Server A

**Application:**
- [ ] All V1.2 app features (tree canvas, capture, archive, chat, browse, generate, profile)
- [ ] `processing_status` column on stories with proper state machine
- [ ] Generation limits (1 audio + 1 video/month) with `generation_usage` table
- [ ] Redis rate limiting on all endpoints (7 limit rules)
- [ ] Zod validation on all API endpoints
- [ ] Soft delete (`deleted_at`) on stories, trees, profiles
- [ ] `version` field + optimistic locking on trees and stories
- [ ] Payment idempotency keys
- [ ] M-Pesa retry worker + reconciliation worker
- [ ] Grace period logic (3 days after payment failure)
- [ ] BullMQ concurrency limits (video: 2, audiobook: 3)
- [ ] BullMQ priority queues (paid > trial)
- [ ] Job retry with exponential backoff (3 attempts)
- [ ] MinIO server-side MIME + size + daily quota validation
- [ ] pino structured logging (request ID, user ID, job ID)
- [ ] Sentry error tracking
- [ ] Prometheus metrics (HTTP, WebSocket, BullMQ, AI cost)
- [ ] pgvector weekly reindex job
- [ ] Only `complete` stories used in chat + semantic search

### ❌ Out of Scope — V2+

- ElevenLabs voice cloning for chatbot responses (voice sample collected in V1.3, used in V2)
- Large-format art print ordering
- Family Forest graph view
- Web app
- Offline mode
- 3D/VR family forest
- Virus scanning on uploads (future)
- Multi-region deployment

---

## 24. AGENT BUILD ORDER

### Phase 1 — Server Infrastructure

1. **Server B setup** — Ubuntu 24.04, Docker Compose, ufw firewall (internal ports only, no public access)
2. **PostgreSQL** — `pgvector/pgvector:pg16` container, run `db/init.sql`, verify vector extension
3. **Redis** — container, password-protected, bind to VPC IP only, verify BullMQ connection
4. **MinIO** — container, create all buckets, set public/private policies
5. **Server A setup** — Ubuntu 24.04, Docker Compose, ufw (80, 443, 22 only)
6. **Nginx** — config with ip_hash, SSL via Let's Encrypt, verify VPC connectivity to Server B
7. **JWT keypair** — RS256 keygen, store as Docker secrets
8. **VPC connectivity test** — Server A → Server B ping on all required ports

### Phase 2 — API Foundation

9. **Fastify scaffold** — TypeScript, pino logging, Sentry, Prometheus metrics endpoint
10. **Zod schemas** — shared schemas for all entities (used by both routes and client)
11. **Database pool** — pg Pool pointing at Server B VPC IP, test queries
12. **Redis client** — connection to Server B, test pub/sub
13. **Auth routes** — OTP flow with lockout, email/password, JWT issue/refresh, session binding
14. **JWT middleware** — RS256 verification on all protected routes
15. **Rate limit middleware** — Redis-backed, apply to all auth routes immediately
16. **File validation middleware** — MIME, size, daily quota
17. **Profile routes** — CRUD + avatar + voice sample
18. **Tree routes** — CRUD + soft delete + version check + featured trees
19. **Payment routes** — M-Pesa Daraja + Stripe + idempotency + webhooks
20. **Story routes** — multipart create + list (with processing_status filter) + soft delete + version

### Phase 3 — BullMQ Workers

21. **Worker scaffold** — BullMQ queues, retry policy, priority, concurrency limits
22. **Transcription worker** — Whisper → update story content_text + status='processing'
23. **Classification worker** — GPT-4.1 nano → update tree_part + archive_category
24. **Embedding worker** — text-embedding-3-small → update embedding + status='complete'
25. **Story count trigger** — verify DB trigger fires only on 'complete' status transition
26. **Prompt worker** — GPT-4.1 nano cron, timezone-aware, prompt_bank fallback
27. **Audiobook worker** — GPT-4.1 mini script + ElevenLabs TTS + MinIO store
28. **Video worker** — GPT-4.1 mini script + Grok Aurora + poll completion + MinIO
29. **Notification worker** — APNS + FCM, all 8 notification types
30. **M-Pesa retry worker** — retry failed callbacks with backoff
31. **Reconciliation worker** — nightly payment status reconciliation
32. **Maintenance worker** — pgvector weekly reindex, cleanup deleted records

### Phase 4 — Socket.io + Generation API

33. **Socket.io server** — Redis adapter, auth handshake, `chat:message` → stream → `chat:done`
34. **Chat route** — SSE fallback, semantic search (complete stories only), stream response
35. **Voice routes** — transcribe + synthesise
36. **Generate route** — limit check → enqueue → return job_id + media_id
37. **Job status polling** — `GET /api/generate/:jobId/status`
38. **Media routes** — list, privacy update, delete

### Phase 5 — Mobile App

39. **Expo setup** — TypeScript, Expo Router, Zustand, Zod, fonts, colour constants
40. **API client** — Axios + JWT interceptor + automatic refresh token rotation
41. **Socket.io client** — singleton with auth, reconnect handling
42. **Design system** — GlassModal, Toggle, PrivacyPicker, AvatarOrb, QuestionCard
43. **Auth flow** — Welcome → Register → OTP → onboarding placeholder
44. **Onboarding** — all 7 steps, species picker, payment, first watering
45. **Tree Canvas** — React Native Skia, Baobab first, then all species *(hardest component)*
46. **Home screen** — tree + stats + contribution bar + action buttons + streak strip
47. **Capture** — 4-card carousel + voice + text + photo attach + processing_status awareness
48. **Story Done screen**
49. **Archive** — category filters + story cards + processing_status indicators + generate CTA
50. **Story Detail** — read + edit + optimistic lock (send version, handle 409 conflict)
51. **Chat text mode** — Socket.io streaming
52. **Chat voice mode** — mic record → transcribe → chatbot → TTS → play
53. **Browse** — public figures + media count chips
54. **Avatar Detail** — 4-tile grid + media shelves
55. **Generate flow** — 4 steps + limit check UI + polling + player
56. **Profile system** — all 5 glass modals
57. **Push notifications** — device token registration, foreground/background handling

### Phase 6 — QA & Deploy

58. **QA** — full flows iOS + Android, payment sandbox (M-Pesa sandbox + Stripe test), rate limit testing, generation limit testing
59. **Load test** — k6 or Artillery on chat + story submission endpoints
60. **EAS Build** — configure `eas.json`, submit to App Store + Play Store
61. **Monitoring** — verify Grafana dashboards, Sentry alerts, backup verification

---

## 25. 80/20 BUILD TIME ANALYSIS

> **The 20% of work that will consume 80% of the total build time.**
> Plan your sprints around these. Everything else is relatively straightforward.

### The Hard 20%

---

#### 1. Tree Canvas (React Native Skia) — `~15% of total build time`

**Why it's hard:**
- Most complex component in the entire app
- 12+ species, each with unique canopy shape, leaf type, fruit style, bark texture
- 6 growth stages per species = 72+ visual states
- Shadow states (dry leaves, broken branches, diseased fruits) add further variants
- Skia runs on a separate thread — state synchronisation with React is non-trivial
- Animation (breathe idle + growth spring + particle burst) requires Reanimated + Skia coordination
- Child trees positioned dynamically beside main trunk

**Mitigation:**
Build one species (Baobab) completely first. Extract the visual config pattern. Then implement remaining species as config objects. Don't start other screens until this works.

---

#### 2. BullMQ Worker Pipeline + Processing Status State Machine — `~12% of total`

**Why it's hard:**
- 5 sequential async steps per story (create → transcribe → classify → embed → complete)
- Each step can fail independently — partial failures must be handled gracefully
- `processing_status` must stay accurate across crashes and retries
- Worker concurrency + priority + backoff must be tuned so one slow video job doesn't starve prompt workers
- All downstream features (chat, search, archive) depend on `processing_status = 'complete'`

**Mitigation:**
Build and test the full pipeline before building any AI feature that consumes its output. Mock Whisper + OpenAI responses during development to test the state machine independently.

---

#### 3. Custom JWT Auth + Session Management — `~10% of total`

**Why it's hard:**
- RS256 keygen + distribution across Docker secrets
- Refresh token rotation (new token issued on every refresh — must handle race conditions)
- Session binding (device_id + user_agent mismatch detection without locking out users who change networks)
- OTP lockout (5 attempts, 30min lock) — Redis key TTL management
- Access token expiry + silent refresh in the mobile client without interrupting ongoing requests (Axios interceptor race condition if multiple requests fire simultaneously)

**Mitigation:**
Write and test auth completely in isolation before building any other route. The Axios interceptor refresh token race condition is well-documented — use a queued refresh pattern (one refresh call, multiple waiting requests).

---

#### 4. M-Pesa Daraja Integration — `~8% of total`

**Why it's hard:**
- Sandbox vs production environments have different phone number formats
- Callback URL must be publicly reachable during development (use ngrok or deploy early)
- Daraja callbacks are unreliable — retry logic is non-optional
- STK Push confirmation is async and can arrive minutes later
- Idempotency key must prevent double-charging on network timeout + retry
- Payment status must be propagated to the mobile client in real-time (Socket.io event)

**Mitigation:**
Stand up the M-Pesa routes on a staging server with a public URL from day one. Test with Safaricom sandbox immediately. Do not leave M-Pesa for last.

---

#### 5. Socket.io Streaming Chat + Redis Adapter — `~8% of total`

**Why it's hard:**
- Redis adapter for horizontal scaling adds connection complexity
- Streaming GPT responses via Socket.io requires proper backpressure handling
- Semantic search (pgvector) + story filtering (complete only) must be fast enough for real-time feel
- Voice chat adds a 3-step pipeline (record → transcribe → respond → TTS → play) that must all complete within a reasonable time window
- Client must handle reconnections gracefully without losing message history

**Mitigation:**
Test the streaming pipeline end-to-end before building the UI. The bottleneck is ElevenLabs TTS latency for voice chat — buffer and stream audio chunks where possible.

---

#### 6. Hetzner 2-Server VPC Setup + Security Hardening — `~8% of total`

**Why it's hard:**
- Hetzner VPC setup, private IP assignment, and firewall rules must be exactly right — one misconfigured rule exposes the database publicly
- Server B's PostgreSQL + Redis + MinIO must be unreachable from the internet
- Nginx on Server A must proxy correctly to Server B's MinIO for file serving
- SSL cert covers multiple subdomains (api.familyforest.app + storage.familyforest.app)
- Docker network configuration on each server must isolate containers correctly

**Mitigation:**
Set up Server B first with zero public ports. Verify from the internet that no ports are open. Then set up Server A and test VPC connectivity. Document the exact Hetzner VPC configuration step by step.

---

#### 7. Video Generation Pipeline (Grok Aurora) — `~7% of total`

**Why it's hard:**
- Grok Aurora is a relatively new API — documentation may change
- Video generation is async with variable completion times (polling required)
- Poll-with-backoff logic must not overwhelm the xAI API rate limits
- Generated video files are large (up to 500MB) — download, store in MinIO, serve via presigned URL
- The 4-step flow on mobile (select → generate → poll → player) must handle all failure states gracefully

**Mitigation:**
Build a mock video job first (return a test MP4 immediately) to validate the full pipeline. Swap in real Grok Aurora only once the end-to-end flow works.

---

#### 8. ElevenLabs Audiobook Generation — `~5% of total`

**Why it's hard:**
- GPT-4.1 mini must produce a coherent long-form narrative from fragmented story inputs
- ElevenLabs TTS for long texts requires chunking (API has character limits per request)
- Audio chunks must be concatenated correctly before storing
- Voice quality varies based on voice_settings — tuning required

**Mitigation:**
Chunk the script into 2,500-character segments, TTS each, concatenate with ffmpeg on the worker server.

---

### Summary Table

| Component | Time % | Dependency Risk |
|---|---|---|
| Tree Canvas (Skia) | ~15% | Blocks all visual development |
| BullMQ Worker Pipeline | ~12% | Blocks chat, search, archive |
| JWT Auth + Session Mgmt | ~10% | Blocks every other route |
| M-Pesa Daraja | ~8% | Blocks subscription activation |
| Socket.io Chat + Redis Adapter | ~8% | Blocks chat feature |
| Hetzner 2-Server VPC Setup | ~8% | Blocks all deployment |
| Grok Aurora Video Pipeline | ~7% | Blocks generate feature |
| ElevenLabs Audiobook | ~5% | Blocks generate feature |
| **Total critical path** | **~73%** | |
| Everything else | ~27% | Straightforward once above done |

### Build Sprint Recommendation

```
Sprint 1 (Weeks 1–2): Infrastructure + Auth
  → Hetzner 2-server VPC
  → PostgreSQL + Redis + MinIO
  → JWT auth end-to-end
  → Payment routes (M-Pesa + Stripe)

Sprint 2 (Weeks 3–4): Workers + AI Pipeline
  → All BullMQ workers
  → Story processing_status state machine
  → Prompt generation + classification + embedding

Sprint 3 (Weeks 5–6): Tree Canvas + Core UI
  → Tree Canvas (Skia) — Baobab first
  → Home screen, Capture, Archive, Story Detail

Sprint 4 (Weeks 7–8): Chat + Generate + Browse
  → Socket.io chat (text + voice)
  → Generate flow (audiobook + video)
  → Browse + Avatar Detail + Player

Sprint 5 (Weeks 9–10): Profile + Polish + QA
  → Profile glass modals (5 modals)
  → Rate limiting + observability verification
  → Full QA + EAS Build + submit
```

---

*Family Forest PRD v1.3 (Self-Hosted, Production-Hardened) — Jambo AI Studio — 2026*
*Infrastructure: Hetzner 2-server VPC · PostgreSQL 16 + pgvector · Redis 7 · MinIO · Fastify · Socket.io*
*AI Stack: OpenAI GPT-4.1 nano/mini · Whisper · text-embedding-3-small · ElevenLabs · Grok Aurora · NanoBanana2*
*Security: Custom JWT RS256 · Session binding · OTP lockout · Rate limiting · Soft delete · Idempotency*
*Next: PRD v2.0 — ElevenLabs Voice Cloning · Large-Format Print · HeyGen Video Avatar*

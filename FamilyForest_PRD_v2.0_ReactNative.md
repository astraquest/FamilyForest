# Family Forest — PRD v2.0 (React Native rebuild)
Jambo AI Studio · supersedes PRD v1.0–v1.3 · for an AI coding agent (Claude Code / Codex)

**Sources of truth, in order:** (1) this doc, (2) the server v0 in `family-forest-server.zip` (`server/src/index.js`, `db/init.sql`), (3) the HTML mockup (visual + behaviour reference only).
**Status tags:** `[BUILT]` exists and was tested in server v0 · `[PLANNED]` must be built (server and/or app) · `[DECIDE]` open decision.
**Rule for the agent:** do not invent features. If something is not here, ask or leave it out.

---

## 1. Product in one page
Family Forest lets someone capture the life stories of a person they love (usually an aging parent), shown as a tree that grows with every story. Later the stories power a chat avatar, audiobooks and short films.
- **Who:** adult children capturing parents/grandparents; Kenya first, then Africa. Phone-first, M-Pesa-first.
- **Modes (`tree.mode`):** `autobiography` · `biography` · `family_forest`.
- **Core loop:** daily question → answer by voice or text (+ optional photo) → story is processed → tree grows → family can chat with / listen to it.
- **Tagline:** "Cryogenics for stories."
- **Pricing (planned gating):** tree setup KSh 5,000 once · Monthly KSh 1,000 (7-day free trial) · Annual KSh 10,800 · USD $50 / $10 / $108.
- **Non-goals for this rebuild:** web app, offline editing, shadow-states (broken branch etc.), print ordering, voice cloning, multi-tree per user.

## 2. Stack (decided)
| Area | Choice |
|---|---|
| App | React Native + **latest stable Expo SDK**, TypeScript strict, Expo Router, EAS Build |
| Server data | TanStack Query (cache, optimistic edits, polling) · Zustand (session + UI only) |
| UI | `react-native-svg` for the tree, Reanimated 3, `expo-blur` + `@gorhom/bottom-sheet` for glass sheets, `react-native-confetti-cannon`, `expo-haptics` |
| Fonts | `@expo-google-fonts/playfair-display`, `crimson-pro`, `dm-sans` |
| Media | `expo-audio` (record/play), `expo-video`, `expo-image-picker`, `expo-image-manipulator` (max 1500px, quality 0.85). `expo-av` is deprecated — do not use |
| Secure | `expo-secure-store` (tokens, device id), `expo-crypto` (`randomUUID`) |
| Push / links | `expo-notifications`, `expo-linking` (`familyforest://join/:code`) |
| Payments | M-Pesa Daraja STK push (server-side) · `@stripe/stripe-react-native` — see §10 store-policy risk |
| Backend | Self-hosted on Hetzner: Fastify 5, Postgres 16, JWT access + rotating refresh `[BUILT]`. MinIO, Redis/BullMQ, pgvector `[PLANNED]` |
| AI (providers behind adapters, IDs via env) | OpenAI small-tier model for classify/chat · OpenAI Whisper (`whisper-1`) for speech-to-text · ElevenLabs for audio · Grok Imagine for video · Nano Banana 2 for images. `[DECIDE]` verify each API's availability, model ID, clip-length and price before building M10; never hard-code IDs |

Env (app): `EXPO_PUBLIC_API_URL`. All secrets stay on the server.

## 3. Design tokens (dark theme only in v1)
```ts
export const color = {
  teal:'#2A9D8F', tealDark:'#1E7A6E', tealLight:'#3DBFB0',
  sand:'#E9C46A', orange:'#F4A261', coral:'#E76F51',
  bg:'#1A3040', mid:'#1E3D50', panel:'#253F52', surface:'#2D4F64',
  cream:'#FDF6E3', muted:'#5A8090', mutedLight:'#7AAABB', white:'#FFFFFF',
};
```
- **Type:** titles Playfair Display 700 (screen 26, card 17–22) · story/quote text Crimson Pro italic 15–18, line-height ≥1.5 · UI/labels/buttons DM Sans 600–700; labels 10–11 uppercase, letter-spacing .08em.
- **Shape:** cards radius 16, border 1.5 `surface`; selected card border `tealLight`, fill teal @19%; primary button = gradient teal→tealLight, radius 14, height ≥48; ghost button = sand @13% fill, sand border @40%.
- **Glass sheet:** blur 28, bg `rgba(22,42,58,.92)`, border `rgba(61,191,176,.18)`, radius 28 top, grabber 36×4, back/close top-left; stacked sheets show ← back.
- **Motion:** tree breathe 4s (scale 1→1.025); screen enter fade+8px; sheet spring; confetti 2.5s; respect Reduce Motion (disable loops, keep fades).
- **Touch:** min 44×44pt; every icon-only button has `accessibilityLabel`; support Dynamic Type up to 130%.
- **Tab bar:** My Tree · Archive · Browse · **Me** (opens profile sheet, is not a route). Active: lifted icon, 3px top indicator, teal.

## 4. Domain rules (implement as pure, unit-tested TS in `src/domain/`)
**4.1 Growth stage** from count of `complete` stories: 0 Seed · 1–5 Sprout · 6–15 Seedling · 16–35 Young Tree · 36–70 Mature Tree · 71+ Ancient Tree (stages 1–6).

**4.2 Categories ↔ tree parts `[DECIDE → recommended]`** one-to-one so every category is tappable (this changes v1.3 and the mockup):
Childhood=roots · Career=trunk · Faith=bark · Family=branches + child trees · Hobbies=leaves · Community=flowers · Legacy=fruit · Wisdom=crown. Tapping a part opens Archive filtered to its category. Users never pick a tree part; the server assigns `category`.

**4.3 Story processing (server-owned)** `pending → processing → complete | failed`. Only `complete` stories count toward growth, appear in chat, generation and public views. Editing a story sets it back to `pending` (count dips until reprocessed). UI: `pending/processing` = "Processing" chip, `failed` = "Failed — retry" chip.

**4.4 Streak ("watering")** one watering per local calendar day = first story of that day. Missed 1 day: grace (nudge). Missed 2: newest leaves yellow/dry + falling leaves. Missed 3+: streak resets to 0. Three consecutive waterings restore leaves. Day boundary uses `profiles.tz_offset`.

**4.5 Daily question** `[PLANNED server; app falls back to client]` Pick the category with the fewest `complete` stories (tie → fixed order Childhood, Career, Faith, Community, Hobbies, Legacy, Family, Wisdom), then a question from the bank not used before. Card on Home until answered; after answering shows "Watered today". Bank ≥5 variants per category; seed templates (`{n}` = subject name):
Childhood "What do you remember most about the home where {n} grew up?" · Career "What did {n} believe their work truly meant, beyond earning a living?" · Faith "What did {n} believe in deeply, even when life was hard?" · Community "Who would say {n} changed their life, and why?" · Hobbies "What did {n} do purely for joy?" · Legacy "If {n} could leave one sentence for great-grandchildren, what would it be?" · Family "How did {n} show love, not in words but in actions?" · Wisdom "What is the hardest lesson {n} ever learned?"
Capture also offers 4 fixed cards: Childhood & Roots, Career & Purpose, Faith & Values, Your Own Story (blank).

**4.6 Badges** (server awards, returns `badges_new[]`; app celebrates each once): First Seed (first story) · Faithful Waterer (7-day streak) · River Flow (30-day) · The Storyteller (10 stories) · Elder's Voice (50) · Forest Builder (3+ members invited) · Voice Keeper (5 voice stories) · Memory Keeper (10 photos). Extra celebrations (no badge): stage change, 25 and 100 stories.

**4.7 Generation limits** 1 audiobook + 1 video per user per calendar month, reserved at request, released if the job fails. UI shows "N/1 used" and the reset date when exhausted.

**4.8 Privacy of creations** `private` (just me) · `family` (owner + members) · `public` (listed on that figure's/tree's public page). Changeable any time from the player.

**4.9 Roles** `owner` full control · `contributor` add stories, listen, chat · `viewer` read/listen/chat only.

**4.10 Species silhouettes** (SVG components, one per species; colour = canopy; dry state tints leaves `#B3A25E`):
mugumo wide dome + hanging aerial roots · baobab bottle trunk + sparse clustered crown · mvule tall oval · nandi round + red blossoms · acacia/fever/mgunga umbrella (fever trunk `#C9C06A`) · croton bushy low clusters · olive gnarled trunk + silver clusters · bamboo stalks · coconut curved trunk + fronds · moringa drooping branches.
Colours: mugumo `#2A9D8F` baobab `#1E8A7A` mvule `#F4A261` nandi `#E76F51` acacia `#E9C46A` croton `#3DBFB0` olive `#6E9A6F` fever `#9BBF6B` bamboo `#7FA650` coconut `#C9A94B` moringa `#7FB069` mgunga `#B8A058`.
Child trees (stage ≥3) stand either side; tapping = Family. Seed (stage 1) is a pulsing orb.

## 5. Types
```ts
type Category='Childhood'|'Career'|'Faith'|'Community'|'Hobbies'|'Legacy'|'Family'|'Wisdom';
type Status='pending'|'processing'|'complete'|'failed';
interface User{id:string;phone:string|null;email:string|null;full_name:string}
interface Tree{id:string;subject_name:string;species:Species;mode:'autobiography'|'biography'|'family_forest';alive:boolean;story_count:number}
interface Story{id:string;text:string;category:Category|null;status:Status;version:number;created_at:string;contributor_name:string;
  photo_url?:string;audio_url?:string;content_type:'text'|'voice'}  // photo/audio PLANNED
interface Me{user:User;tree:Tree|null;stories:Story[];streak:{current:number;watered_today:boolean};
  badges?:string[];entitlements?:Entitlements;members?:Member[]}
interface Member{id:string;name:string;role:'owner'|'contributor'|'viewer';share_pct:number;pending:boolean}
interface Creation{id:string;type:'audio'|'video';chapter:string;length:'short'|'medium'|'long';status:'queued'|'processing'|'completed'|'failed';
  file_url?:string;duration_sec?:number;privacy:'private'|'family'|'public';created_at:string}
interface Entitlements{plan:'trial'|'monthly'|'annual'|'none';renews_at?:string;trial_ends_at?:string;grace_ends_at?:string;setup_paid:boolean}
```

## 6. API contract
All under `/api`, JSON, `Authorization: Bearer <access>`. Errors: `{error:string}` with 4xx; show `error` verbatim in the UI.

**6.1 `[BUILT]`**
| Method + path | Notes |
|---|---|
| `GET /health` | `{ok:true}` |
| `POST /auth/send-otp {phone}` | 5 codes/hour/phone; phone normalised (`07…`→`+254…`) |
| `POST /auth/verify-otp {phone,code,device}` | → `{access,refresh}`; 5 wrong tries lock 30 min; creates profile on first login |
| `POST /auth/refresh {refresh,device}` | rotates; wrong device revokes all sessions |
| `POST /auth/logout {refresh}` | |
| `GET /me` | → `Me` (≤500 stories, newest first) |
| `PATCH /me {full_name?,email?}` | 409 on duplicate email |
| `POST /trees {subject_name,species,mode,alive}` | one tree per user (409 otherwise) |
| `POST /trees/:id/stories {text,category?,type}` | 201 `{story}` status `pending`; also waters the tree |
| `PATCH /trees/:id/stories/:sid {text,version}` | 409 if version stale → show "changed elsewhere", refetch |
| `DELETE /trees/:id/stories/:sid` | soft delete |

**6.2 `[PLANNED]` server work, in build order**
1. **Patches to v0:** `/me` must use the profile's `tz_offset` (currently fixed UTC+3); `PUT /me/device {push_token,platform,tz_offset}`; cursor pagination `GET /trees/:id/stories?cursor=&category=`; `POST …/stories/:sid/retry`; `badges_new[]` on story create; `notification_prefs` on `/me`; `DELETE /me` (account + data deletion, required by Apple) and `POST /me/export`.
2. **Media:** `POST /media/presign {kind:'photo'|'voice'|'voice_sample'|'avatar',mime,bytes}` → `{asset_id,upload_url,headers}`; client PUTs straight to MinIO; `POST /media/:id/complete` (server verifies size + MIME). Limits: photo 10MB, voice 50MB, sample 20MB, avatar 5MB; allowlist `image/jpeg|png|webp`, `audio/m4a|mp4|aac|mpeg`; daily caps 20 photos / 10 voice per user. Stories accept `photo_asset_ids[]`, `audio_asset_id` (voice story may have empty text — server transcribes with Whisper, then classifies).
3. **Daily question:** `GET /trees/:id/prompt/today` → `{id,category,text,answered}` (LLM with bank fallback).
4. **Invites:** `POST /trees/:id/invites {contact,role}` → `{invite,link}`; `GET /invites/:code` (preview, unauthenticated); `POST /invites/:code/accept`; `GET /trees/:id/members`; `DELETE /trees/:id/members/:id`. Contributors may add stories to the tree; `contributor_name` shows who.
5. **Chat:** `POST /trees/:id/chat {message,history[≤10]}` → SSE `data:{text}` chunks then `[DONE]`. 50 messages/day/user. Retrieval: `complete`, non-deleted stories only (keyword first, pgvector later).
6. **Voice chat:** `POST /voice/transcribe` (multipart audio ≤2 min) → `{text}`; `POST /voice/speak {text}` → `{audio_url}`. 20 min audio/day/user.
7. **Generate:** `POST /trees/:id/generate {type,chapter,length,privacy,idempotency_key}` → 202 `{creation}`; `GET /creations/:id` (poll 3s); `GET /trees/:id/creations`; `PATCH /creations/:id {privacy}`; `DELETE`. Max 2 jobs/day. 402 when monthly limit hit.
8. **Payments:** `GET /me/entitlements`; `POST /payments/mpesa {plan,phone,idempotency_key}` → `{payment_id}` (STK push); `GET /payments/:id` → `pending|completed|failed`; `POST /payments/stripe/intent`; `POST /subscription/cancel`. Webhooks/callbacks are server-only. Daily reconciliation job; 3-day grace on failed renewal.
9. **Browse (feature-flagged off):** `GET /public/trees`, `GET /public/trees/:id` — see §11.

**6.3 Realtime:** no WebSocket in v1. Poll `/me` every 2s while any story is `pending|processing` (stop when none), poll creations every 3s while generating. SSE for chat only.

## 7. App architecture
```
app/                         Expo Router
  _layout.tsx                fonts, QueryClient, session gate, push setup
  (auth)/welcome|phone|otp
  (onboarding)/who|about|species|payment|first-seed|sprout
  (tabs)/_layout.tsx         tree(index) | archive | browse | me (opens sheet)
  (tabs)/archive/index|[id]
  (tabs)/browse/index|[figureId]
  capture | capture-done | chat | invite | create | player/[id]
src/
  api/        client.ts (fetch wrapper), hooks per resource (useMe, useCreateStory…)
  domain/     stage.ts streak.ts dailyQuestion.ts badges.ts categories.ts (+ *.test.ts)
  components/ tree/ (TreeCanvas + 12 species), ui/ (Card, Chip, Button, GlassSheet, Toggle, PrivacyPicker, AvatarOrb, Waveform, ProgressBar), sheets/
  stores/     session.ts ui.ts
  theme/      tokens.ts
```
- **Session gate:** no token → `(auth)`; token + no tree → `(onboarding)`; token + tree → `(tabs)`.
- **Auth/network:** tokens + `deviceId` (generated once, kept in SecureStore). One **single-flight** refresh: concurrent 401s await the same refresh promise (server revokes on reuse, so parallel refreshes sign users out). On refresh failure → clear session → welcome.
- **Query rules:** `me` is the root query. Story create/edit are optimistic (insert with `pending`), then reconcile from the server. Edit sends `version`; on 409 refetch and tell the user.
- **Sheets:** Profile → Details · Voice · Plan → Payment · Notifications · Achievements. Sheets are modals over the current tab.
- **Celebration queue:** one overlay at a time (badge, stage, 25/100); confetti + haptic; auto-dismiss 3.5s; never replay for already-earned badges.
- **Errors:** every network call has loading, empty and error states; error toast shows server `error`; retry button on lists.
- **Analytics (minimal, self-hosted):** `signup`, `onboarding_complete`, `story_created {mode,hasPhoto}`, `daily_question_answered`, `chat_message`, `generate_requested {type}`, `invite_sent`, `payment_started/succeeded {method}`.

## 8. Screens
Format: purpose → UI → states/edges → data.

**Welcome** — seed orb (pulse), gradient title, "Plant your first tree", "Sign in".
**Phone / OTP** — phone input (+254 default, validate ≥10 digits); 6-digit code (autofill `oneTimeCode`), "Resend code" (disabled 30s). Errors inline in coral. Progress bar across onboarding steps (1–6).
**Who for** — 3 cards: Myself / Someone I love / My family → `mode`.
**About** — name (required; this name is used everywhere), nickname, DOB (optional), "Still with us?" toggle → `alive`.
**Species** — live tree preview (hotspots disabled), 12 species cards (colour dot, name, one-line descriptor) → `species`.
**Payment** `[PLANNED gating]` — setup KSh 5,000 + trial/plan summary; M-Pesa (phone field, "Check your phone" waiting state, poll payment) or card (Stripe sheet). Until payments exist: skip behind a feature flag.
**First seed** — "In one sentence, describe {name} to someone who has never met them." Text or voice; requires one of them → creates tree + first story. Then **Sprout** screen (sprout tree, "Enter your forest") and a stage celebration.
**Home (My Tree)** — header "{name}'s Tree" + species · stage; "+ Invite". Tree fills the space; tappable parts per §4.2 (haptic); hint text; yellow/dry + falling leaves when streak ≥2 missed. Bottom panel (rounded top): stat tiles Stories / Streak / Family; contribution bar (segments by member share); daily-question card (or "Watered today"); buttons **Chat Avatar** · **Add Story**. Pull-to-refresh.
**Capture** — Cards 1–4 with ‹ › + dots (or the daily question when opened from Home: tag "Today"). Choose **Voice** (hold or tap to record, live timer + waveform, playback preview, re-record) or **Text** (multiline, 2000 chars, counter). Optional photo (picker, compress, thumbnail, remove). Save disabled until content; errors inline. Note: "We place your story on the right branch automatically." → creates story → **Capture done** (tree grew, streak, "See the tree" / "Answer another question").
**Archive** — filter chips (All + 8 categories); "Create audiobook or video" banner; "Your creations" shelf (family-scoped); story cards (category chip, status chip, 2-line preview, contributor, relative date, thumbnail if photo). Empty state per filter.
**Story detail** — photo, full text (Crimson italic), contributor/date, play audio if voice; **Edit** (textarea, save, cancel; version conflict message); retry if failed; delete (confirm).
**Chat** — header: avatar orb + name + "AI avatar · answers only from documented stories" disclosure (always visible); buttons Voice · Create. Starter chips on empty ("Tell me about your childhood"…). Bubbles (user right, avatar left italic), typing dots, SSE streaming. Answers only from `complete` stories; if nothing relevant: "I do not remember that. Perhaps someone can add it to my tree." Rate-limit message at 50/day. **Voice mode**: full-screen orb + waveform + mic toggle; pipeline record → transcribe → chat → speak → play.
**Invite** — member list (initial avatar, name, role, share % or "Invite pending" + Resend); contact field (phone/email), role chips Contributor/Viewer, **Send via WhatsApp/SMS** (native share with link), **Copy invite link**. Deep link opens app → accept screen.
**Create (generate)** — 4 steps, progress dots, back clears step: Format (Audiobook/Video, shows N/1 used or "resets on the 1st") → Chapter (Full Life Story, Early Childhood, School Years, Career Beginnings, Marriage & Family, Greatest Achievements, Later Years & Wisdom, Final Legacy; shows "Using N completed stories") → Length (Short ~5 min, Medium ~15, Long 30+) → Review + privacy + **Create**. Then staged progress (audio: Gathering stories → Writing narration → Recording voice; video adds Generating scenes) driven by real job status. Done: privacy picker, **Play now**, **Done**. Failure: message + retry (limit released).
**Player** — audio: circular art; video: expo-video with captions; title, subject · duration; **real** file playback (seek bar, play/pause, ±15s, speed 1×/1.25×/1.5×); privacy picker persists via PATCH.
**Browse** `[flagged off]` — search, "Featured trees" cards → **Avatar detail**: header (name, role, stage, story count, bio), 2×2 tiles (Chat, Voice chat, Audiobook, Video), shelves of public creations.
**Profile sheet (Me)** — avatar (photo or orb), name, email, plan badge; tiles: My details · My voice · My plan · Notifications; Achievements row (n/8); Sign out; Delete account (confirm, calls `DELETE /me`).
**My details** — avatar upload (picker → presign → upload), full name, email (validate), phone (read-only; it is the login). Save → PATCH.
**My voice** — record 30–60s or upload m4a/mp3, playback, replace/delete; stored as `voice_sample` (used for future voice features; consent text shown).
**My plan / Payment** — current plan + renewal/trial end, Monthly vs Annual cards, "Current" tag, Confirm & pay (disabled if already on plan), Cancel plan; payment as above; success state.
**Notifications** — 4 toggles: Daily watering (9AM local), Streak warning, Family activity, Tree milestones → `notification_prefs`. OS permission requested after onboarding, not before.
**Achievements** — 2-col grid of 8 badges (earned bright, locked greyscale with requirement text).

## 9. Media & AI pipelines `[PLANNED]`
- **Voice story:** record (m4a, 64kbps) → presign → upload → `POST story {audio_asset_id}` → server: Whisper → `text` → classify → `complete`. Show "Transcribing…" in the card.
- **Classify:** small OpenAI model, prompt returns exactly one of the 8 categories; keyword fallback exists in v0.
- **Chat prompt rules:** speak as the subject in first person; use only retrieved stories; never invent facts; admit when unknown; always-visible "AI recreation" label. If subject is a living person, the owner must have enabled chat (consent flag).
- **Audiobook:** assemble `complete` stories for the chapter → LLM narration script (word targets 750 / 2,250 / 4,500) using only story facts → ElevenLabs TTS in ≤2,500-char chunks → concatenate (ffmpeg) → MinIO → `completed`.
- **Video:** image provider makes scene stills from stories (text + user photos preferred) → narration audio as above → server assembles an mp4 (ffmpeg, slow pan/zoom + captions). Recommended over one long generated clip because provider clip lengths are short `[DECIDE]`.
- **Queues:** BullMQ on Redis; retries 3 with exponential backoff; concurrency audio 3 / video 2; paid users first; every job writes status transitions.
- **Cost guard:** per-user limits in §4.7 and §6.2; log provider cost per job.

## 10. Payments & entitlements `[PLANNED]`
- Server is the only source of entitlement. App calls `GET /me/entitlements` after any payment event; features gate on it (tree creation requires `setup_paid`; generation requires active/trial).
- M-Pesa: STK push → poll `GET /payments/:id`. Every payment request carries a client `idempotency_key`. Callback retries + nightly reconciliation server-side.
- States: `trial → active → grace (3 days, full access + banner) → expired`.
- **`[DECIDE]` Store billing policy (blocking for release):** Apple and Google generally require their own in-app purchase for digital subscriptions sold inside an app; selling via M-Pesa/Stripe in-app can get the app rejected. Options: (a) IAP/Play Billing for the subscription and M-Pesa on the web, (b) use any region-specific alternative-billing programs after checking current terms, (c) pay on the web and sign in on the app. Decide before M11 and verify current policy text.

## 11. Compliance & safety (get counsel to confirm before launch)
- **Kenya Data Protection Act 2019:** register with the ODPC as controller/processor; privacy policy + in-app consent; lawful basis for stories about third parties and deceased persons; data subject access/deletion (`DELETE /me`, `POST /me/export`). Treat **voice samples as sensitive/biometric**: explicit opt-in, no use beyond the stated purpose, deletable.
- **AI recreations of real people:** always label "AI recreation based on documented stories"; no fabricated quotes; the owner of a tree must attest they have the right to create it; takedown path for family/estate.
- **Public figures in Browse (feature flag `public_figures_enabled=false`):** do not launch without legal review (right of publicity / defamation / estate permission). Content only from licensed, public-domain or explicitly cleared sources, with citations. The mockup's named figures and sample media are placeholders — do not ship them.
- **Content moderation:** report button on public creations; server rejects empty/oversized input; no minors' data in public trees.
- **Security:** TLS everywhere; DB/Redis/MinIO never public; secrets only on server; PII redacted from logs; account deletion cascades to files.

## 12. Quality bars
- Cold start to interactive ≤2.5s on a mid-range Android; list scroll 60fps; tree idle animation uses native-driver/Reanimated, not JS timers.
- Domain unit tests: stage, streak (incl. timezone edge), daily question rotation, badge awards, category↔part mapping.
- E2E (Maestro): onboarding → first seed; add text story → processing → complete → tree grows; edit story conflict; chat refuses unknown; generate limit reached; sign out/in restores state.
- Accessibility: screen-reader order, 44pt targets, contrast ≥4.5:1 for text on `panel`/`bg`, captions for video.
- Offline: read cached `me`; mutations show "No connection" and do not queue in v1.

## 13. Build order (each milestone ends with "Done when")
Milestones M0–M6 run against **server v0 as shipped** plus the 6.2-step-1 patches.
- **M0 Scaffold:** Expo + TS + Router, tokens, fonts, ESLint, EAS profiles, env. *Done when* a themed empty app runs on iOS + Android dev builds.
- **M1 Session:** phone OTP, SecureStore tokens, device id, single-flight refresh, gate by state. *Done when* sign-in survives app restart and a forced 401 refreshes once.
- **M2 Onboarding:** who/about/species/first-seed/sprout; payment screen behind a flag. *Done when* a new user ends on Home with a seedling and one story.
- **M3 Tree + Home:** TreeCanvas (Baobab first, then all 12 species), stages, hotspots, dry state, stats, contribution bar. *Done when* all stages × species render and parts navigate to the right Archive filter.
- **M4 Capture + Archive + Detail:** cards, text capture, optimistic create, polling status, filters, edit with version, delete. *Done when* a story goes processing → complete and the tree grows without a manual refresh.
- **M5 Daily question + streak + badges + celebrations** (+ server patches). *Done when* answering waters once per day and badges fire exactly once.
- **M6 Profile sheets:** details, plan view (read-only until M11), notifications, achievements, sign out, delete account. *Done when* each sheet saves and survives restart.
- **M7 Media:** photo upload (+ avatar), voice recording + upload + transcription, voice sample. *Server first (6.2-2).* *Done when* a voice story becomes text and a photo shows in detail.
- **M8 Chat:** text SSE, then voice chat. *Done when* answers only reference complete stories and unknown questions get the "I do not remember" reply.
- **M9 Invites + members:** links, roles, accept flow, contribution %. *Done when* a second device joins as contributor and its stories show their name.
- **M10 Generate + Player:** jobs, staged progress from real status, library shelf, real audio/video playback. *Done when* an audiobook plays from MinIO and the monthly limit blocks a second request.
- **M11 Payments:** entitlements, M-Pesa (+ Stripe), grace banner, cancel — after the §10 store decision.
- **M12 Browse:** only if legal sign-off exists; otherwise hide the tab.
- **M13 Hardening:** push notifications (6 triggers: daily watering, streak risk, new contributor, new story, stage reached, media ready), Sentry, E2E suite, store assets, EAS submit.

## 14. Known gaps in server v0 (fix per §6.2) and open decisions
- `/me` hard-codes UTC+3 for `watered_today`; rate limits are in-memory (single process); tokens are HS256 not RS256; `/me` returns max 500 stories; concurrent refresh can revoke a session (client must single-flight); story edit drops count until reprocessed; no media, payments, invites, chat or generation yet.
- `[DECIDE]` category↔part mapping (§4.2); store billing route (§10); public-figure launch (§11); AI provider IDs/limits (§2); whether video is assembled stills+audio (§9); one tree per user vs paid extra trees (PRD v1.3 had KSh 2,500 extra).

## 15. Do **not** port from the mockup
Browser speech synthesis playback, `localStorage`, simulated payments/invite acceptance/processing timers, canned voice transcripts, hard-coded members and percentages, demo stories, placeholder public figures and their sample media, the "Skip to demo" and "skip a day" controls, emoji avatars (use real photos with an orb fallback).

*End — Family Forest PRD v2.0 (React Native) — Jambo AI Studio.*

<div align="center">

# 🪁 KitePay

### Pay light. Fly far.

**An AI-powered UPI-style payments app with international transfers, built with Spring Boot, React and 6 AI agents.**

[![Live Demo](https://img.shields.io/badge/Live%20Demo-kitepay--theta.vercel.app-2f8f83?style=for-the-badge&logo=vercel)](https://kitepay-theta.vercel.app)

![Java](https://img.shields.io/badge/Java%2021-ED8B00?style=flat-square&logo=openjdk&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-6DB33F?style=flat-square&logo=springboot&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind%20CSS-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?style=flat-square&logo=docker&logoColor=white)
![Gemini](https://img.shields.io/badge/Google%20Gemini-8E75B2?style=flat-square&logo=googlegemini&logoColor=white)
![Tests](https://img.shields.io/badge/tests-19%20passing-brightgreen?style=flat-square)

</div>

> ⚠️ **Demo project.** KitePay uses **test money only**. It is not connected to NPCI/UPI or any bank, and moves no real money. UTR numbers on receipts are labelled **DEMO**.

> 💤 The backend runs on a free server that sleeps when idle, so **the first request can take about a minute**. After that it's fast.

---

## 📸 Screenshots

| Home (day) | Home (night) | KiteAI |
|---|---|---|
| ![Home day](docs/screenshots/05-home-day.png) | ![Home night](docs/screenshots/06-home-night.png) | ![KiteAI](docs/screenshots/08-kiteai.png) |

| Confirm + KiteGuard | Touch ID | Payment success |
|---|---|---|
| ![Confirm](docs/screenshots/10-confirm-payment.png) | ![Touch ID](docs/screenshots/11-touch-id.png) | ![Success](docs/screenshots/12-payment-success.png) |

| Proof-of-Pay receipt | Kite Strings | Snap & Split |
|---|---|---|
| ![Receipt](docs/screenshots/13-receipt-proof-of-pay.png) | ![Kite Strings](docs/screenshots/14-kite-strings.png) | ![Snap & Split](docs/screenshots/16-snap-split-result.png) |

| Kite News | Create account | Manage money |
|---|---|---|
| ![News](docs/screenshots/17-kite-news.png) | ![Sign up](docs/screenshots/01-create-account.png) | ![Manage](docs/screenshots/07-home-manage-money.png) |

---

## ✨ What makes KitePay different

### 🧵 Kite Strings: money rules in plain English
Type *"Every month on the 1st, send ₹500 to Amma"* or *"Whenever I receive money, save 10% to savings."* An LLM turns the sentence into a structured rule through **function calling**. The rule is validated server-side and then run by a scheduler, with loop protection so rules can't trigger each other forever.

### 🧾 Proof-of-Pay: fake-screenshot detection
Shopkeepers in India get fooled by edited payment screenshots. Every KitePay receipt carries a QR code signed with **HMAC-SHA256** (derived key, constant-time comparison). Scan it and KitePay tells you:
- ✅ **GENUINE**: real, and paid to you
- ⚠️ **GENUINE, NOT YOURS**: real, but paid to someone else
- ❌ **FAKE**: the amount, reference or signature has been edited

### 📸 Snap & Split
Photograph a restaurant bill. **Gemini Vision** reads the items and splits the bill between friends.

### 📰 Kite News: a daily money briefing
Five finance stories a day (RBI, UPI, scams, markets), each with a *"why it matters"* line. It has three tiers that fall back in order:
1. Gemini with Google Search grounding
2. RSS feeds (Google News + RBI press releases) parsed with an **XXE-safe** XML parser, then summarised by the LLM
3. Plain headlines

### 🌅 A living home screen
The sky card follows the real time of day (sunrise → day → sunset → night with stars). The kite climbs as you save, and day and night themes are built in.

---

## 🤖 The 6 AI agents

| Agent | What it does | Technique |
|---|---|---|
| **KiteAI Orchestrator** | Chat or voice: *"Send ₹200 to Amma"* → confirms → pays | LLM function calling, intent routing |
| **KiteGuard** | Scores every payment for fraud risk *before* any money moves, and explains why | Rule-based risk scoring + LLM explanation |
| **Support Agent** | Answers help questions from KitePay's own docs | **RAG** (Gemini embeddings + similarity search), sentiment analysis |
| **Kite Strings** | Turns English sentences into automation rules | Structured function calling + validation |
| **Snap & Split** | Reads bill photos and splits the total | Multimodal LLM (vision) |
| **Kite News** | Picks and explains the day's money news | Search grounding / RAG over RSS |

---

## 💳 Core payments
- **Pay anyone** by KitePay ID, with **idempotency keys** so a double tap never pays twice
- **Pessimistic row locks** on wallets so parallel payments can't overspend
- **Scan & Pay**: KitePay QR codes, standard `upi://pay` shop QRs, and receipt-verify QRs
- **My QR** to receive money
- **Send abroad** with live FX rates and transfer tracking
- **Bank accounts**: link up to 5 (only the **last 4 digits** are stored) and top up the wallet
- **AutoPay**: daily, weekly or monthly scheduled payments
- **Transaction history** and receipts

## 🔐 Security
- **JWT** stateless auth with Spring Security, and **BCrypt** password hashing
- **4-digit payment PIN**: hashed, easy PINs (like `1234`) rejected, **locked for 5 minutes after 3 wrong tries**
- **Touch ID / passkeys (WebAuthn)**: ES256 signature verification, challenge-response, origin and RP-ID checks
- PIN or passkey required on every money-moving endpoint, via a `HandlerInterceptor`
- Secrets come **only from environment variables**; nothing is committed to the repo

---

## 🏗️ Architecture

```mermaid
flowchart LR
    U[📱 User<br/>Browser] --> V[▲ Vercel<br/>React + Vite]
    V -- "/api/* proxy" --> R[☕ Render<br/>Spring Boot in Docker]
    R --> N[(🐘 Neon<br/>PostgreSQL)]
    R --> G[✨ Google Gemini<br/>LLM · Embeddings · Vision]
    R --> F[📡 RSS feeds<br/>RBI · Google News]
```

- **Frontend:** React (Vite), Tailwind CSS v4, axios interceptors (auto PIN prompt), Web Speech API (voice), WebAuthn, Web Audio (sounds), html5-qrcode
- **Backend:** Spring Boot 4, Java 21, Spring Security, Spring Data JPA, `@Scheduled` jobs, REST APIs
- **AI:** Google Gemini REST API: function calling, embeddings, vision and search grounding
- **Infra:** multi-stage Docker build, Render (backend), Vercel (frontend), Neon (Postgres)

---

## 🧪 Tests

```bash
cd backend && ./mvnw test
```

**19 tests passing** (JUnit 5, Mockito, AssertJ), covering:
- **Payments:** money moves correctly · insufficient balance blocked · can't pay yourself · **KiteGuard blocks high-risk payments before any wallet is locked** · **a double tap never pays twice**
- **PIN:** correct/wrong PIN · **3 wrong → locked** · even the correct PIN fails while locked · easy PINs rejected · stored as a hash
- **Proof-of-Pay:** genuine · not yours · **edited amount → FAKE** · forged signature → FAKE · different secret key → FAKE

---

## 🚀 Run it locally

**You need:** Java 21, Node 20+, Docker (for Postgres) and a Gemini API key.

```bash
# 1. Database
docker run -d --name kitepay-db -p 5432:5432 \
  -e POSTGRES_DB=kitepay -e POSTGRES_USER=kitepay -e POSTGRES_PASSWORD=kitepay postgres:16

# 2. Backend (put your key in your shell profile, never in the code)
export GEMINI_API_KEY=your_key_here
cd backend && ./mvnw spring-boot:run

# 3. Frontend (new terminal)
cd frontend && npm install && npm run dev
```

Open **http://localhost:5173** 🪁

### Environment variables (production)

| Variable | Purpose |
|---|---|
| `SPRING_DATASOURCE_URL` / `_USERNAME` / `_PASSWORD` | Postgres connection |
| `KITEPAY_JWT_SECRET` | JWT signing + receipt key derivation |
| `KITEPAY_AI_GEMINI_API_KEY` | Gemini API key |
| `KITEPAY_WEBAUTHN_RP_ID` / `KITEPAY_WEBAUTHN_ORIGINS` | Passkey domain |

---

## 👤 Author

**Dikshith Gowda S** · Bengaluru, India

[GitHub](https://github.com/dikshith-gowda-s) · [LinkedIn](https://www.linkedin.com/in/dikshith-gowda-s-59527436a/)

<div align="center">

*If you like KitePay, leave a ⭐. It helps a lot!*

</div>

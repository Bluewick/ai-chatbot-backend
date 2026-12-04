<a id="readme-top"></a>

<div align="center">

  <h1>AI-Powered Real-Time Chatbot — Backend</h1>

  <p>
    Production-ready <strong>Express 5</strong>, <strong>Socket.IO</strong>, and <strong>PostgreSQL</strong> backend powering real-time streaming AI conversations with <strong>Google Gemini</strong>.
  </p>

  <p>
    <a href="https://ai-chatbot-frontend-seven-blush.vercel.app/">
      <img src="https://img.shields.io/badge/Live_App-Vercel-000000?logo=vercel&logoColor=white" alt="Live Frontend Deployment">
    </a>
    <img src="https://img.shields.io/badge/Express-5.x-000000?logo=express&logoColor=white" alt="Express 5">
    <img src="https://img.shields.io/badge/Socket.IO-4.8-010101?logo=socketdotio&logoColor=white" alt="Socket.IO 4.8">
    <img src="https://img.shields.io/badge/Google_Gemini-2.5_Flash-4285F4?logo=googlegemini&logoColor=white" alt="Google Gemini">
    <img src="https://img.shields.io/badge/PostgreSQL-16+-4169E1?logo=postgresql&logoColor=white" alt="PostgreSQL">
    <img src="https://img.shields.io/badge/License-ISC-blue.svg" alt="License: ISC">
  </p>

  <p>
    <a href="https://ai-chatbot-frontend-seven-blush.vercel.app/"><strong>🚀 Live Deployment</strong></a> ·
    <a href="#quickstart">Quickstart</a> ·
    <a href="#architecture">Architecture</a> ·
    <a href="#rest-api-reference">REST API</a> ·
    <a href="#websocket-events-socketio">WebSocket Events</a> ·
    <a href="https://github.com/Bluewick/ai-chatbot-backend/issues">Report Bug</a>
  </p>

</div>

---

## 🌐 Live Deployment

Experience the full real-time AI chatbot application live in your browser:

- **Live Web Application:** [https://ai-chatbot-frontend-seven-blush.vercel.app/](https://ai-chatbot-frontend-seven-blush.vercel.app/)

---

## ✨ Key Capabilities

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>⚡ Real-Time Token Streaming</h3>
      <p>Bidirectional WebSocket streaming via <strong>Socket.IO</strong> emits live typing states, token-by-token chunks, room-scoped multi-tab sync, and instant mid-stream cancellation via <code>AbortController</code>.</p>
    </td>
    <td width="50%" valign="top">
      <h3>🧠 Context-Aware Gemini AI</h3>
      <p>Powered by <code>@google/genai</code> (<code>gemini-2.5-flash</code> by default) with sliding context windows, automatic 3–6 word conversation title generation, and token/latency telemetry per message.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>🎨 Per-User Personalization</h3>
      <p>Customizable assistant display name, UI theme preference (<code>light</code>, <code>dark</code>, <code>system</code>), and custom system persona instructions dynamically injected into Gemini prompts.</p>
    </td>
    <td width="50%" valign="top">
      <h3>🛡️ Auth, RBAC & Rate Limiting</h3>
      <p>Stateless JWT authentication, <code>bcrypt</code> password hashing, <code>user</code> / <code>admin</code> role guards, sliding-window rate limiters across HTTP & WebSockets, and hardened HTTP headers.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>📊 Admin Analytics & Moderation</h3>
      <p>Dedicated admin endpoints for platform KPIs, time-series usage metrics, user status/role management, and aggregated AI response ratings & feedback inspection.</p>
    </td>
    <td width="50%" valign="top">
      <h3>🗄️ Relational PostgreSQL Layer</h3>
      <p>Zero-ORM PostgreSQL architecture built on parameterized queries, connection pooling, ACID transaction helpers, and cascading foreign-key integrity.</p>
    </td>
  </tr>
</table>

---

<a id="architecture"></a>

## 🏗️ Architecture

The server runs a unified HTTP + WebSocket runtime. Standard CRUD, authentication, preferences, feedback, and admin analytics flow over Express REST routes, while live AI prompt streaming runs over authenticated Socket.IO rooms (with an HTTP synchronous fallback endpoint).

```mermaid
flowchart LR
    Client["Vite + React Client (Vercel)"]

    subgraph Backend["Node.js + Express 5 Runtime"]
        Limiter["Rate Limiter & Validator"]
        REST["REST API (/api/*)"]
        WS["Socket.IO Server (JWT & Rooms)"]
        Services["Service Layer (Chat, AI, Auth, Admin)"]
    end

    DB[("PostgreSQL Pool")]
    Gemini["Google Gemini API"]

    Client -- "HTTPS JSON" --> Limiter --> REST --> Services
    Client <-- "WebSocket Stream" --> WS --> Services
    Services <-- "SQL / Transactions" --> DB
    Services <-- "Token Stream" --> Gemini
```

### Real-Time Streaming Lifecycle

```mermaid
sequenceDiagram
    actor User
    participant Client as Frontend (Socket.IO)
    participant Server as Backend (chat.socket.js)
    participant DB as PostgreSQL
    participant AI as Google Gemini API

    User->>Client: Submits prompt
    Client->>Server: emit("chat:send_message", { conversation_id, content })
    Server->>DB: Verify ownership & insert user message
    Server-->>Client: emit("chat:user_message") + ack({ success: true })
    Server-->>Client: emit("chat:ai_typing", { is_typing: true })
    Server->>AI: generateContentStream(history + systemInstruction)
    loop Token Stream
        AI-->>Server: Text delta chunk
        Server-->>Client: emit("chat:ai_chunk", { chunk })
    end
    Server->>DB: Save assistant message (tokens, latency_ms) & auto-title
    Server-->>Client: emit("chat:ai_typing", { is_typing: false })
    Server-->>Client: emit("chat:ai_complete", { message, conversation })
    Server-->>Client: emit("conversation:updated", { conversation })
```

---

## 🛠️ Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Runtime** | Node.js (ES Modules) | Asynchronous JavaScript server runtime |
| **Web Framework** | Express `^5.3.0` | REST routing, middleware pipeline, error handling |
| **Real-Time** | Socket.IO `^4.8.4` | Authenticated WebSocket rooms & live AI chunk streaming |
| **AI SDK** | `@google/genai` `^3.6.1` | Google Gemini multi-turn generation, streaming & auto-titling |
| **Database** | PostgreSQL + `pg` `^8.23.1` | Relational storage with connection pooling & transactions |
| **Security & Auth** | `jsonwebtoken` + `bcrypt` + `cors` | Stateless JWT sessions, password hashing & origin whitelisting |

---

## 📂 Project Structure

```text
ai-chatbot-backend/
├── src/
│   ├── config/                     # Environment validation, pg Pool & Gemini client
│   ├── controllers/                # Thin HTTP request/response handlers
│   ├── middleware/                 # JWT auth, RBAC, rate limiters, UUID/body validators
│   ├── models/                     # Parameterized PostgreSQL data-access queries
│   ├── routes/                     # Modular Express routers mounted under /api
│   ├── services/                   # Core business logic & Gemini stream orchestration
│   ├── sockets/                    # Socket.IO JWT middleware & chat event handlers
│   ├── utils/                      # ApiError, async_handler, JWT, response envelopes
│   └── server.js                   # Express + HTTP + Socket.IO entrypoint & graceful shutdown
└── package.json                    # Project metadata, scripts & dependencies
```

---

<a id="quickstart"></a>

## 🚀 Quickstart

### Prerequisites

- **Node.js** `v20+` (ES Modules support)
- **PostgreSQL** `v14+`
- **Google Gemini API Key** from [Google AI Studio](https://aistudio.google.com/)

### 1. Clone & Install Dependencies

```bash
git clone https://github.com/Bluewick/ai-chatbot-backend.git
cd ai-chatbot-backend
npm install
```

### 2. Configure Environment Variables

Create a `.env` file in the project root with your PostgreSQL credentials, a strong `JWT_SECRET`, and your `GEMINI_API_KEY`:

```env
PORT=5213
NODE_ENV=development
FRONTEND_URL=http://localhost:5173

DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=your_postgres_password
DB_NAME=ai-chatbot-db

JWT_SECRET=your_generated_jwt_secret
JWT_EXPIRES_IN=7d

GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-2.5-flash
GEMINI_MAX_CONTEXT_MESSAGES=20
```

> [!TIP]
> Generate a cryptographically secure `JWT_SECRET` with:
> ```bash
> openssl rand -base64 32
> ```

<details>
<summary><strong>📋 View Full Environment Variables Reference</strong></summary>

| Variable | Required | Default | Description |
| :--- | :---: | :--- | :--- |
| `PORT` | No | `5213` | HTTP & Socket.IO listening port |
| `NODE_ENV` | No | `development` | Runtime mode (`development`, `production`, `test`) |
| `FRONTEND_URL` | No | `http://localhost:5173` | Comma-separated allowed CORS origins (`*.vercel.app` is also permitted automatically) |
| `DB_HOST` | Dev | `localhost` | Local PostgreSQL host (required when `NODE_ENV != production`) |
| `DB_PORT` | Dev | `5432` | Local PostgreSQL port |
| `DB_USER` | Dev | `postgres` | Local PostgreSQL user |
| `DB_PASSWORD` | Dev | — | Local PostgreSQL password |
| `DB_NAME` | Dev | `ai-chatbot-db` | Local PostgreSQL database name |
| `DATABASE_URL` | Prod | — | Full PostgreSQL connection URI (required when `NODE_ENV=production`) |
| `DB_POOL_MAX` | No | `20` | Maximum clients in PostgreSQL connection pool |
| `JWT_SECRET` | **Yes** | — | Secret key used to sign and verify JWT tokens |
| `JWT_EXPIRES_IN` | No | `7d` | Token expiration window |
| `GEMINI_API_KEY` | **Yes** | — | Google Gemini API key for AI responses |
| `GEMINI_MODEL` | No | `gemini-2.5-flash` | Default Gemini model identifier |
| `GEMINI_MAX_CONTEXT_MESSAGES` | No | `20` | Recent messages included in multi-turn prompt context |

</details>

### 3. Set Up PostgreSQL & Start the Server

Ensure your PostgreSQL database (`ai-chatbot-db`) is running with the required schema (see [Database Schema](#-database-schema)), then launch the server:

```bash
# Development mode with hot-reload (nodemon)
npm run dev

# Production mode
npm start
```

Verify the server and database health check at `http://localhost:5213/api/health`.

---

## 📜 Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts the server with `nodemon` for automatic reload during development |
| `npm start` | Runs `node src/server.js` for production deployments |

---

<a id="rest-api-reference"></a>

## 📡 REST API Reference

All endpoints are prefixed with `/api` (except the root status probe `GET /`). Protected endpoints expect an HTTP header:

```http
Authorization: Bearer <your_jwt_token>
```

> [!NOTE]
> Request bodies accept both `snake_case` and `camelCase` field aliases (e.g., `full_name` or `fullName`, `chatbot_name` or `chatbotName`, `is_archived` or `isArchived`).

### System & Health

| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/` | Public | Basic liveness check and active environment |
| `GET` | `/api/health` | Public | Server uptime, active WebSocket count, and PostgreSQL health |

### Authentication (`/api/auth`)

| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `POST` | `/api/auth/register` | Public | Register a new user account & initialize default preferences (alias: `/signup`) |
| `POST` | `/api/auth/login` | Public | Authenticate with `email` & `password` and receive a signed JWT |
| `GET` | `/api/auth/me` | Bearer | Retrieve current authenticated user session (alias: `/profile`) |

### User Profile (`/api/users`)

| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/users/me` | Bearer | Fetch current user profile details |
| `PATCH` | `/api/users/me` | Bearer | Update `full_name` and/or `email` |
| `PATCH` | `/api/users/me/password` | Bearer | Change password (`current_password`, `new_password`) |

### Personalization Preferences (`/api/preferences`)

| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/preferences` | Bearer | Get user's `chatbot_name`, `theme`, and `system_persona` |
| `PATCH` / `PUT` | `/api/preferences` | Bearer | Update chatbot display name, UI theme (`light`/`dark`/`system`), or persona |

### Conversations & Messages (`/api/conversations`)

| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `POST` | `/api/conversations` | Bearer | Create a new conversation (`title`, `model` optional) |
| `GET` | `/api/conversations` | Bearer | List user's conversations (supports pagination & archive filtering) |
| `GET` | `/api/conversations/:id` | Bearer | Get single conversation metadata |
| `PATCH` | `/api/conversations/:id` | Bearer | Rename conversation `title` or toggle `is_archived` |
| `DELETE` | `/api/conversations/:id` | Bearer | Permanently delete conversation and cascading messages |
| `GET` | `/api/conversations/:id/messages` | Bearer | List chronological messages in a conversation |
| `POST` | `/api/conversations/:id/messages` | Bearer | Synchronous HTTP fallback: send `{ content }` and await full AI response |

### Message Feedback (`/api/feedback` & `/api/messages/:messageId/feedback`)

| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `POST` | `/api/feedback` | Bearer | Upsert feedback (`message_id`, `rating`: `-1` or `1..5`, optional `comment`) |
| `GET` | `/api/messages/:messageId/feedback` | Bearer | Get current user's rating/comment on a message (also `/api/feedback/:messageId`) |
| `PUT` / `POST` | `/api/messages/:messageId/feedback` | Bearer | Create or update feedback for a specific assistant message |
| `DELETE` | `/api/messages/:messageId/feedback` | Bearer | Remove user's feedback from a message |

### Admin Dashboard (`/api/admin`)

All `/api/admin/*` routes require both `authenticateUser` and `authorize("admin")`.

| Method | Endpoint | Role | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/admin/analytics/overview` | Admin | Platform KPIs: total users, active chats, message counts, tokens & avg latency |
| `GET` | `/api/admin/analytics/usage` | Admin | Daily time-series activity & model breakdown metrics |
| `GET` | `/api/admin/users` | Admin | Paginated user directory with search/role/status filters |
| `PATCH` | `/api/admin/users/:id/status` | Admin | Activate/deactivate user (`is_active`) or update `role` (`user` / `admin`) |
| `GET` | `/api/admin/feedback` | Admin | Paginated feed of user ratings and comments across AI responses |

### Response & Error Format

Every API endpoint returns a consistent JSON envelope:

```json
{
  "success": true,
  "message": "Resource processed successfully",
  "data": {},
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 42,
    "total_pages": 3
  }
}
```

Errors return structured machine-readable codes (`VALIDATION_ERROR`, `UNAUTHORIZED_ACCESS`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `RATE_LIMIT_EXCEEDED`, `AI_PROVIDER_ERROR`, `INTERNAL_ERROR`):

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed.",
    "details": [
      { "field": "email", "message": "email must be a valid email address." }
    ]
  }
}
```

---

<a id="websocket-events-socketio"></a>

## 🔌 WebSocket Events (Socket.IO)

Connect to the Socket.IO server with a valid JWT passed via `auth.token` (or `Authorization: Bearer <token>` handshake header):

```js
import { io } from "socket.io-client";

const socket = io("http://localhost:5213", {
  auth: { token: jwtToken },
});
```

### Client → Server Events

| Event | Payload | Ack Callback | Description |
| :--- | :--- | :---: | :--- |
| `chat:join` | `{ conversation_id }` | Yes | Verifies conversation ownership and joins `conversation:<id>` room |
| `chat:leave` | `{ conversation_id }` | Yes | Leaves `conversation:<id>` room |
| `chat:send_message` | `{ conversation_id, content }` | Yes | Saves user prompt and streams Gemini response to the conversation room |
| `chat:stop_generation` | `{ conversation_id }` | Yes | Aborts an in-flight Gemini stream via `AbortController` and saves partial output |

### Server → Client Events

| Event | Payload | Scope | Description |
| :--- | :--- | :--- | :--- |
| `chat:user_message` | `{ conversation_id, message }` | Conversation room | Broadcasts persisted user message immediately |
| `chat:ai_typing` | `{ conversation_id, is_typing }` | Conversation room | Toggles live typing indicator before/after streaming |
| `chat:ai_chunk` | `{ conversation_id, chunk }` | Conversation room | Incremental text delta emitted as Gemini generates tokens |
| `chat:ai_complete` | `{ conversation_id, message, conversation, was_aborted }` | Conversation room | Final persisted assistant message with token & latency metadata |
| `conversation:updated` | `{ conversation }` | User room (`user:<id>`) | Notifies all open tabs when title or `last_message_at` updates |
| `chat:error` | `{ code, message, details, conversation_id }` | Sender socket | Emitted when validation, rate limiting, or AI generation fails |

---

## 🗄️ Database Schema

<details>
<summary><strong>🔍 Expand Entity-Relationship Diagram & Table Overview</strong></summary>

```mermaid
erDiagram
    users ||--|| user_preferences : "has"
    users ||--o{ conversations : "owns"
    users ||--o{ message_feedback : "submits"
    conversations ||--o{ messages : "contains"
    messages ||--o{ message_feedback : "receives"

    users {
        uuid id PK
        varchar full_name
        varchar email UK
        varchar password_hash
        varchar role "user | admin"
        boolean is_active
        timestamptz last_login_at
    }

    user_preferences {
        uuid id PK
        uuid user_id FK
        varchar chatbot_name
        varchar theme "light | dark | system"
        text system_persona
    }

    conversations {
        uuid id PK
        uuid user_id FK
        varchar title
        varchar model
        boolean is_archived
        timestamptz last_message_at
    }

    messages {
        uuid id PK
        uuid conversation_id FK
        varchar sender_role "user | assistant | system"
        text content
        int prompt_tokens
        int completion_tokens
        int latency_ms
    }

    message_feedback {
        uuid id PK
        uuid message_id FK
        uuid user_id FK
        smallint rating "-1 or 1..5"
        text comment
    }
```

All tables include automatic `created_at` and `updated_at` timestamps maintained by a PostgreSQL `BEFORE UPDATE` trigger (`set_updated_at_timestamp()`), plus `ON DELETE CASCADE` foreign keys.

</details>

---

## 🔒 Security & Rate Limiting

- **Rate Limiters:**
  - **Authentication (`/api/auth/*`):** `25` requests per `15 minutes` per IP address (returns standard `RateLimit-*` and `Retry-After` headers).
  - **AI Chat Generation (HTTP & Socket.IO):** `30` prompts per `1 minute` per authenticated user ID.
- **Concurrent Stream Protection:** Prevents overlapping AI generation streams on the same `(user_id, conversation_id)` pair (`409 CONFLICT`).
- **Hardened HTTP Headers:** Sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, disables `X-Powered-By`, and enforces a `100kb` JSON body limit.
- **Graceful Shutdown:** Intercepts `SIGINT` and `SIGTERM` to cleanly close Socket.IO connections, drain in-flight HTTP requests, and release PostgreSQL pool clients.

---

## ☁️ Production Configuration

<details>
<summary><strong>🚢 Production Environment & Deployment Notes</strong></summary>

### 1. PostgreSQL Database
Provision a PostgreSQL instance, initialize the required schema tables, and obtain the `DATABASE_URL` connection URI.

### 2. Backend Service
1. Build and run commands:
   - **Install:** `npm install`
   - **Start:** `npm start`
2. Required production environment variables:
   ```env
   NODE_ENV=production
   DATABASE_URL=postgresql://user:password@host:5432/dbname
   JWT_SECRET=your_production_jwt_secret
   GEMINI_API_KEY=your_gemini_api_key
   FRONTEND_URL=https://ai-chatbot-frontend-seven-blush.vercel.app
   ```

### 3. Live Frontend
The web client is deployed at **[https://ai-chatbot-frontend-seven-blush.vercel.app/](https://ai-chatbot-frontend-seven-blush.vercel.app/)**.

</details>

---

## 📄 License

Distributed under the **ISC License**. See [`package.json`](./package.json) for details.

<p align="right">(<a href="#readme-top">back to top ↑</a>)</p>

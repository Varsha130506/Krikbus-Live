# 🏏 Krikbuzz Live

**A real-time cricket simulation and AI-powered fan engagement platform.**

Krikbuzz Live brings cricket fans together through live match updates, over-based predictions, AI-powered cricket questions, innings summaries and interactive experiences.

## 🚀 Technology Stack

- **Runtime:** Node.js 22.13+
- **Backend:** Express.js
- **Real-time Communication:** WebSocket (`ws`)
- **Database:** SQLite
- **Cloud Database:** PostgreSQL (Neon)
- **AI:** LLM API

## ✨ Features

- Real-time ball-by-ball cricket simulation.
- Live score and match updates.
- Over-based prediction system.
- Prediction scoring and leaderboard.
- AI-powered cricket Ask functionality.
- AI-generated innings summaries.
- Voice Ask using browser speech recognition.
- Real-time fan interaction.

## 🏗️ Database Architecture

Krikbuzz Live supports two database configurations:

**PostgreSQL Mode**
- Activated when `DATABASE_URL` is configured.
- Data is loaded from PostgreSQL at startup.
- Every database write is copied to PostgreSQL in order.
- Designed for persistent cloud deployment.

**SQLite Mode**
- Activated when `DATABASE_URL` is not configured.
- Uses a local SQLite database file.
- Suitable for local development and testing.

**Important:** The current implementation supports one application instance only. A crash can lose the most recent queued PostgreSQL writes.

## 🧠 Technical Design Decisions

### 1. Prediction System
- Overs are numbered starting from 1.
- Only the next unstarted over accepts predictions.
- Predictions are locked once the over begins.

### 2. Match Recovery
Every ball is stored with:
- Its score and event information.
- The simulator state.

This allows the application to resume the match correctly after a restart.

### 3. WebSocket Reconnection
The client sends its last received sequence number (`seq`).

The server:
1. Reads all later ball events.
2. Sends the missing events.
3. Subscribes the socket to live updates.

These operations happen in one synchronous block to prevent missed or reordered events.

### 4. AI Reliability

**Ask functionality:**
- The LLM selects an intent.
- SQL retrieves the actual match information.
- Application code generates the answer.

**Commentary:**
- Receives ball data as context.
- Rejects responses containing digits or unsupported claims.
- Uses a predefined template as a fallback.

The commentary filter reduces unsupported claims but does not guarantee complete factual accuracy.

## 🧪 Testing

Run unit tests:

```bash
node --test test/unit.test.js
```

The unit tests run without starting the server.

The contract test requires a running server.

## ⚙️ Installation and Setup

### Prerequisites
- Node.js 22.13+
- npm
- SQLite

### Installation

```bash
npm install
```

Create your environment file:

```bash
cp .env.example .env
```

Configure the required secrets and `LLM_MODEL` using a model supported by your provider.

Start the application:

```bash
node --env-file=.env server.js
```

## 🌐 Deployment

Deploy using a hosting provider that supports WebSockets.

Configure:
- `DATABASE_URL`
- Required AI provider credentials
- `LLM_MODEL`

**Important:** Run only one application instance with the current database synchronization implementation.

## 📊 Scalability Considerations

### What happens with 100,000 concurrent fans?

The current single-process architecture would encounter limitations in:

1. WebSocket fan-out and open socket management.
2. Memory consumption.
3. SQLite's single-writer limitation.
4. Leaderboard refetching after every over.
5. External LLM API rate limits.

### Proposed improvements

- Multiple WebSocket nodes.
- Redis Pub/Sub for message distribution.
- PostgreSQL for persistent storage.
- Cached leaderboard updates pushed once per over.
- Queued AI requests.

These are proposed improvements, not currently implemented features.

## 📋 Feature Status

| Feature | Status |
|---|---|
| Cricket simulation | Implemented |
| Ball-by-ball persistence | Implemented |
| WebSocket reconnection | Implemented |
| Prediction system | Implemented |
| AI Ask | Implemented |
| Innings summary | Implemented |
| Voice Ask | Implemented where browser speech recognition is supported |
| PostgreSQL support | Implemented |
| Redis scaling | Not implemented |
| Push notifications | Not implemented |
| PWA | Not implemented |

## 🤖 AI Usage Log

AI is used for:
- Understanding user cricket questions through intent selection.
- Generating contextual cricket commentary.
- Producing innings summaries.

Application-side SQL queries and validation are used to keep statistical answers grounded in stored match data.

## 🔐 Security

- Store credentials in environment variables.
- Never commit `.env` or API keys.
- Use `.env.example` to document required configuration.
- Keep sensitive credentials out of Git history.

## 📌 Current Limitations

- One application instance only.
- Queued PostgreSQL writes may be lost following a crash.
- Redis-based distributed scaling is not included.
- Push notifications and PWA support are not included.
- Voice Ask depends on browser speech recognition support.

## 🔮 Future Improvements

- Distributed WebSocket architecture.
- Redis-based event distribution.
- Improved leaderboard caching.
- Push notifications.
- Progressive Web App support.
- Scalable AI request processing.

---

**Krikbuzz Live – Bringing cricket fans closer to every ball.** 🏏

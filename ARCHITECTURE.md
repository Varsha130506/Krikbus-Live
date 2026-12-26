# Krikbuzz Live – System Architecture

## 1. Overview

Krikbuzz Live is a real-time cricket simulation and fan engagement platform. It allows users to follow live ball-by-ball match updates, participate in over-based predictions, view leaderboards, interact through live chat, and ask AI-powered cricket questions.

## 2. Technology Stack

- **Backend:** Node.js 22+, Express.js
- **Real-time Communication:** WebSocket (ws)
- **Database:** SQLite with PostgreSQL support (Neon)
- **Message Broker:** Redis Pub/Sub (optional)
- **AI Integration:** LLM API for cricket Q&A, commentary, innings summaries and moderation
- **Frontend:** HTML, CSS and JavaScript served through Express static files
- **Deployment:** WebSocket-compatible hosting

## 3. System Architecture

```mermaid
flowchart TD
    A[Users / Fans] --> B[Web Frontend]
    B --> C[Express.js Server]
    B <-->|WebSocket| D[WebSocket Server]

    C --> E[Authentication]
    C --> F[Match & Prediction APIs]
    C --> G[Chat & AI APIs]

    D --> H[Live Match Engine]
    H --> I[Ball-by-Ball Simulation]

    I --> J[Database Layer]
    F --> J
    E --> J
    G --> K[AI Service]

    J --> L[(SQLite / PostgreSQL)]
    H --> M[Redis Pub/Sub - Optional]
    M --> N[WebSocket Hub]
    N --> A
```

## 4. Core Components

### A. Match Simulation Engine
- Simulates cricket matches ball by ball.
- Tracks runs, wickets, overs, extras and run rate.
- Maintains innings and match state.
- Stores every ball and its resulting simulator state.
- Supports match recovery using previously stored ball data.

### B. Real-Time Communication
- Uses WebSockets for live match updates.
- Broadcasts ball events, commentary, leaderboards and chat messages.
- Supports reconnection using sequence numbers.
- Replays missed events before subscribing the client to new updates.

### C. Prediction Engine
- Allows authenticated fans to predict runs scored in an upcoming over.
- Supports three prediction categories: 0–5, 6–10 and 11+.
- Locks predictions once the over begins.
- Awards 10 points for an exact category, 3 for an adjacent category and 0 otherwise.
- Updates the leaderboard after an over is completed.

### D. AI Integration
- Provides AI-powered cricket question answering.
- Generates innings summaries using stored match statistics.
- Generates contextual match commentary.
- Includes moderation for inappropriate chat messages.
- Uses structured match data to reduce unsupported statistical answers.

### E. Authentication and Chat
- Supports user signup and login.
- Implements role-based access for fans and administrators.
- Supports real-time fan discussions.
- Applies message length validation and rate limiting.

## 5. Database Design

The database maintains the following core entities:

- **Users:** User accounts, authentication information and roles.
- **Matches:** Match and simulation state.
- **Balls:** Ball-by-ball events, scores and simulator state.
- **Predictions:** User predictions, innings, overs and points.
- **Chat:** User messages and timestamps.

SQLite is used for local operation. When DATABASE_URL is configured, PostgreSQL is used as the persistent database, with writes synchronized through the database layer.

## 6. Data Flow

1. The match engine generates a cricket delivery.
2. The resulting ball event and match state are stored.
3. The backend broadcasts the event through WebSockets.
4. Connected users receive live score updates.
5. Prediction results are calculated when an over ends.
6. Leaderboards are updated using stored prediction points.
7. AI services generate contextual commentary and innings summaries.
8. Users can interact through chat and the AI Ask feature.

## 7. Scalability and Design Trade-offs

The current implementation is designed for a lightweight deployment.

- A single application process handles simulation, API requests and WebSocket fan-out.
- Redis Pub/Sub provides an optional mechanism for distributing live messages to WebSocket hub instances.
- PostgreSQL provides persistent database support.
- Leaderboard caching, distributed WebSocket infrastructure and queued AI requests are potential improvements for larger audiences.

The current deployment should run one primary instance. Multi-instance scaling requires additional infrastructure and coordination.

## 8. Reliability and Security

- Role-based authorization protects restricted operations.
- Input validation is applied to predictions and chat.
- Chat requests are rate-limited.
- AI-generated commentary has validation and fallback handling.
- WebSocket reconnection supports missed-event recovery.
- Environment variables are used for deployment configuration and secrets.

## 9. Current Limitations

- The match simulation uses generated cricket events rather than a live external cricket data provider.
- Redis-based scaling requires additional infrastructure.
- Push notifications and PWA support are not currently included.
- AI responses depend on external model availability and rate limits.

## 10. Future Improvements

- Integrate official live cricket data providers.
- Support multiple simultaneous matches.
- Introduce distributed WebSocket infrastructure.
- Add push notifications.
- Improve leaderboard caching.
- Introduce queued AI processing for high traffic.


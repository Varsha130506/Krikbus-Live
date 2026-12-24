# Krikbuzz Live
Node 22.13+, Express, ws, SQLite.

    npm install
    cp .env.example .env      # fill in secrets and LLM_MODEL from your provider's list
    node --env-file=.env server.js

## Design notes
- Overs are numbered from 1. Only the next unstarted over accepts predictions.
- Each ball is stored with its score and the simulator state, so a restart resumes correctly.

## Walkthrough answers
**Reconnect:** the client sends its last seq. The server reads all later balls and only then subscribes the socket, in one synchronous block, so nothing is missed or reordered.

**No invented stats:** for Ask, the LLM only picks an intent; SQL data and code write the answer. Commentary gets ball data only and is rejected if it has digits or unsupported claims; a template is used instead. The filter reduces risk for commentary but is not a proof.

**100,000 fans:** the single process breaks first (fan-out loop, memory, open sockets), then SQLite's single writer, leaderboard refetches after every over, and LLM rate limits. Fix: several WebSocket nodes with Redis pub/sub, Postgres, a cached leaderboard pushed once, and queued AI calls.

## Deploying
Use a host that supports WebSockets and a persistent disk (set DB_FILE to a path on it). Run one instance only.

## Not included
Redis scaling, AI innings summary, push, PWA, voice.

# WhatsApp AI Bot

A WhatsApp group bot that combines AI-powered conversations (with RAG), League of Legends player tracking, and multimedia sharing — built with TypeScript, LangChain, and whatsapp-web.js.

## Features

- **AI Chat** — Respond to messages using OpenAI, Anthropic Claude, or Google Gemini, with retrieval-augmented generation (RAG) from indexed group chat history
- **LoL Player Tracking** — Check if tracked players are in a game, view match history, KDA, champions, and queue types via Riot Games API
- **Audio & Sticker Sharing** — Send random or named audio clips and stickers
- **Message Caching** — Maintains daily conversation cache for context-aware AI responses
- **Observability** — Optional LangSmith tracing for LLM calls

## Commands

| Command           | Description                              |
| ----------------- | ---------------------------------------- |
| `!ia <message>`   | Chat with the AI agent                   |
| `!track <player>` | Check a specific player's current game   |
| `!track`          | Check all tracked players' online status |
| `!audio`          | Send a random audio                      |
| `!audio <name>`   | Send a specific audio by name            |
| `!sticker`        | Send a random sticker                    |
| `!sticker <name>` | Send a specific sticker by name          |
| `!commands`       | List available commands                  |

## Tech Stack

- **Runtime**: Node.js (ES2022, ESM)
- **Language**: TypeScript
- **WhatsApp**: [whatsapp-web.js](https://github.com/pedroslopez/whatsapp-web.js)
- **AI/LLM**: [LangChain](https://js.langchain.com/) with OpenAI, Anthropic, and Google Gemini providers
- **Vector Store**: [ChromaDB](https://www.trychroma.com/)
- **API**: Riot Games API (League of Legends)

## Prerequisites

- Node.js 18+
- Docker & Docker Compose (for ChromaDB)
- At least one LLM API key (OpenAI, Anthropic, or Google)
- Riot Games API key (optional, for LoL features)

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Create a `.env` file in the project root:

```env
# WhatsApp Group
ID_GROUP=<group-serialized-id>
# ID_GROUP_TEST=<test-group-id>
# GROUP_NAME=<group-name>

# LLM Provider (at least one)
OPENAI_API_KEY=<your-openai-key>
LLM_OPENAI_MODEL=gpt-3.5-turbo
# ANTHROPIC_API_KEY=<your-anthropic-key>
# GOOGLE_API_KEY=<your-google-key>
LLM_TEMPERATURE=0.7
LLM_MAX_TOKENS=2000

# ChromaDB
CHROMA_HOST=localhost
CHROMA_PORT=8000

# League of Legends (optional)
API_KEY_LOL=<your-riot-api-key>

# Observability (optional)
# LANGCHAIN_TRACING_V2=true
# LANGCHAIN_API_KEY=<your-langsmith-key>

NODE_ENV=production
```

### 3. Configure members and players

```bash
# Copy example files and edit with your data
cp src/agent/members.example.ts src/agent/members.ts
cp src/api-lol/players.example.ts src/api-lol/players.ts
```

Edit `src/agent/members.ts` with group member profiles (personalities, nicknames) and `src/api-lol/players.ts` with tracked player PUUIDs.

### 4. Start ChromaDB

```bash
docker-compose up -d
```

### 5. Prepare chat history (optional)

If you have exported WhatsApp chat history, place it at `src/agent/indexer/data/original-chat-history.txt`, then run:

```bash
npm run index:hist-cleaner   # Clean raw history
npm run index:chunk           # Generate chunks for vector store
```

### 6. Start the bot

```bash
npm start
```

On first run, scan the QR code displayed in the terminal with WhatsApp to authenticate.

## Scripts

| Script                       | Description                           |
| ---------------------------- | ------------------------------------- |
| `npm start`                  | Start the bot                         |
| `npm run debug`              | Start in debug mode (uses test group) |
| `npm run typecheck`          | Run TypeScript type checking          |
| `npm run index:hist-cleaner` | Clean raw chat history                |
| `npm run index:chunk`        | Generate chunks from cleaned history  |
| `npm run index:chunk:cache`  | Generate chunks from today's cache    |

## Architecture

```
WhatsApp Group
    │
    ▼
whatsapp-web.js Client (connection/)
    │
    ├─► Message Cache (agent/cache/)
    │
    ├─► Command Router (main.ts)
    │     ├─► !ia ──► AI Agent (agent/)
    │     │            ├─► LLM Manager (OpenAI / Anthropic / Gemini)
    │     │            ├─► Vector Store (ChromaDB) ─ RAG context
    │     │            ├─► Member Profiles ─ personalization
    │     │            └─► LangSmith ─ observability
    │     │
    │     ├─► !track ──► Riot Games API (api-lol/)
    │     │
    │     └─► !audio / !sticker ──► Media Handlers (func-bot/)
    │
    └─► Indexer Pipeline (agent/indexer/)
          ├─► History Cleaner
          ├─► Chunker
          └─► ChromaDB Loader
```

## Project Structure

```
src/
├── main.ts                  # Entry point & command routing
├── utils.ts                 # Message formatting utilities
├── agent/
│   ├── agent.ts             # AI agent: LLM calls + RAG
│   ├── llm.ts               # Multi-provider LLM manager
│   ├── members.ts           # Group member profiles
│   ├── cache/               # Daily message cache
│   ├── indexer/             # Chat history indexing pipeline
│   ├── observability/       # LangSmith tracing
│   ├── prompts/             # System prompts (agent, RAG)
│   └── services/            # Vector store & document loader
├── api-lol/                 # League of Legends API integration
├── connection/              # WhatsApp client setup
├── func-bot/                # Audio, sticker & command handlers
└── types/                   # TypeScript type definitions
```

## Adding Media

- **Audios**: Place `.ogg` files in `src/func-bot/audios/`
- **Stickers**: Place image files in `src/func-bot/stickers/`

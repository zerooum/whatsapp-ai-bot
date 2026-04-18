// ─── api-lol ───────────────────────────────────────────────────────────────

export interface Champion {
  id: string;
  name: string;
}

export interface Queue {
  id: number;
  name: string;
}

export interface Player {
  name: string;
  puuid: string;
}

// ─── member-data ────────────────────────────────────────────────────────────

export interface MemberProfile {
  description: string;
  nicknames: string[];
  phone: string;
  additionalInstructions?: string;
}

export interface MemberProfileWithName extends MemberProfile {
  name: string;
}

// ─── utils / cache ────────────────────────────────────────────────────────

export interface FormattedMessage {
  text: string;
  timestamp: number;
}

export interface CacheStatistics {
  totalMessages: number;
  firstMessage: string | null;
  lastMessage: string | null;
  authors: Record<string, number>;
}

// ─── indexer / chunker ────────────────────────────────────────────────────

export interface ParsedLine {
  day: number;
  month: number;
  year: number;
  hour: number;
  minute: number;
  author: string | null;
  text: string;
  timestamp: number;
  original: string;
}

export interface ChunkMetadata {
  day: number;
  month: number;
  year: number;
  start: number;
  end: number;
  authors: string;
  messageCount: number;
}

export interface Chunk {
  content: string;
  metadata: ChunkMetadata;
}

// ─── LLM / agent ──────────────────────────────────────────────────────────

export interface LLMInfo {
  provider: string | null;
  modelName: string | null;
  temperature: number;
  maxTokens: number;
  isConfigured: boolean;
}

export interface LLMOptions {
  temperature?: number;
  maxTokens?: number;
  streaming?: boolean;
  verbose?: boolean;
}

// ─── Riot API ──────────────────────────────────────────────────────────────

export interface RiotSpectatorResponse {
  gameQueueConfigId: number;
  participants: RiotSpectatorParticipant[];
}

export interface RiotSpectatorParticipant {
  puuid: string;
  championId: number;
}

export interface RiotMatchData {
  info: RiotMatchInfo;
}

export interface RiotMatchInfo {
  gameDuration: number;
  queueId: number;
  participants: RiotMatchParticipant[];
}

export interface RiotMatchParticipant {
  puuid: string;
  kills: number;
  deaths: number;
  assists: number;
  championName: string;
  win: boolean;
  totalDamageDealtToChampions: number;
  totalMinionsKilled: number;
}

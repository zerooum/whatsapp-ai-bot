import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getPhoneToNameMap } from '../members.js';
import type { ParsedLine, Chunk, ChunkMetadata } from '../../types/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const historyPath = path.join(__dirname, 'data', 'chat-history.txt');
const cachePath = path.join(__dirname, '..', 'cache', 'cache-messages.txt');
const outputPath = path.join(__dirname, 'data', 'chunks.json');

function readLines(filePath: string): string[] {
  const raw = fs.readFileSync(filePath, 'utf-8');
  return raw
    .split(/\r?\n/)
    .map((l) => l.trimEnd())
    .filter((l) => l.trim() !== '' && !isPlaceholder(l));
}

function isPlaceholder(line: string): boolean {
  return line.includes('[CHUNKS_PROCESSING_DATE]');
}

function shouldIgnoreMessage(text: string): boolean {
  if (text.trim() === '<Mídia oculta>') return true;
  if (text.trim() === '') return true;
  if (text.includes('[CHUNKS_PROCESSING_DATE]')) return true;
  return false;
}

function truncateMessage(text: string): string {
  if (text.length > 1500) return text.substring(0, 1500) + '...';
  return text;
}

function substitutePhoneTags(text: string): string {
  const phoneMap = getPhoneToNameMap();
  return text.replace(/@(\d{12,13})/g, (_match, phone: string) => {
    const name = phoneMap[phone];
    return name ? `@${name}` : _match;
  });
}

export function parseLine(line: string): ParsedLine | null {
  const re = /^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2}) - (?:(.*?): )?(.*)$/u;
  const m = line.match(re);
  if (!m) return null;

  const [, dd, MM, yyyy, HH, mm, authorMaybe, originalText] = m;
  if (shouldIgnoreMessage(originalText)) return null;

  let text = originalText;
  text = substitutePhoneTags(text);
  text = truncateMessage(text);

  const day = Number(dd);
  const month = Number(MM);
  const year = Number(yyyy);
  const hours = Number(HH);
  const minutes = Number(mm);
  const date = new Date(year, month - 1, day, hours, minutes);

  return {
    day,
    month,
    year,
    hour: hours,
    minute: minutes,
    author: authorMaybe ?? null,
    text,
    timestamp: date.getTime(),
    original: line,
  };
}

function makeDocument(chunk: ParsedLine[]): Chunk {
  const start = chunk[0].timestamp;
  const end = chunk[chunk.length - 1].timestamp;
  const authorsSet = new Set<string>();
  const lines: string[] = [];

  for (const m of chunk) {
    if (m.author) {
      authorsSet.add(m.author);
      lines.push(`${m.author}: ${m.text}`);
    } else {
      lines.push(m.text);
    }
  }

  const metadata: ChunkMetadata = {
    day: chunk[0].day,
    month: chunk[0].month,
    year: chunk[0].year,
    start,
    end,
    authors: Array.from(authorsSet).join(','),
    messageCount: chunk.length,
  };

  return { content: lines.join('\n'), metadata };
}

function createChunks(messages: ParsedLine[]): Chunk[] {
  messages.sort((a, b) => a.timestamp - b.timestamp);

  const chunks: Chunk[] = [];
  let current: ParsedLine[] = [];
  let currentKey: string | null = null;

  for (const msg of messages) {
    const key = `${msg.year}-${String(msg.month).padStart(2, '0')}-${String(msg.day).padStart(2, '0')}`;

    if (currentKey && key !== currentKey) {
      if (current.length > 0) chunks.push(makeDocument(current));
      current = [];
    }

    currentKey = key;
    current.push(msg);

    if (current.length === 15) {
      chunks.push(makeDocument(current));
      current = [];
    }
  }

  if (current.length > 0) chunks.push(makeDocument(current));
  return chunks;
}

function getCurrentDate(): { day: number; month: number; year: number } {
  const today = new Date();
  return {
    day: today.getDate(),
    month: today.getMonth() + 1,
    year: today.getFullYear(),
  };
}

function isCurrentDay(msg: ParsedLine): boolean {
  const today = getCurrentDate();
  return (
    msg.day === today.day &&
    msg.month === today.month &&
    msg.year === today.year
  );
}

function createPlaceholder(): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const MM = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  const HH = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${dd}/${MM}/${yyyy} ${HH}:${mm} - [CHUNKS_PROCESSING_DATE]`;
}

function processCacheMessages(msgs: ParsedLine[]): {
  chunks: Chunk[];
  messagesRemaining: ParsedLine[];
} {
  const earlierMessages: ParsedLine[] = [];
  const currentDayMessages: ParsedLine[] = [];

  for (const msg of msgs) {
    if (isCurrentDay(msg)) {
      currentDayMessages.push(msg);
    } else {
      earlierMessages.push(msg);
    }
  }

  const chunks = createChunks(earlierMessages);
  return { chunks, messagesRemaining: currentDayMessages };
}

function saveRemainingMessages(messages: ParsedLine[], filePath: string): void {
  const lines = messages.map((msg) => msg.original);
  if (lines.length === 0) lines.push(createPlaceholder());
  fs.writeFileSync(filePath, lines.join('\n'), 'utf-8');
}

export function createDocumentsFromFile(
  filePath: string = historyPath,
  isCache: boolean = false
): Chunk[] {
  const lines = readLines(filePath);
  const msgs = lines.map(parseLine).filter((m): m is ParsedLine => m !== null);

  if (isCache) {
    const { chunks, messagesRemaining } = processCacheMessages(msgs);
    saveRemainingMessages(messagesRemaining, filePath);
    console.log(
      `📦 Cache processed: ${chunks.length} chunks created, ${messagesRemaining.length} messages kept in cache`
    );
    return chunks;
  }

  return createChunks(msgs);
}

export function createDocuments({
  useCache = false,
}: { useCache?: boolean } = {}): void {
  const file = useCache ? cachePath : historyPath;
  const docs = createDocumentsFromFile(file, useCache);

  const outDir = path.dirname(outputPath);
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

  fs.writeFileSync(outputPath, JSON.stringify(docs, null, 2), 'utf-8');
  console.log(
    `✅ Generated ${docs.length} documents at ${outputPath} (source: ${useCache ? 'cache' : 'history'})`
  );
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const usarCache = process.argv[2] === '--cache';
  createDocuments({ useCache: usarCache });
}

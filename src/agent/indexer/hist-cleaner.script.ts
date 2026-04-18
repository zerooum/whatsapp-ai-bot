import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const originalHistoryPath = path.join(
  __dirname,
  'data',
  'original-chat-history.txt'
);
const cleanHistoryPath = path.join(__dirname, 'data', 'chat-history.txt');
const removedPath = path.join(__dirname, 'data', 'removed-messages.txt');

function extractMessageContent(line: string): string {
  const match = line.match(/^\d{1,2}\/\d{1,2}\/\d{2,4} \d{2}:\d{2} - (.*)$/);
  if (!match) return line;
  const rest = match[1];
  const idx = rest.indexOf(': ');
  if (idx !== -1) return rest.substring(idx + 2);
  return rest;
}

function onlyTagsWithoutContent(text: string): boolean {
  if (!text) return true;
  const withoutTags = text
    .replace(/@\u2068[^\u2069]+\u2069/gu, ' ')
    .replace(/@\S+/gu, ' ')
    .trim();
  const rest = withoutTags.replace(
    /[\s!#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?`~·…—–""''、，。？！]/gu,
    ''
  );
  return rest.length === 0;
}

function shouldRemove(line: string): boolean {
  const content = extractMessageContent(line);
  const contentTrim = content.trim();
  if (contentTrim.length === 0) return true;
  if (content.includes('<Mídia oculta>')) return true;
  if (content.length > 1500) return true;
  if (onlyTagsWithoutContent(content)) return true;
  return false;
}

export function processHistory(): void {
  if (!fs.existsSync(originalHistoryPath)) {
    console.error(`File not found: ${originalHistoryPath}`);
    process.exit(1);
  }

  const raw = fs.readFileSync(originalHistoryPath, 'utf-8');
  const lines = raw.split(/\r?\n/);
  const cleaned: string[] = [];
  const removed: string[] = [];

  for (const line of lines) {
    if (!line) {
      removed.push(line);
      continue;
    }
    if (shouldRemove(line)) {
      removed.push(line);
    } else {
      cleaned.push(line);
    }
  }

  fs.writeFileSync(cleanHistoryPath, cleaned.join('\n'), 'utf-8');
  fs.writeFileSync(removedPath, removed.join('\n'), 'utf-8');

  console.log('Cleanup completed:');
  console.log(` - Total lines: ${lines.length}`);
  console.log(` - Kept: ${cleaned.length}`);
  console.log(` - Removed: ${removed.length}`);
  console.log(`Cleaned file: ${cleanHistoryPath}`);
  console.log(`Removed messages: ${removedPath}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  processHistory();
}

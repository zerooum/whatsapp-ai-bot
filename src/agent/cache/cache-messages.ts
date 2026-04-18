import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { formatMessages, getLastMessages } from '../../utils.js';
import type { Message, Chat } from 'whatsapp-web.js';
import type { CacheStatistics } from '../../types/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const cacheMessagePath = path.join(__dirname, './cache-messages.txt');

export const updateCacheMessages = async (chat: Chat): Promise<number> => {
  try {
    console.log('🔄 Updating message cache...');

    let cacheMessages: string[] = [];
    let lastTimestamp: Date | null = null;

    try {
      cacheMessages = readCacheMessages();

      if (cacheMessages.length > 0) {
        const lastLine = cacheMessages[cacheMessages.length - 1];
        const match = lastLine?.match(/^(\d{2}\/\d{2}\/\d{4}) (\d{2}:\d{2})/);
        if (match) {
          const [, date, time] = match;
          const [day, month, year] = (date as string).split('/');
          const [hours, minutes] = (time as string).split(':');
          lastTimestamp = new Date(
            Number(year),
            Number(month) - 1,
            Number(day),
            Number(hours),
            Number(minutes)
          );
          console.log(
            `📅 Last cache timestamp: ${lastTimestamp.toLocaleString('pt-BR')}`
          );
        }
      }
    } catch (error) {
      console.log('📄 Cache file not found, creating new...');
      const dir = path.dirname(cacheMessagePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
    }

    let allNewMessages: string[] = [];
    let limitPerRound = 50;
    let currentOffset = 0;
    let round = 1;

    while (true) {
      console.log(
        `📥 Round ${round}: Searching ${limitPerRound} messages (offset: ${currentOffset})...`
      );

      const totalLimit = currentOffset + limitPerRound;
      const recentMessages = await getLastMessages(chat, totalLimit);
      const currentRoundMessages = recentMessages.slice(currentOffset);

      console.log(
        `📋 Processing ${currentRoundMessages.length} messages from this round (from ${currentOffset} to ${recentMessages.length})`
      );

      currentOffset = recentMessages.length;

      let currentRoundNewMessages: string[];

      if (lastTimestamp) {
        const ts = lastTimestamp;
        currentRoundNewMessages = currentRoundMessages.filter((message) => {
          const match = message.match(/^(\d{2}\/\d{2}\/\d{4}) (\d{2}:\d{2})/);
          if (match) {
            const [, date, time] = match;
            const [day, month, year] = (date as string).split('/');
            const [hours, minutes] = (time as string).split(':');
            const messageTimestamp = new Date(
              Number(year),
              Number(month) - 1,
              Number(day),
              Number(hours),
              Number(minutes)
            );
            return messageTimestamp >= ts;
          }
          return false;
        });
      } else {
        currentRoundNewMessages = currentRoundMessages;
      }

      console.log(
        `📊 Found ${currentRoundNewMessages.length} new messages in this round`
      );

      allNewMessages = [...allNewMessages, ...currentRoundNewMessages];

      if (
        currentRoundNewMessages.length < limitPerRound ||
        currentRoundNewMessages.length === 0 ||
        currentOffset >= 1000
      ) {
        console.log(
          `🏁 Search completed after ${round} rounds (${currentOffset} messages checked)`
        );
        break;
      }

      console.log(
        `🔄 Continuing search... (${allNewMessages.length} new messages accumulated)`
      );
      round++;
    }

    const filteredMessages = allNewMessages.filter((newMessage) => {
      return !cacheMessages.some((cached) => cached === newMessage);
    });

    if (filteredMessages.length > 0) {
      const orderedMessages = filteredMessages.reverse();
      const newCache = [...cacheMessages, ...orderedMessages].join('\n');
      fs.writeFileSync(cacheMessagePath, newCache, 'utf8');

      console.log(
        `✅ Cache updated! ${filteredMessages.length} new messages added.`
      );
      console.log(
        `📊 Total messages in cache: ${cacheMessages.length + filteredMessages.length}`
      );

      return filteredMessages.length;
    } else {
      console.log('ℹ️ No new messages found.');
      return 0;
    }
  } catch (error) {
    console.error('❌ Error updating message cache:', error);
    throw error;
  }
};

export const addMessageToCache = async (message: Message): Promise<void> => {
  const cacheMessages = readCacheMessages();
  const formattedMessages = await formatMessages([message]);
  const formattedMessage = formattedMessages[0]?.text;

  if (formattedMessage) {
    cacheMessages.push(formattedMessage);
    fs.writeFileSync(cacheMessagePath, cacheMessages.join('\n'), 'utf8');
  }
};

export const readCacheMessages = (): string[] => {
  try {
    const cacheContent = fs.readFileSync(cacheMessagePath, 'utf8');
    return cacheContent
      .trim()
      .split('\n')
      .filter((line) => line.trim());
  } catch (error) {
    console.warn('⚠️ Error reading message cache:', error);
    return [];
  }
};

export const getCacheStatistics = (): CacheStatistics | null => {
  try {
    const messages = readCacheMessages();

    if (messages.length === 0) {
      return {
        totalMessages: 0,
        firstMessage: null,
        lastMessage: null,
        authors: {},
      };
    }

    const authors: Record<string, number> = {};
    messages.forEach((message) => {
      const match = message.match(/- ([^:]+):/);
      if (match) {
        const author = match[1] as string;
        authors[author] = (authors[author] ?? 0) + 1;
      }
    });

    return {
      totalMessages: messages.length,
      firstMessage: messages[0] ?? null,
      lastMessage: messages[messages.length - 1] ?? null,
      authors,
    };
  } catch (error) {
    console.error('❌ Error getting cache statistics:', error);
    return null;
  }
};

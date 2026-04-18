import fs from 'fs';
import path from 'path';
import { getPhoneToNameMap } from './agent/members.js';
import type { FormattedMessage } from './types/index.js';
import type { Message, Chat } from 'whatsapp-web.js';

export const generateRandomNumber = (max: number): number => {
  return Math.floor(Math.random() * max);
};

export const getRandomFile = (dir: string): Promise<string> => {
  return new Promise((resolve, reject) => {
    fs.readdir(dir, (err, files) => {
      if (err) {
        return reject(err);
      }

      files = files.filter(
        (file) =>
          !file.startsWith('.') && fs.statSync(path.join(dir, file)).isFile()
      );

      if (files.length === 0) {
        return reject(new Error('Directory has no files'));
      }

      resolve(files[generateRandomNumber(files.length)] as string);
    });
  });
};

export const isOldMessage = (timestamp: number): boolean => {
  const date = new Date(timestamp * 1000);
  const now = new Date();
  const fiveMinutesAgo = new Date(now.getTime() - 5 * 60 * 1000);
  return date < fiveMinutesAgo;
};

const replacePhoneTags = (text: string): string => {
  const mapaCelular = getPhoneToNameMap();

  return text.replace(/@(\d{12,13})/g, (_match, phone: string) => {
    const nome = mapaCelular[phone];
    return nome ? `@${nome}` : _match;
  });
};

export const getLastMessages = async (
  chat: Chat,
  limit = 10
): Promise<string[]> => {
  try {
    const messages = await chat.fetchMessages({ limit });
    const formattedMessages = await formatMessages(messages);

    formattedMessages.sort((a, b) => b.timestamp - a.timestamp);

    return formattedMessages.map((msg) => msg.text);
  } catch (error) {
    console.error('Error fetching messages:', error);
    return [];
  }
};

export const formatMessages = async (
  messages: Message[]
): Promise<FormattedMessage[]> => {
  const formattedMessages: FormattedMessage[] = [];

  for (const message of messages) {
    const date = new Date(message.timestamp * 1000);
    const brDate = new Date(
      date.toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' })
    );
    const formattedDate = `${String(brDate.getDate()).padStart(2, '0')}/${String(brDate.getMonth() + 1).padStart(2, '0')}/${brDate.getFullYear()}`;
    const formattedTime = `${String(brDate.getHours()).padStart(2, '0')}:${String(brDate.getMinutes()).padStart(2, '0')}`;

    let authorName = 'Unknown';
    try {
      if (message.fromMe) {
        authorName = 'Thiago Moreira';
      } else {
        const contact = await message.getContact();
        authorName =
          contact.pushname || contact.name || contact.number || 'User';
      }
    } catch (error) {
      console.warn('Error getting message contact:', error);
      if (message.author) {
        authorName = message.author.replace('@c.us', '');
      } else if (message.from) {
        authorName = message.from.replace('@c.us', '');
      }
    }

    let messageContent: string = message.body || '<Hidden media>';

    if (message.fromMe && messageContent.startsWith('🧠 AI:')) {
      authorName = 'AI';
      messageContent = messageContent.replace('🧠 AI:', '').trim();
    }

    messageContent = replacePhoneTags(messageContent);

    const formattedMessage = `${formattedDate} ${formattedTime} - ${authorName}: ${messageContent}`;

    formattedMessages.push({
      text: formattedMessage,
      timestamp: message.timestamp,
    });
  }

  return formattedMessages;
};

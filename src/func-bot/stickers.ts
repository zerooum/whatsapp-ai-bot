import pkg from 'whatsapp-web.js';
const { MessageMedia } = pkg;
import { getRandomFile } from '../utils.js';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import type { Chat } from 'whatsapp-web.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const stickerPath = path.join(__dirname, 'stickers');

const sendRandomSticker = async (chat: Chat): Promise<void> => {
  try {
    const sticker = await getRandomFile(stickerPath);
    const media = MessageMedia.fromFilePath(`${stickerPath}/${sticker}`);
    await chat.sendMessage(media, { sendMediaAsSticker: true });
  } catch (err: any) {
    if (err.message === 'Directory has no files') {
      throw new Error('No stickers available.');
    }
    throw err;
  }
};

const sendSticker = async (chat: Chat, stickerName: string): Promise<void> => {
  const filePath = `${stickerPath}/${stickerName}`;
  if (!fs.existsSync(filePath)) {
    throw new Error(`Sticker '${stickerName}' not found.`);
  }
  const media = MessageMedia.fromFilePath(filePath);
  await chat.sendMessage(media, { sendMediaAsSticker: true });
};

export const handleSticker = async (
  message: string,
  chat: Chat
): Promise<void> => {
  const stickerName = message.substring(8).trim();

  if (stickerName) {
    await sendSticker(chat, stickerName);
  } else {
    await sendRandomSticker(chat);
  }
};

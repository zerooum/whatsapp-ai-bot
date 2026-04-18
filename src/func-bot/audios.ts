import pkg from 'whatsapp-web.js';
const { MessageMedia } = pkg;
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { getRandomFile } from '../utils.js';
import type { Chat } from 'whatsapp-web.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const audioPath = path.join(__dirname, 'audios');

const sendRandomAudio = async (chat: Chat): Promise<void> => {
  try {
    const audio = await getRandomFile(audioPath);
    const media = MessageMedia.fromFilePath(`${audioPath}/${audio}`);
    await chat.sendMessage(media);
  } catch (err: any) {
    if (err.message === 'Directory has no files') {
      throw new Error('No audios available.');
    }
    throw err;
  }
};

const sendAudio = async (chat: Chat, audioName: string): Promise<void> => {
  const filePath = `${audioPath}/${audioName}.ogg`;
  if (!fs.existsSync(filePath)) {
    throw new Error(`Audio '${audioName}' not found.`);
  }
  const media = MessageMedia.fromFilePath(filePath);
  await chat.sendMessage(media);
};

export const handleAudio = async (
  message: string,
  chat: Chat
): Promise<void> => {
  const audioName = message.substring(6).trim();
  if (audioName) {
    await sendAudio(chat, audioName);
  } else {
    await sendRandomAudio(chat);
  }
};

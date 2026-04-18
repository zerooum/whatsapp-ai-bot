import 'dotenv/config';
import { botReady, initializeClient } from './connection/whatsapp-client.js';
import { handleAudio } from './func-bot/audios.js';
import { handleSticker } from './func-bot/stickers.js';
import { stalk as stalkPlayer, stalkAll } from './api-lol/api-lol.js';
import { addMessageToCache } from './agent/cache/cache-messages.js';
import { commands } from './func-bot/commands.js';
import aiAgent from './agent/agent.js';
import type { Message } from 'whatsapp-web.js';

const { client, groupIdentifier } = await initializeClient();

// for tests with the same number, message_create is necessary
client.on('message_create', async (msg: Message) => {
  if (!botReady) return;
  const chat = await msg.getChat();
  console.log(chat.name.toLocaleLowerCase());
  console.log(groupIdentifier?.toLocaleLowerCase());

  if (
    chat.id._serialized !== groupIdentifier &&
    chat.name.toLocaleLowerCase() !== groupIdentifier?.toLocaleLowerCase()
  )
    return;

  await addMessageToCache(msg);
  await main(msg);
});

client.on('message', async (msg: Message) => {
  if (!botReady) return;
  const chat = await msg.getChat();
  console.log(chat.name.toLocaleLowerCase());
  console.log(groupIdentifier?.toLocaleLowerCase());

  if (
    chat.id._serialized !== groupIdentifier &&
    chat.name.toLocaleLowerCase() !== groupIdentifier?.toLocaleLowerCase()
  )
    return;

  await addMessageToCache(msg);
  await main(msg);
});

async function main(msg: Message): Promise<void> {
  const chat = await msg.getChat();
  const message = msg.body.toLowerCase().trim();

  if (message === '!commands') {
    await chat.sendMessage(commands);
  }

  if (message.startsWith('!audio')) {
    try {
      await handleAudio(message, chat);
    } catch (error: any) {
      console.log('ERROR IN !audio: ', error);
      await chat.sendMessage(
        error.message ?? 'Error sending audio. Try again later.'
      );
    }
  }

  if (message.startsWith('!sticker')) {
    try {
      await handleSticker(message, chat);
    } catch (error: any) {
      console.log('ERROR IN !sticker: ', error);
      await chat.sendMessage(
        error.message ?? 'Error sending sticker. Try again later.'
      );
    }
  }

  if (message.startsWith('!stalkear')) {
    const trollName = message.split(' ')[1];
    try {
      const response = await stalkPlayer(trollName);
      await chat.sendMessage(response);
    } catch (error) {
      console.log(error);
    }
  }

  if (message === '!stalk') {
    try {
      const response = await stalkAll();
      await chat.sendMessage(response);
    } catch (error) {
      console.log(error);
    }
  }

  if (message.startsWith('!ia ')) {
    const aiMessage = message.substring(4).trim();
    if (aiMessage) {
      const llmResponse = await aiAgent.sendMessageToLLM(aiMessage);
      const groupResponse = '🧠 AI: ' + llmResponse;
      await chat.sendMessage(groupResponse);
    }
  }
}

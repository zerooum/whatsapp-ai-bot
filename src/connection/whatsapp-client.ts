import 'dotenv/config';
import pkg from 'whatsapp-web.js';
const { Client, LocalAuth } = pkg;
import qrcode from 'qrcode-terminal';
import { updateCacheMessages } from '../agent/cache/cache-messages.js';
import { createDocuments } from '../agent/indexer/chunker.script.js';
import LoadService from '../agent/services/load.js';
import type { Chat, Client as ClientType } from 'whatsapp-web.js';

let groupId: string | undefined;
let groupName: string | undefined;
const isDebug = process.argv.includes('--debug');
export let botReady = false;

if (isDebug) {
  groupId = process.env.ID_GROUP_TEST;
  groupName = process.env.GROUP_NAME_TEST;
} else {
  groupId = process.env.ID_GROUP;
  groupName = process.env.GROUP_NAME;
}

if (!groupId && !groupName) {
  throw new Error(
    'Group ID must be setted for the execution method. Check envioroment variables.'
  );
}

const groupIdentifier = groupId ?? groupName;

const client = new Client({
  authStrategy: new LocalAuth({
    dataPath: '.wwebjs_auth',
  }),
  puppeteer: {
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  },
});

client.once('ready', async () => {
  let chat: Chat | undefined;
  if (groupId) {
    chat = (await client.getChatById(groupId as string)) as Chat;
  } else if (groupName) {
    chat = (await client.getChats()).find((chat) => chat.name === groupName);
  }

  if (!chat) {
    throw new Error(
      `Chat not found. Group ID: ${groupId}. Group Name: ${groupName}`
    );
  }

  if (!isDebug) {
    await updateCacheMessages(chat);
    createDocuments({ useCache: true });
    try {
      await new LoadService().run(50);
    } catch (error) {
      console.error('Error loading cache:', error);
    }
  }
  console.log('Client is ready!');
  const info = client.info;
  console.log(`Connected as: ${info.pushname} (${info.wid.user})`);
  botReady = true;
});

client.on('qr', (qr: string) => {
  console.log('QR Code received. Please scan with your WhatsApp mobile app:');
  qrcode.generate(qr, { small: true });
});

client.on('authenticated', () => {
  console.log('Authentication successful!');
});

client.on('auth_failure', (msg: string) => {
  console.error('Authentication failed:', msg);
});

client.on('disconnected', (reason: string) => {
  console.log('Client was logged out:', reason);
});

export const initializeClient = async (): Promise<{
  client: ClientType;
  groupIdentifier: string | undefined;
}> => {
  await client.initialize();
  return { client, groupIdentifier };
};

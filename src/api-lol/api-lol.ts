import champions from './champions.js';
import queues from './queues.js';
import type { RiotSpectatorResponse, RiotMatchData } from '../types/index.js';
import players from './players.js';

const API_KEY_LOL = process.env.API_KEY_LOL;

async function stalk(name: string): Promise<string> {
  return new Promise(async (resolve, _reject) => {
    const player = players.find((p) => p.name === name);
    const puuid = player?.puuid;

    if (!puuid) {
      const validNames = players.map((p) => p.name).join(', ');
      return resolve(`❌ Invalid player name \nValid names: ${validNames}.`);
    }

    const displayName = name[0].toUpperCase() + name.substring(1);

    const response = await fetch(
      `https://br1.api.riotgames.com/lol/spectator/v5/active-games/by-summoner/${puuid}?api_key=${API_KEY_LOL}`
    );

    const matchesToday = await getMatchesToday(puuid);

    let message = '';

    if (response.status === 404) {
      message += `${displayName} is not playing right now`;
    }

    if (response.status === 200) {
      const data = (await response.json()) as RiotSpectatorResponse;
      const queue = queues.find((q) => q.id === data.gameQueueConfigId);
      const queueName = queue?.name ?? 'Unknown';
      const gender =
        data.gameQueueConfigId !== 450 && data.gameQueueConfigId !== 1810
          ? 'in '
          : '';
      const player = data.participants.find((p) => p.puuid === puuid);
      const championId = player?.championId;
      const champion = champions.find((c) => Number(c.id) === championId);
      const championName = champion?.name ?? 'Unknown';
      message += `${displayName} is playing as ${championName} ${gender}${queueName}`;
    }

    if (matchesToday.length > 1) {
      message += `\n\n${displayName} has played ${matchesToday.length} matches today:\n`;
    } else if (matchesToday.length === 1) {
      message += `\n\n${displayName} has played ${matchesToday.length} match today:\n`;
    } else {
      message += `\n\n${displayName} hasn't played any matches today! 😱`;
    }

    message += matchesToday.join('\n');
    resolve(message);
  });
}

async function stalkAll(): Promise<string> {
  return new Promise(async (resolve, _reject) => {
    const messages: string[] = [];

    for (const player of players) {
      const response = await fetch(
        `https://br1.api.riotgames.com/lol/spectator/v5/active-games/by-summoner/${player.puuid}?api_key=${API_KEY_LOL}`
      );

      const name = player.name[0].toUpperCase() + player.name.substring(1);

      if (response.status === 404) {
        messages.push(`${name} is offline! 🔴`);
      }

      if (response.status === 200) {
        messages.push(`${name} is online! 🟢`);
      }
    }

    resolve(messages.join('\n'));
  });
}

async function getMatchesToday(puuid: string): Promise<string[]> {
  return new Promise(async (resolve, _reject) => {
    const startOfDay = new Date();
    const now = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const timestampStartOfDay = Math.floor(startOfDay.getTime() / 1000);
    const timestampNow = Math.floor(now.getTime() / 1000);

    const req = await fetch(
      `https://americas.api.riotgames.com/lol/match/v5/matches/by-puuid/${puuid}/ids?startTime=${timestampStartOfDay}&endTime=${timestampNow}&api_key=${API_KEY_LOL}`
    );

    const matches = (await req.json()) as string[];
    const messages: string[] = [];

    for (const match of matches) {
      const matchReq = await fetch(
        `https://americas.api.riotgames.com/lol/match/v5/matches/${match}?api_key=${API_KEY_LOL}`
      );

      const matchData = (await matchReq.json()) as RiotMatchData;
      const duration = convertGameTime(matchData.info.gameDuration);
      const queue = queues.find((q) => q.id === matchData.info.queueId);
      const queueName = queue ? queue.name : 'Unknown';
      const participant = matchData.info.participants.find(
        (p) => p.puuid === puuid
      );

      if (!participant) continue;

      const {
        kills,
        deaths,
        assists,
        championName,
        win,
        totalDamageDealtToChampions,
        totalMinionsKilled,
      } = participant;

      const won = win ? 'Win 🟢' : 'Lose 🔴';

      let msg = `----------------------------------------------------------\n`;
      msg += `${kills}/${deaths}/${assists} of ${championName} | ${queueName} | ${won}\n`;
      msg += `Damage: ${totalDamageDealtToChampions.toLocaleString('en-US')} | Time: ${duration} | Farm: ${totalMinionsKilled}`;
      messages.push(msg);
    }
    resolve(messages);
  });
}

export function convertGameTime(time: number): string {
  const totalMinutes = time / 60;
  const minutes = Math.floor(totalMinutes);
  const fractional = totalMinutes - minutes;
  const seconds = String(Math.ceil(fractional * 60)).padStart(2, '0');
  return `${minutes}:${seconds}`;
}

export { stalk, stalkAll };

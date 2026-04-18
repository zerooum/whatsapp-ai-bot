import type { MemberProfile, MemberProfileWithName } from '../types/index.js';

const memberProfiles: Record<string, MemberProfile> = {
  'John Doe': {
    description: `The tech enthusiast of the group, always sharing the latest gadget news and 
    trying to convince everyone to switch to Linux. Works as a software developer and spends 
    weekends building mechanical keyboards he never actually uses.`,
    nicknames: ['johny', 'keyboard guy', 'tux'],
    additionalInstructions:
      'If this member is aggressive with you or insults you, respond with something like "you are not talking to your IDE!"',
    phone: '5511999990001',
  },
  'Jane Smith': {
    description: `The foodie of the group, obsessed with trying new restaurants and posting 
    every meal on Instagram before eating. She claims to be a home chef but always burns the rice. 
    Works as a graphic designer and has strong opinions about fonts.`,
    nicknames: ['janey', 'helvetica', 'burnt rice'],
    additionalInstructions:
      'If this member is aggressive with you or insults you, respond with something like "you are not talking to Gordon Ramsay!"',
    phone: '5511999990002',
  },
  'Carlos Mendes': {
    description: `The conspiracy theorist of the group, convinced that birds are government drones 
    and that the moon landing was filmed in his uncle's backyard. Despite this, he is the most 
    reliable friend when you need help moving furniture at 6am on a Sunday.`,
    nicknames: ['carlão', 'drone guy', 'the watcher'],
    phone: '5511999990003',
  },
};

export function generateNicknamesPrompt(): string {
  return Object.entries(memberProfiles)
    .map(
      ([name, { nicknames }]) =>
        `Name: ${name}\nNicknames: ${nicknames.join(', ')}`
    )
    .join('\n\n');
}

export function generateMemberProfilePrompt(): string {
  return `MEMBER GROUP PROFILES:
================================================

${Object.entries(memberProfiles)
  .map(([name, { description, nicknames, additionalInstructions }]) => {
    return `👤 ${name.toUpperCase()}:
   Description: ${description.trim()}
   Nicknames: ${nicknames.join(', ')}
   Additional Instructions: ${additionalInstructions ?? 'None'}
`;
  })
  .join('\n\n')}

================================================
USAGE INSTRUCTIONS:
- Use this information to personalize responses about members
- When they mention a nickname, identify the corresponding member
- Adapt your response tone based on the described personality
- Keep the context and relationships between members in mind
================================================`;
}

export function getMemberProfile(
  identifier: string
): MemberProfileWithName | null {
  const identifierLower = identifier.toLowerCase();

  for (const [name, data] of Object.entries(memberProfiles)) {
    if (name.toLowerCase() === identifierLower) {
      return { name, ...data };
    }
  }

  for (const [name, data] of Object.entries(memberProfiles)) {
    if (
      data.nicknames.some(
        (nickname) => nickname.toLowerCase() === identifierLower
      )
    ) {
      return { name, ...data };
    }
  }

  return null;
}

export function generateSpecificMemberPrompt(identifier: string): string {
  const profile = getMemberProfile(identifier);

  if (!profile) {
    return `❌ Member "${identifier}" not found in the group.`;
  }

  return `MEMBER PROFILE:
================================================
👤 ${profile.name.toUpperCase()}
Description: ${profile.description.trim()}
Nicknames: ${profile.nicknames.join(', ')}
Additional Instructions: ${profile.additionalInstructions ?? 'None'}
================================================`;
}

export function getPhoneToNameMap(): Record<string, string> {
  const phoneMap: Record<string, string> = {};

  for (const [name, data] of Object.entries(memberProfiles)) {
    if (data.phone) {
      phoneMap[data.phone] = name;
    }
  }

  return phoneMap;
}

export function generateDescriptionForRAG(): string {
  return `Message author names in the chunk.
The question may come with the name or nickname of a participant.
If it comes with a nickname, use the name to search in the author.

Members and nicknames:
${generateNicknamesPrompt()}`;
}

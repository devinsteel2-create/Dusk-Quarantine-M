import type { CutsceneBeat, SurvivorDef } from './types';

export type StoryMoment = 'opening' | 'boss_intro' | 'section_clear';

interface BossStoryProfile {
  bossName: string;
  sectionLabel: string;
  nextSectionLabel: string;
  introBeats: (lead: SurvivorDef, squadCount: number) => CutsceneBeat[];
  clearBeats: (lead: SurvivorDef) => CutsceneBeat[];
}

const SECTOR_PROFILES: BossStoryProfile[] = [
  {
    bossName: 'The Overpass Butcher',
    sectionLabel: 'Highway 9 Quarantine',
    nextSectionLabel: 'Rustyard Dock & Refinery',
    introBeats: (lead) => [
      {
        speaker: lead.name,
        role: `${lead.title} · Field Lead`,
        text: `Okay, nobody panic, but the tollbooth security guard appears to have gained four hundred pounds of angry tumor and skipped every single leg day.`,
        shot: 'boss_low_angle',
        accentColor: '#B91C1C',
      },
      {
        speaker: 'Overwatch Dispatch',
        role: 'Bunker 04 · Probably Eating Nachos',
        text: `Good news: corporate hazard insurance covers tooth marks. Bad news: your policy lapsed Tuesday. Shoot the glowing chest meat until the gate opens.`,
        shot: 'hero_closeup',
        accentColor: '#D97706',
      },
      {
        speaker: lead.name,
        role: `${lead.weapon.name} Primed`,
        text: `Uninsured, underpaid, and standing in zombie juice. Living the fucking dream. Let's ruin this guy's evening.`,
        shot: 'over_shoulder_comms',
        accentColor: lead.visuals.accentColor,
      },
    ],
    clearBeats: (lead) => [
      {
        speaker: lead.name,
        role: `${lead.title}`,
        text: `Rest in pieces, big fella. Honestly, still more polite than the DMV clerk who handled my renewal last month.`,
        shot: 'hero_closeup',
        accentColor: lead.visuals.accentColor,
      },
      {
        speaker: 'Overwatch Dispatch',
        role: 'Remote Safe-Zone',
        text: `Blast doors unlocked. Proceed north to the Rustyard Dock & Refinery. Try not to inhale anything named after a chemical weapon.`,
        shot: 'gate_reveal',
        accentColor: '#D97706',
      },
    ],
  },
  {
    bossName: 'Refinery Bile-King',
    sectionLabel: 'Rustyard Dock & Refinery',
    nextSectionLabel: 'St. Jude Blackout Suburbs',
    introBeats: (lead) => [
      {
        speaker: lead.name,
        role: `${lead.title}`,
        text: `Smells like burnt tires, cheap tequila, and OSHA violations. Naturally, whatever lives in that vat is about to make it my problem.`,
        shot: 'over_shoulder_comms',
        accentColor: lead.visuals.accentColor,
      },
      {
        speaker: 'Overwatch Dispatch',
        role: 'Bunker 04 · Third Espresso',
        text: `Sensors detect a hyper-mutated foreman leaking industrial acid. On the bright side, he can't write you up for being late.`,
        shot: 'boss_low_angle',
        accentColor: '#65A30D',
      },
      {
        speaker: lead.name,
        role: 'Weapon Hot',
        text: `Tell the refinery union I'm clocking him out permanently.`,
        shot: 'hero_closeup',
        accentColor: lead.visuals.accentColor,
      },
    ],
    clearBeats: (lead) => [
      {
        speaker: lead.name,
        role: `${lead.title}`,
        text: `Great, now I have glowing dock-sludge in places soap wasn't built to reach. Next highway gate is green—let's bounce.`,
        shot: 'gate_reveal',
        accentColor: lead.visuals.accentColor,
      },
      {
        speaker: 'Overwatch Dispatch',
        role: 'Remote Safe-Zone',
        text: `Next stop: St. Jude Blackout Suburbs. Watch out for cul-de-sacs and passive-aggressive undead neighbors.`,
        shot: 'squad_wide',
        accentColor: '#D97706',
      },
    ],
  },
  {
    bossName: 'HOA Abomination',
    sectionLabel: 'St. Jude Blackout Suburbs',
    nextSectionLabel: 'Ashfall Crater Core',
    introBeats: (lead) => [
      {
        speaker: lead.name,
        role: `${lead.title}`,
        text: `Look at this ugly bastard. Twelve feet tall, three extra spines, and somehow he still looks like he wants to fine me for leaving my trash cans out.`,
        shot: 'boss_low_angle',
        accentColor: '#B91C1C',
      },
      {
        speaker: 'Overwatch Dispatch',
        role: 'Bunker 04 · Betting Pool Open',
        text: `Suburban apex strain confirmed. Half the bunker has twenty bucks on you surviving, the other half wants your boots. Don't embarrass us.`,
        shot: 'hero_closeup',
        accentColor: '#D97706',
      },
    ],
    clearBeats: (lead) => [
      {
        speaker: lead.name,
        role: `${lead.title}`,
        text: `Consider the neighborhood association officially dissolved. Somebody tell Dispatch they owe me twenty bucks and a stiff drink.`,
        shot: 'hero_closeup',
        accentColor: lead.visuals.accentColor,
      },
      {
        speaker: 'Overwatch Dispatch',
        role: 'Remote Safe-Zone',
        text: `Highway north leads straight into Ashfall Crater Core. Bring extra ammo, dark humor, and zero optimism.`,
        shot: 'gate_reveal',
        accentColor: '#D97706',
      },
    ],
  },
  {
    bossName: 'Crater Alpha Specimen',
    sectionLabel: 'Ashfall Crater Core',
    nextSectionLabel: 'Outer Perimeter Sector',
    introBeats: (lead) => [
      {
        speaker: lead.name,
        role: `${lead.title}`,
        text: `Alright, who ordered the demonic meat-tornado? Every time I think this night can't get dumber, the apocalypse pulls out a bigger boss.`,
        shot: 'boss_low_angle',
        accentColor: '#B91C1C',
      },
      {
        speaker: 'Overwatch Dispatch',
        role: 'Bunker 04 · Sweat Mode',
        text: `That's Patient Zero's roided-out older brother. Put enough lead in its skull and we can pretend this whole quarantine went smoothly.`,
        shot: 'over_shoulder_comms',
        accentColor: '#D97706',
      },
    ],
    clearBeats: (lead) => [
      {
        speaker: lead.name,
        role: `${lead.title}`,
        text: `Alpha down. If Command asks for a detailed after-action report, tell them I wrote "stuff exploded, I didn't die" on a napkin.`,
        shot: 'squad_wide',
        accentColor: lead.visuals.accentColor,
      },
      {
        speaker: 'Overwatch Dispatch',
        role: 'Remote Safe-Zone',
        text: `Crater convoy route is wide open—grab a relic upgrade and push into the next hot zone while the barrel's still warm.`,
        shot: 'gate_reveal',
        accentColor: '#D97706',
      },
    ],
  },
];

export function getBossNameForFloor(floor: number): string {
  const prof = SECTOR_PROFILES[(floor - 1) % SECTOR_PROFILES.length];
  return floor > 4 ? `${prof.bossName} Mk.${Math.ceil(floor / 4)}` : prof.bossName;
}

export function buildOpeningCutscene(lead: SurvivorDef, squadCount: number): {
  title: string;
  beats: CutsceneBeat[];
} {
  const pluralNote =
    squadCount > 1
      ? `You and ${squadCount - 1} other idiots`
      : `Just you, a ${lead.weapon.name}, and terrible life choices`;

  return {
    title: 'Sector 01 · Highway 9 Drop Zone',
    beats: [
      {
        speaker: 'Overwatch Dispatch',
        role: 'Safe Bunker · 40 Miles Away',
        text: `Welcome to Highway 9 Quarantine! Remember: panicking wastes oxygen, and dying voids your dental plan. Push north up the highway to the Boss Gate.`,
        shot: 'squad_wide',
        accentColor: '#D97706',
      },
      {
        speaker: lead.name,
        role: `${lead.title} · ${lead.archetype}`,
        text: `${pluralNote}. Command said "light resistance," which is military slang for "we're too scared to look out the window."`,
        shot: 'hero_closeup',
        accentColor: lead.visuals.accentColor,
      },
      {
        speaker: lead.name,
        role: 'Comms Check',
        text: `Road's full of dead weirdos, wrecked cars, and free loot. Let's clear a path north, kill whatever ugly bastard guards the gate, and get out of this armpit.`,
        shot: 'over_shoulder_comms',
        accentColor: lead.visuals.accentColor,
      },
    ],
  };
}

export function buildBossIntroCutscene(
  floor: number,
  lead: SurvivorDef,
  squadCount: number
): { title: string; beats: CutsceneBeat[] } {
  const prof = SECTOR_PROFILES[(floor - 1) % SECTOR_PROFILES.length];
  return {
    title: `Sector 0${floor} Boss · ${getBossNameForFloor(floor)}`,
    beats: prof.introBeats(lead, squadCount),
  };
}

export function buildSectionClearCutscene(
  floor: number,
  lead: SurvivorDef
): { title: string; beats: CutsceneBeat[] } {
  const prof = SECTOR_PROFILES[(floor - 1) % SECTOR_PROFILES.length];
  return {
    title: `Gate Breached · Advancing to ${prof.nextSectionLabel}`,
    beats: prof.clearBeats(lead),
  };
}

import { ActiveLink, DeckConfig, LinkAbilityDef } from '../types/game';
import { getMsById } from './mobileSuits';
import { getPilotById } from './pilots';

export const LINK_ABILITIES: LinkAbilityDef[] = [
  // Series Links (Threshold 3 cards in 10-card deck)
  {
    id: 'link_uc0079',
    nameJp: '機動戦士ガンダム',
    nameEn: 'Mobile Suit Gundam',
    category: 'series',
    threshold: 3,
    stat: 'hp',
    tier: 'small',
    descEn: '3+ UC 0079 cards: Linked units gain +10% Max HP.',
  },
  {
    id: 'link_zeta_cca',
    nameJp: '宇宙世紀の系譜',
    nameEn: 'Universal Century Lineage',
    category: 'series',
    threshold: 3,
    stat: 'ranged',
    tier: 'small',
    descEn: '3+ Zeta/ZZ/CCA cards: Linked units gain +10% Ranged Attack.',
  },
  {
    id: 'link_unicorn',
    nameJp: '機動戦士ガンダムUC',
    nameEn: 'Gundam Unicorn',
    category: 'series',
    threshold: 3,
    stat: 'mobility',
    tier: 'small',
    descEn: '3+ Unicorn/Hathaway cards: Linked units gain +10% Mobility.',
  },
  {
    id: 'link_seed',
    nameJp: '機動戦士ガンダムSEED',
    nameEn: 'Gundam SEED / Freedom',
    category: 'series',
    threshold: 3,
    stat: 'mobility',
    tier: 'small',
    descEn: '3+ SEED/Freedom cards: Linked units gain +10% Mobility.',
  },
  {
    id: 'link_00',
    nameJp: '機動戦士ガンダム00',
    nameEn: 'Gundam 00',
    category: 'series',
    threshold: 3,
    stat: 'melee',
    tier: 'small',
    descEn: '3+ Gundam 00 cards: Linked units gain +10% Melee Attack.',
  },
  {
    id: 'link_wing',
    nameJp: '新機動戦記ガンダムW',
    nameEn: 'Gundam Wing',
    category: 'series',
    threshold: 3,
    stat: 'ranged',
    tier: 'small',
    descEn: '3+ Gundam Wing cards: Linked units gain +10% Ranged Attack.',
  },
  {
    id: 'link_ibo',
    nameJp: '鉄血のオルフェンズ',
    nameEn: 'Iron-Blooded Orphans',
    category: 'series',
    threshold: 3,
    stat: 'melee',
    tier: 'small',
    descEn: '3+ IBO cards: Linked units gain +10% Melee Attack.',
  },
  {
    id: 'link_wfm',
    nameJp: '水星の魔女',
    nameEn: 'Witch from Mercury',
    category: 'series',
    threshold: 3,
    stat: 'spPower',
    tier: 'small',
    descEn: '3+ WfM cards: Linked units gain +10% SP Power.',
  },
  {
    id: 'link_g',
    nameJp: '機動武闘伝Gガンダム',
    nameEn: 'G Gundam',
    category: 'series',
    threshold: 2,
    stat: 'melee',
    tier: 'medium',
    descEn: '2+ G Gundam cards: Linked units gain +20% Melee Attack.',
  },
  // Combat & Trait Links (Threshold 2 or 3)
  {
    id: 'link_versatile',
    nameJp: '多彩な戦術',
    nameEn: 'Versatile Tactics',
    category: 'trait',
    threshold: 2,
    stat: 'all',
    tier: 'small',
    descEn: '2+ cards: Linked units gain +10% Mobility, Ranged & Melee.',
  },
  {
    id: 'link_precise_shot',
    nameJp: '的確な一撃',
    nameEn: 'Precise Strike',
    category: 'trait',
    threshold: 2,
    stat: 'ranged',
    tier: 'medium',
    descEn: '2+ cards: Linked units gain +20% Ranged Attack.',
  },
  {
    id: 'link_close_combat',
    nameJp: '肉薄する戦い',
    nameEn: 'Close-Quarters Duel',
    category: 'trait',
    threshold: 2,
    stat: 'melee',
    tier: 'medium',
    descEn: '2+ cards: Linked units gain +20% Melee Attack.',
  },
  {
    id: 'link_tide_turner',
    nameJp: '戦況を変える力',
    nameEn: 'Power to Shift the Tide',
    category: 'trait',
    threshold: 2,
    stat: 'spPower',
    tier: 'medium',
    descEn: '2+ cards: Linked units gain +20% SP Power.',
  },
  {
    id: 'link_iron_wall',
    nameJp: '揺るがぬ意志',
    nameEn: 'Unwavering Will',
    category: 'trait',
    threshold: 2,
    stat: 'hp',
    tier: 'medium',
    descEn: '2+ cards: Linked units gain +20% Max HP.',
  },
  {
    id: 'link_lightning_speed',
    nameJp: '電光石火',
    nameEn: 'Lightning Flash',
    category: 'trait',
    threshold: 2,
    stat: 'mobility',
    tier: 'medium',
    descEn: '2+ cards: Linked units gain +20% Mobility.',
  },
  // Modern Squad Rush Link (FQ/VE era)
  {
    id: 'link_squad_rush',
    nameJp: 'SQリンク',
    nameEn: 'SQ-Link (Squad Rush)',
    category: 'squad',
    threshold: 3,
    stat: 'rushBoost',
    tier: 'medium',
    descEn: '3+ SQ-Link cards: Squad Rush gauge charges 35% faster and grants +10% team stats.',
  },
];

export const LINK_MAP: Record<string, LinkAbilityDef> = Object.fromEntries(
  LINK_ABILITIES.map((l) => [l.id, l])
);

export function getLinkById(id: string): LinkAbilityDef | undefined {
  return LINK_MAP[id];
}

export function computeActiveLinks(deck: DeckConfig): ActiveLink[] {
  const counts: Record<string, { count: number; slots: Set<number> }> = {};
  deck.units.forEach((slot, idx) => {
    const ms = getMsById(slot.msId);
    const pilot = getPilotById(slot.pilotId);
    const tags = [...(ms ? ms.links : []), ...(pilot ? pilot.links : [])];
    for (const tag of tags) {
      if (!counts[tag]) counts[tag] = { count: 0, slots: new Set() };
      counts[tag].count += 1;
      counts[tag].slots.add(idx);
    }
  });

  const active: ActiveLink[] = [];
  for (const [linkId, info] of Object.entries(counts)) {
    const def = LINK_MAP[linkId];
    if (def && info.count >= def.threshold) {
      active.push({
        linkId,
        count: info.count,
        memberSlots: Array.from(info.slots).sort((a, b) => a - b),
      });
    }
  }
  return active;
}

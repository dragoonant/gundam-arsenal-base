import { TacticsCard } from '../types/game';

export const TACTICS_CARDS: TacticsCard[] = [
  // 6 Main Tactics (メイン作戦)
  {
    id: 'tact_main_repair',
    slot: 'main',
    nameJp: '緊急整備',
    nameEn: 'Emergency Overhaul',
    descEn: 'Shortens remaining Repair time of all repairing allied units by 25 seconds.',
    effectKind: 'repair_cut_all',
    accentColor: '#22e58b',
  },
  {
    id: 'tact_main_neutralize',
    slot: 'main',
    nameJp: '中性子ジャマーキャンセラー解析',
    nameEn: 'Tactical Neutralize',
    descEn: 'Strips all enemy Red stat buffs across the field and grants +1.0 SP.',
    effectKind: 'strip_enemy_buffs_sp',
    accentColor: '#38e2ff',
  },
  {
    id: 'tact_main_supply',
    slot: 'main',
    nameJp: '補給物資投下',
    nameEn: 'Orbital Supply Drop',
    descEn: 'Restores 35% Max HP to all active allied units and grants +1.0 SP.',
    effectKind: 'team_heal_sp',
    accentColor: '#34d399',
  },
  {
    id: 'tact_main_sp_overclock',
    slot: 'main',
    nameJp: '戦術技強化プログラム',
    nameEn: 'SP Overclock',
    descEn: 'Doubles your SP Gauge regeneration speed for 45 seconds.',
    effectKind: 'sp_regen_boost',
    duration: 45,
    accentColor: '#b56bff',
  },
  {
    id: 'tact_main_cost_surge',
    slot: 'main',
    nameJp: '強行突破作戦',
    nameEn: 'Vanguard Cost Surge',
    descEn: 'Immediately grants +6 Deploy Cost and +1.0 SP for an explosive push.',
    effectKind: 'cost_sp_surge',
    accentColor: '#ffb703',
  },
  {
    id: 'tact_main_assault',
    slot: 'main',
    nameJp: '総力戦指令',
    nameEn: 'Full-Scale Assault',
    descEn: 'All active allied units gain +25% Ranged & Melee Attack for 20 seconds.',
    effectKind: 'team_atk_buff',
    duration: 20,
    accentColor: '#ff3b5c',
  },

  // 6 Sub Tactics (サブ作戦)
  {
    id: 'tact_sub_emergency_cost',
    slot: 'sub',
    nameJp: '緊急出撃要請',
    nameEn: 'Emergency Cost Reserve',
    descEn: 'Immediately adds +5 Deploy Cost to your gauge.',
    effectKind: 'instant_cost',
    accentColor: '#ffb703',
  },
  {
    id: 'tact_sub_fortress_shield',
    slot: 'sub',
    nameJp: '拠点防壁展開',
    nameEn: 'Fortress Barrier',
    descEn: 'Reduces damage taken by all allied Bases and Battleship by 65% for 12 seconds.',
    effectKind: 'structure_shield',
    duration: 12,
    accentColor: '#22e58b',
  },
  {
    id: 'tact_sub_jamming',
    slot: 'sub',
    nameJp: 'ミノフスキー粒子散布',
    nameEn: 'Minovsky Jamming',
    descEn: 'Reduces all active enemy units’ Ranged & Melee Attack by 30% for 15 seconds.',
    effectKind: 'enemy_atk_debuff',
    duration: 15,
    accentColor: '#818cf8',
  },
  {
    id: 'tact_sub_quick_recall',
    slot: 'sub',
    nameJp: '緊急撤収命令',
    nameEn: 'Quick Recall',
    descEn: 'Recalls your lowest-HP active unit instantly with 0s Repair and grants +2 Cost.',
    effectKind: 'quick_recall',
    accentColor: '#38e2ff',
  },
  {
    id: 'tact_sub_cleanse',
    slot: 'sub',
    nameJp: 'システム再起動',
    nameEn: 'System Reboot',
    descEn: 'Cleanses all Blue debuffs and Stun from allied units and grants +0.5 SP.',
    effectKind: 'cleanse_sp',
    accentColor: '#2de2e6',
  },
  {
    id: 'tact_sub_focus_blitz',
    slot: 'sub',
    nameJp: '機動強襲指令',
    nameEn: 'High-Speed Blitz',
    descEn: 'Boosts all active allied units’ Mobility and Attack by +15% for 15 seconds.',
    effectKind: 'focus_blitz',
    duration: 15,
    accentColor: '#fb7185',
  },
];

export const TACTICS_MAP: Record<string, TacticsCard> = Object.fromEntries(
  TACTICS_CARDS.map((t) => [t.id, t])
);

export function getTacticsById(id: string): TacticsCard | undefined {
  return TACTICS_MAP[id];
}

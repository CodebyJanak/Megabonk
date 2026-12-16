import type { CardDef } from '../data/types';

export function clampRatio(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.min(1, value));
}

export function formatTime(seconds: number): string {
  const safe = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  const minutes = Math.floor(safe / 60);
  const remainder = safe % 60;
  return `${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
}

export function formatHealth(current: number, max: number): string {
  const safeCurrent = Number.isFinite(current) ? Math.max(0, Math.ceil(current)) : 0;
  const safeMax = Number.isFinite(max) ? Math.max(0, Math.ceil(max)) : 0;
  return `${safeCurrent} / ${safeMax}`;
}

export function xpRatio(xp: number, xpToNext: number): number {
  if (!Number.isFinite(xpToNext) || xpToNext <= 0) {
    return 0;
  }
  return clampRatio(xp / xpToNext);
}

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];

export interface FormattedCard {
  kicker: string;
  rank: string;
  title: string;
  description: string;
}

export function formatCard(card: CardDef): FormattedCard {
  return {
    kicker: card.kind === 'weapon' ? 'Weapon' : 'Passive',
    rank: card.level === 1 ? 'New' : `Rank ${ROMAN[card.level] ?? card.level}`,
    title: card.title,
    description: card.description,
  };
}

export interface SummaryInput {
  elapsed: number;
  level: number;
  kills: number;
  phase: 'playing' | 'levelup' | 'dead' | 'won';
}

export interface RunSummary {
  result: string;
  subtitle: string;
  lines: string[];
}

export function formatRunSummary(run: SummaryInput): RunSummary {
  const won = run.phase === 'won';
  return {
    result: won ? 'Victory' : 'Defeat',
    subtitle: won
      ? 'The Rootbound Colossus falls. Verdant Reach is clear.'
      : 'The Verdant Reach claims another wanderer.',
    lines: [
      `Time ${formatTime(run.elapsed)}`,
      `Level ${run.level}`,
      `Kills ${run.kills}`,
    ],
  };
}

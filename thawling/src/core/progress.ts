// Upgrades, the save and what carries over between runs.
import { ISLANDS } from './islands';
export type UpKey = 'heat' | 'sun' | 'glow' | 'luck';
export interface UpDef { key: UpKey; label: string; base: number; growth: number; max: number }
export const UPGRADES: UpDef[] = [
  { key: 'heat', label: 'Spark', base: 30, growth: 1.72, max: 40 },
  { key: 'sun', label: 'Sun', base: 45, growth: 1.78, max: 20 },
  { key: 'glow', label: 'Glow', base: 70, growth: 1.82, max: 25 },
  { key: 'luck', label: 'Luck', base: 90, growth: 1.88, max: 25 },
];
export const upCost = (d: UpDef, lvl: number) => Math.round(d.base * Math.pow(d.growth, lvl) / 5) * 5;
export const startHeat = (l: number) => 1 + l * 1.6 + l * l * 0.4;
export const fuelTime = (l: number) => 24 + l * 3;
export const glowMult = (l: number) => 1 + l * 0.04;
export const luckMult = (l: number) => 1 + l * 0.15;
export interface IslandSave { mask?: string; thawed: number[]; heart?: number; done: boolean; runs: number }
export interface Save { v: 1; warmth: number; total: number; up: Record<UpKey, number>; cur: number; unlocked: number; isl: Record<string, IslandSave>; book: string[]; gold: string[]; chests: number; runs: number; look: number; looks: number[]; muted: boolean; hint: boolean; daily: { day: string; best: number } }
export const fresh = (): Save => ({ v: 1, warmth: 0, total: 0, up: { heat: 0, sun: 0, glow: 0, luck: 0 }, cur: 0, unlocked: 0, isl: {}, book: [], gold: [], chests: 0, runs: 0, look: 0, looks: [0], muted: false, hint: true, daily: { day: '', best: 0 } });
export function load(raw: string | null): Save { const s = fresh(); if (!raw) return s; try { const o = JSON.parse(raw); if (o && o.v === 1) { Object.assign(s, o); s.up = Object.assign(fresh().up, o.up); s.gold = Array.isArray(o.gold) ? o.gold : []; s.chests = o.chests || 0; s.cur = Math.min(s.cur, ISLANDS.length - 1); } } catch (e) { /* fresh */ } return s; }
export const islandSave = (s: Save, id: string): IslandSave => (s.isl[id] = s.isl[id] || { thawed: [], done: false, runs: 0 });

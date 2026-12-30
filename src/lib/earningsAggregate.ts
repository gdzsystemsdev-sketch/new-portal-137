/* Shared A–AN earnings-day aggregations for the Admin, Model and Team
   analytics views. Reads only the local earnings day store (earningsSheet.ts)
   — Day rows always carry freshly recomputed derived columns, and CSV
   Week/Month/Grand-Total subtotal rows are never stored, so nothing here can
   ever double-count. Zero Supabase, zero network. */

import { loadEarningsDayRows, type EarningsDayRow } from '@/lib/earningsSheet';
import { readKV, writeKV } from '@/lib/snapshotStore';
import { safeTrim } from '@/lib/strings';

/* ---------- Last import stats (Admin) ---------- */

const LAST_IMPORT_KV_KEY = 'minicookies_earnings_last_import';

export interface LastImportStats {
  importedCount: number;
  skippedSubtotalRows: number;
  at: string; // ISO
}

export function loadLastImportStats(): LastImportStats | null {
  const raw = readKV<unknown>(LAST_IMPORT_KV_KEY, null);
  if (!raw || typeof raw !== 'object') return null;
  const source = raw as Record<string, unknown>;
  const at = safeTrim(source.at);
  if (!at) return null;
  return {
    importedCount: Number(source.importedCount) || 0,
    skippedSubtotalRows: Number(source.skippedSubtotalRows) || 0,
    at,
  };
}

export function saveLastImportStats(importedCount: number, skippedSubtotalRows: number): void {
  writeKV(LAST_IMPORT_KV_KEY, {
    importedCount,
    skippedSubtotalRows,
    at: new Date().toISOString(),
  });
}

/* ---------- Row loading & scoping ---------- */

export function loadDayRows(): EarningsDayRow[] {
  return loadEarningsDayRows();
}

export function rowsInIsoRange(
  rows: EarningsDayRow[],
  range: { start: string; end: string } | null
): EarningsDayRow[] {
  if (!range || !range.start || !range.end) return rows;
  return rows.filter((row) => row.earning_date >= range.start && row.earning_date <= range.end);
}

/* Day rows are keyed by model_name (the CSV/ledger name), so every scoped
   view matches on the same normalized lowercase name. */
export function rowsForModelName(rows: EarningsDayRow[], modelName: string): EarningsDayRow[] {
  return rowsForModelNames(rows, [modelName]);
}

export function rowsForModelNames(rows: EarningsDayRow[], names: string[]): EarningsDayRow[] {
  const set = new Set(names.map((n) => safeTrim(n).toLowerCase()).filter(Boolean));
  if (set.size === 0) return [];
  return rows.filter((row) => set.has(safeTrim(row.model_name).toLowerCase()));
}

/* ---------- Totals (exact A–AN column sums) ---------- */

export interface SheetTotals {
  stripchatUsd: number;
  stripchatTokens: number;
  chaturbateUsd: number;
  chaturbateTokens: number;
  myfreecamsUsd: number;
  myfreecamsTokens: number;
  whatsappUsd: number;
  telegramUsd: number;
  snapchatUsd: number;
  viberUsd: number;
  onlyfansUsd: number;
  totalTokens: number;
  totalStreaming: number;
  totalOffPlatform: number;
  totalSubscription: number;
  subAgencySplit: number;
  subModelSplit: number;
  totalGross: number;
  agencySplit: number;
  netModelPayout: number;
  daysWorked: number;
  daysOff: number;
  dayCount: number;
}

export function emptySheetTotals(): SheetTotals {
  return {
    stripchatUsd: 0,
    stripchatTokens: 0,
    chaturbateUsd: 0,
    chaturbateTokens: 0,
    myfreecamsUsd: 0,
    myfreecamsTokens: 0,
    whatsappUsd: 0,
    telegramUsd: 0,
    snapchatUsd: 0,
    viberUsd: 0,
    onlyfansUsd: 0,
    totalTokens: 0,
    totalStreaming: 0,
    totalOffPlatform: 0,
    totalSubscription: 0,
    subAgencySplit: 0,
    subModelSplit: 0,
    totalGross: 0,
    agencySplit: 0,
    netModelPayout: 0,
    daysWorked: 0,
    daysOff: 0,
    dayCount: 0,
  };
}

function addRow(totals: SheetTotals, row: EarningsDayRow): void {
  totals.stripchatUsd += row.stripchat_usd;
  totals.stripchatTokens += row.stripchat_tokens;
  totals.chaturbateUsd += row.chaturbate_usd;
  totals.chaturbateTokens += row.chaturbate_tokens;
  totals.myfreecamsUsd += row.myfreecams_usd;
  totals.myfreecamsTokens += row.myfreecams_tokens;
  totals.whatsappUsd += row.whatsapp_usd;
  totals.telegramUsd += row.telegram_usd;
  totals.snapchatUsd += row.snapchat_usd;
  totals.viberUsd += row.viber_usd;
  totals.onlyfansUsd += row.onlyfans_usd;
  totals.totalTokens += row.total_tokens;
  totals.totalStreaming += row.total_streaming_usd;
  totals.totalOffPlatform += row.total_off_platform_usd;
  totals.totalSubscription += row.total_subscription_usd;
  totals.subAgencySplit += row.sub_agency_split_usd;
  totals.subModelSplit += row.sub_model_split_usd;
  totals.totalGross += row.total_gross_usd;
  totals.agencySplit += row.agency_split_usd;
  totals.netModelPayout += row.net_model_payout_usd;
  totals.dayCount += 1;
  if (row.streaming_day_worked) totals.daysWorked += 1;
  else totals.daysOff += 1;
}

const round2 = (value: number): number => Math.round(value * 100) / 100;

function finalizeTotals(totals: SheetTotals): SheetTotals {
  totals.stripchatUsd = round2(totals.stripchatUsd);
  totals.chaturbateUsd = round2(totals.chaturbateUsd);
  totals.myfreecamsUsd = round2(totals.myfreecamsUsd);
  totals.whatsappUsd = round2(totals.whatsappUsd);
  totals.telegramUsd = round2(totals.telegramUsd);
  totals.snapchatUsd = round2(totals.snapchatUsd);
  totals.viberUsd = round2(totals.viberUsd);
  totals.onlyfansUsd = round2(totals.onlyfansUsd);
  totals.totalStreaming = round2(totals.totalStreaming);
  totals.totalOffPlatform = round2(totals.totalOffPlatform);
  totals.totalSubscription = round2(totals.totalSubscription);
  totals.subAgencySplit = round2(totals.subAgencySplit);
  totals.subModelSplit = round2(totals.subModelSplit);
  totals.totalGross = round2(totals.totalGross);
  totals.agencySplit = round2(totals.agencySplit);
  totals.netModelPayout = round2(totals.netModelPayout);
  return totals;
}

export function sumDayRows(rows: EarningsDayRow[]): SheetTotals {
  const totals = emptySheetTotals();
  for (const row of rows) addRow(totals, row);
  return finalizeTotals(totals);
}

/* ---------- Rollups (daily / weekly / monthly) ---------- */

export interface SheetRollup {
  key: string;
  label: string;
  totals: SheetTotals;
}

function isoAddDays(dateIso: string, days: number): string {
  const date = new Date(dateIso + 'T00:00:00Z');
  if (Number.isNaN(date.getTime())) return dateIso;
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function mondayOf(dateIso: string): string {
  const date = new Date(dateIso + 'T00:00:00Z');
  if (Number.isNaN(date.getTime())) return dateIso;
  const day = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - day);
  return date.toISOString().slice(0, 10);
}

export function fmtDdMm(dateIso: string): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  if (!y || !m || !d) return dateIso;
  return String(d).padStart(2, '0') + '/' + String(m).padStart(2, '0');
}

export function fmtDdMmYyyy(dateIso: string): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  if (!y || !m || !d) return dateIso;
  return String(d).padStart(2, '0') + '/' + String(m).padStart(2, '0') + '/' + y;
}

function rollupBy(
  rows: EarningsDayRow[],
  keyOf: (row: EarningsDayRow) => { key: string; label: string }
): SheetRollup[] {
  const map = new Map<string, { label: string; totals: SheetTotals }>();
  for (const row of rows) {
    const { key, label } = keyOf(row);
    let entry = map.get(key);
    if (!entry) {
      entry = { label, totals: emptySheetTotals() };
      map.set(key, entry);
    }
    addRow(entry.totals, row);
  }
  return [...map.entries()]
    .map(([key, entry]) => ({ key, label: entry.label, totals: finalizeTotals(entry.totals) }))
    .sort((a, b) => b.key.localeCompare(a.key));
}

export function rollupDaily(rows: EarningsDayRow[]): SheetRollup[] {
  return rollupBy(rows, (row) => ({ key: row.earning_date, label: fmtDdMmYyyy(row.earning_date) }));
}

export function rollupWeekly(rows: EarningsDayRow[]): SheetRollup[] {
  return rollupBy(rows, (row) => {
    const monday = mondayOf(row.earning_date);
    return { key: monday, label: fmtDdMm(monday) + ' – ' + fmtDdMm(isoAddDays(monday, 6)) };
  });
}

export function rollupMonthly(rows: EarningsDayRow[]): SheetRollup[] {
  return rollupBy(rows, (row) => {
    const month = row.earning_date.slice(0, 7);
    return { key: month, label: month.slice(5, 7) + '/' + month.slice(0, 4) };
  });
}

/* ---------- Formatting ---------- */

export function fmtMoney(value: number): string {
  return (
    '$' +
    (Number.isFinite(value) ? value : 0).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

export function fmtTokens(value: number): string {
  return Math.round(Number.isFinite(value) ? value : 0).toLocaleString('en-US');
}

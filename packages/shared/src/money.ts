import type { Asset } from './contracts';

const TINYBARS_PER_HBAR = 100_000_000n;
const WEI_PER_ETH = 1_000_000_000_000_000_000n;

/**
 * Parse an integer base-unit string into bigint safely.
 */
export function parseUnits(units: string): bigint {
  if (!/^-?\d+$/.test(units.trim())) {
    throw new Error(`Invalid integer base units: "${units}"`);
  }
  return BigInt(units.trim());
}

/**
 * Add two integer base-unit amounts of the same asset.
 * Refuses to sum different assets without explicit FX conversion.
 */
export function addSameAssetUnits(a: string, b: string, assetA: Asset, assetB: Asset): string {
  if (assetA !== assetB) {
    throw new Error(`Cannot sum different assets (${assetA} and ${assetB}) without explicit quote`);
  }
  return (parseUnits(a) + parseUnits(b)).toString();
}

/**
 * Subtract b from a in the same asset's base units.
 */
export function subSameAssetUnits(a: string, b: string, assetA: Asset, assetB: Asset): string {
  if (assetA !== assetB) {
    throw new Error(`Cannot subtract different assets (${assetA} and ${assetB}) without explicit quote`);
  }
  return (parseUnits(a) - parseUnits(b)).toString();
}

/**
 * Convert HBAR decimal string (e.g. "24.00") to tinybars string.
 */
export function hbarToTinybar(hbar: string): string {
  const [wholePart = '0', fracPart = ''] = hbar.trim().split('.');
  const paddedFrac = fracPart.padEnd(8, '0').slice(0, 8);
  const sign = wholePart.startsWith('-') ? -1n : 1n;
  const absWhole = BigInt(wholePart.replace('-', '') || '0');
  const absFrac = BigInt(paddedFrac || '0');
  return (sign * (absWhole * TINYBARS_PER_HBAR + absFrac)).toString();
}

/**
 * Format tinybars integer string into human-readable HBAR (e.g. "24.00").
 */
export function formatTinybarToHbar(units: string, decimals = 2): string {
  const val = parseUnits(units);
  const sign = val < 0n ? '-' : '';
  const abs = val < 0n ? -val : val;
  const whole = abs / TINYBARS_PER_HBAR;
  const frac = (abs % TINYBARS_PER_HBAR).toString().padStart(8, '0').slice(0, decimals);
  return decimals > 0 ? `${sign}${whole}.${frac}` : `${sign}${whole}`;
}

/**
 * Format wei integer string into human-readable ETH (e.g. "0.2500").
 */
export function formatWeiToEth(units: string, decimals = 4): string {
  const val = parseUnits(units);
  const sign = val < 0n ? '-' : '';
  const abs = val < 0n ? -val : val;
  const whole = abs / WEI_PER_ETH;
  const frac = (abs % WEI_PER_ETH).toString().padStart(18, '0').slice(0, decimals);
  return decimals > 0 ? `${sign}${whole}.${frac}` : `${sign}${whole}`;
}

/**
 * Format integer base units according to asset.
 */
export function formatAssetUnits(units: string, asset: Asset): string {
  if (asset === 'HBAR') return `${formatTinybarToHbar(units, 2)} HBAR`;
  if (asset === 'ETH') return `${formatWeiToEth(units, 4)} ETH`;
  const val = parseUnits(units);
  const whole = val / 1_000_000n;
  const frac = (val % 1_000_000n).toString().padStart(6, '0').slice(0, 2);
  return `$${whole}.${frac}`;
}

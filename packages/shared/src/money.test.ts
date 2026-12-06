import { describe, expect, test } from 'bun:test';
import {
  addSameAssetUnits,
  formatAssetUnits,
  formatTinybarToHbar,
  hbarToTinybar,
  subSameAssetUnits
} from './money';

describe('money invariants', () => {
  test('converts HBAR to tinybars and back accurately', () => {
    const tinybars = hbarToTinybar('24.00');
    expect(tinybars).toBe('2400000000');
    expect(formatTinybarToHbar(tinybars, 2)).toBe('24.00');
  });

  test('computes net HBAR in integer base units', () => {
    const payment = hbarToTinybar('24.00');
    const cost = hbarToTinybar('6.40');
    const net = subSameAssetUnits(payment, cost, 'HBAR', 'HBAR');
    expect(formatAssetUnits(net, 'HBAR')).toBe('17.60 HBAR');
  });

  test('refuses to sum HBAR and ETH without explicit FX conversion', () => {
    expect(() => addSameAssetUnits('100', '200', 'HBAR', 'ETH')).toThrow(
      'Cannot sum different assets'
    );
  });
});

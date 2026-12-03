import { describe, expect, test } from 'bun:test';
import { HEDERA_CHAIN_ID, validateTransaction, WEIBAR_PER_TINYBAR } from './chain';
import { evaluatePolicy } from './policy';

const payer = '0x0000000000000000000000000000000000000123';
const recipient = '0x0000000000000000000000000000000000000456';
const expected = { payer, recipient, amount: 500_000_000n, floorBlock: 100n, calldata: '0x' };
const valid = {
  chainId: HEDERA_CHAIN_ID, from: payer, to: recipient, value: expected.amount * WEIBAR_PER_TINYBAR,
  input: '0x', status: 'success', block: 101n,
} as const;

describe('Hedera payment proof', () => {
  test('matches the quote and confirms amounts in tinybars', () => {
    expect(validateTransaction(expected, valid)).toEqual({ kind: 'confirmed', block: 101n });
  });

  test('rejects incompatible evidence', () => {
    for (const mismatch of [
      { chainId: 295 }, { from: recipient }, { to: payer }, { value: valid.value + 1n },
      { input: '0xf00d' }, { status: 'reverted' as const }, { block: 100n },
    ]) expect(validateTransaction(expected, { ...valid, ...mismatch }).kind).toBe('invalid');
  });
});

describe('treasury policy', () => {
  const operation = { chain: 296, sender: payer, treasury: payer, target: recipient, allowedTarget: recipient, limit: 10n };
  test('allows the exact limit', () => {
    expect(evaluatePolicy({ ...operation, amount: 10n }).decision).toBe('allow');
  });
  test('denies overspending, wrong chain, wrong payer and unexpected targets', () => {
    for (const mismatch of [{ amount: 11n }, { chain: 295 }, { sender: recipient }, { target: payer }]) {
      const result = evaluatePolicy({ ...operation, amount: 5n, ...mismatch });
      expect(result.decision).toBe('deny');
      expect(result.reason.length).toBeGreaterThan(0);
    }
  });
});

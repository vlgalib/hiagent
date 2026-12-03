export function evaluatePolicy(input: {
  amount: bigint; limit: bigint; chain: number; sender: string; treasury: string; target: string; allowedTarget: string;
}) {
  if (input.chain !== 296) return { decision: 'deny', reason: 'Only Hedera Testnet is permitted.' } as const;
  if (input.sender !== input.treasury || input.target !== input.allowedTarget)
    return { decision: 'deny', reason: 'The payer or DeFi target is outside the allowlist.' } as const;
  if (input.amount <= 0n || input.amount > input.limit)
    return { decision: 'deny', reason: 'Amount is outside the treasury per-operation spending limit.' } as const;
  return { decision: 'allow', reason: 'Amount is within the limit and the treasury and DeFi target are allowlisted.' } as const;
}

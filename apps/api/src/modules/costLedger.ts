import type { LedgerEntry, Network } from '@hiagent/shared';
import { store } from '../store/store';

export const costLedger = {
  list(): LedgerEntry[] {
    return store.listLedger();
  },

  hasTx(network: Network, txId: string): boolean {
    return store.hasTxKey(network, txId);
  },

  record(entry: LedgerEntry) {
    store.addLedgerEntry(entry);
  }
};

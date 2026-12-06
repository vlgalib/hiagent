import type { AgentDescriptor } from '@hiagent/shared';
import { store } from '../store/store';
import { resolveAgentEns } from './agentIdentity';

export const agentRegistry = {
  list(): AgentDescriptor[] {
    return store.listAgents();
  },

  get(ensName: string): AgentDescriptor | undefined {
    return store.getAgent(ensName);
  },

  async refreshFromEns(ensName: string) {
    const resolution = await resolveAgentEns(ensName);
    const existing = store.getAgent(ensName);
    if (existing) {
      store.upsertAgent({
        ...existing,
        ensStatus: resolution.status,
        ownerAddress: resolution.ownerAddress ?? existing.ownerAddress,
        endpoint: resolution.endpoint ?? existing.endpoint,
        capability: resolution.capability ?? existing.capability,
        recordVersion: resolution.recordVersion ?? existing.recordVersion,
        lastActivityAt: resolution.resolvedAt
      });
    }
    return { resolution, agent: store.getAgent(ensName) ?? null };
  }
};

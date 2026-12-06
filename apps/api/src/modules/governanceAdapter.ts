import { store } from '../store/store';
import { evaluatePolicy, type PolicyEvaluationInput } from './budgetPolicy';

export const governanceAdapter = {
  getRoles() {
    return [
      { role: 'Owner', scope: 'Define policies, role assignments' },
      { role: 'Approver', scope: 'Review and approve operations' },
      { role: 'Executor', scope: 'Execute approved operations within policy' }
    ];
  },

  getBloxchainStatus() {
    const account = process.env.BLOXCHAIN_GOVERNED_ACCOUNT || null;
    return {
      enabled: Boolean(account),
      network: 'sepolia',
      governedAccount: account,
      mode: account ? 'onchain_bloxchain' : 'deterministic_preflight'
    };
  },

  evaluateAndRecord(input: PolicyEvaluationInput) {
    const decision = evaluatePolicy(input);
    const blox = this.getBloxchainStatus();
    if (blox.enabled) {
      decision.proofType = 'onchain_bloxchain';
      decision.explorerUrl = `https://sepolia.etherscan.io/address/${blox.governedAccount}`;
    }
    store.addDecision(decision);
    return decision;
  },

  listDecisions() {
    return store.listDecisions();
  }
};

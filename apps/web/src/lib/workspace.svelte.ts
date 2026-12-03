import { api, ApiError, connect, disconnect, send, type OperationView, type Workspace } from './client';

const storageKey = (id: string) => 'hiagent:payment:' + id;
const terminal = ['delivered', 'retryable', 'denied', 'approval_required', 'approved', 'executed'];
const pending = ['awaiting_confirmation', 'queued', 'running'];

class WorkspaceState {
  data = $state<Workspace | null>(null);
  loading = $state(true);
  error = $state('');
  busy = $state('');
  lastWalletResult = $state<Record<string, string>>({});
  private refreshSequence = 0;

  async refresh(reportError = true) {
    const seq = ++this.refreshSequence;
    try {
      const data = await api<Workspace>('workspace');
      if (seq === this.refreshSequence) {
        this.data = data;
        for (const row of data.operations) {
          if (row.receipt || row.pendingHash || terminal.includes(row.state) && row.state !== 'approved') this.forget(row.id);
          else {
            const saved = localStorage.getItem(storageKey(row.id));
            if (saved && this.lastWalletResult[row.id] !== saved) this.lastWalletResult[row.id] = saved;
          }
        }
      }
    } catch (error) {
      if (reportError && seq === this.refreshSequence) this.error = error instanceof Error ? error.message : 'Workspace unavailable.';
    } finally {
      if (seq === this.refreshSequence) this.loading = false;
    }
  }

  get shouldPoll() {
    return this.data?.operations.some((row) => pending.includes(row.state)) ?? false;
  }

  async task<T>(label: string, fn: () => Promise<T>): Promise<T | undefined> {
    if (this.busy) return;
    this.error = '';
    this.busy = label;
    try {
      return await fn();
    } catch (error) {
      this.error = error instanceof Error ? error.message : 'Try again shortly.';
    } finally {
      this.busy = '';
    }
  }

  login() {
    return this.task('Waiting for wallet…', async () => {
      if (!this.data) return;
      await connect(this.data.mode);
      await this.refresh();
    });
  }

  logout() {
    return this.task('Signing out…', async () => {
      await disconnect();
      this.data = null;
      await this.refresh();
    });
  }

  private remember(id: string, value: string) {
    localStorage.setItem(storageKey(id), value);
    this.lastWalletResult[id] = value;
  }

  private forget(id: string) {
    if (!localStorage.getItem(storageKey(id)) && !this.lastWalletResult[id]) return;
    localStorage.removeItem(storageKey(id));
    delete this.lastWalletResult[id];
  }

  private async submit(row: OperationView, hash?: string) {
    try {
      const updated = await api<OperationView>('operations/' + row.id + '/transaction', hash ? { hash } : {});
      if (updated.pendingHash || updated.receipt) this.forget(row.id);
      return updated;
    } catch (error) {
      if (error instanceof ApiError && error.status === 422) this.forget(row.id);
      throw error;
    } finally {
      await this.refresh(false);
    }
  }

  pay(row: OperationView) {
    return this.task('Waiting for wallet confirmation…', async () => {
      if (row.mode === 'simulation') return this.submit(row);
      const saved = localStorage.getItem(storageKey(row.id));
      if (saved && saved !== 'wallet_opened') return this.submit(row, saved);
      if (saved) throw new Error('Check wallet activity. If it sent a transaction, paste the hash below.');
      this.remember(row.id, 'wallet_opened');
      let hash: string;
      try {
        hash = await send(row);
      } catch (error) {
        const issue = error as { code?: number; cause?: { code?: number }; name?: string };
        if (issue.code === 4001 || issue.cause?.code === 4001 || issue.name === 'UserRejectedRequestError') this.forget(row.id);
        throw error;
      }
      this.remember(row.id, hash);
      return this.submit(row, hash);
    });
  }

  attach(row: OperationView, hash: string) {
    return this.task('Checking transaction…', async () => {
      if (!/^0x[0-9a-fA-F]{64}$/.test(hash)) throw new Error('Enter a 0x-prefixed Hedera EVM transaction hash.');
      this.remember(row.id, hash);
      return this.submit(row, hash);
    });
  }

  clearWalletAttempt(row: OperationView) {
    this.forget(row.id);
  }

  quote(subject: string) {
    return this.task('Creating quote…', async () => {
      const row = await api<OperationView>('reports', { id: crypto.randomUUID(), subject });
      await this.refresh();
      return row;
    });
  }

  propose(amount: string) {
    return this.task('Evaluating treasury policy…', async () => {
      const row = await api<OperationView>('proposals', { id: crypto.randomUUID(), amount });
      await this.refresh();
      return row;
    });
  }

  approve(row: OperationView) {
    return this.task('Recording approval…', async () => {
      await api('proposals/' + row.id + '/approve', {});
      await this.refresh();
    });
  }

  retry(row: OperationView) {
    return this.task('Queuing research…', async () => {
      await api('reports/' + row.id + '/retry', {});
      await this.refresh();
    });
  }
}

export const workspace = new WorkspaceState();

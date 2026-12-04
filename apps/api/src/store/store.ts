import {
  hbarToTinybar,
  parseUnits,
  type AgentDescriptor,
  type Job,
  type JobEvent,
  type JobReceipt,
  type LedgerEntry,
  type Network,
  type PolicyDecision,
  type Quote,
  type ReportDocument
} from '@hiagent/shared';
import { getDb } from '../db/client';
import {
  agentsTable,
  jobEventsTable,
  jobsTable,
  ledgerEntriesTable,
  policyDecisionsTable,
  quotesTable,
  receiptsTable,
  reportsTable
} from '../db/schema';
import {
  SEED_AGENTS,
  SEED_JOB,
  SEED_JOB_EVENTS,
  SEED_LEDGER,
  SEED_POLICY_DECISIONS,
  SEED_QUOTE,
  SEED_RECEIPT,
  SEED_REPORT
} from './seedData';

type EventListener = (event: JobEvent) => void;

export class HiAgentStore {
  private agents = new Map<string, AgentDescriptor>();
  private quotes = new Map<string, Quote>();
  private jobs = new Map<string, Job>();
  private events = new Map<string, JobEvent[]>();
  private ledger: LedgerEntry[] = [];
  private usedTxKeys = new Set<string>();
  private decisions: PolicyDecision[] = [];
  private reports = new Map<string, ReportDocument>();
  private receipts = new Map<string, JobReceipt>();
  private listeners = new Map<string, Set<EventListener>>();
  private jobCounter = 1042;
  private treasuryBaseHbarUnits = BigInt(hbarToTinybar('465.00'));
  private sepoliaEthBalanceWei = '250000000000000000'; // 0.2500 ETH
  private initialized = false;

  constructor() {
    this.seedMemory();
  }

  private seedMemory() {
    for (const a of SEED_AGENTS) this.agents.set(a.ensName, structuredClone(a));
    this.quotes.set(SEED_QUOTE.id, structuredClone(SEED_QUOTE));
    this.jobs.set(SEED_JOB.id, structuredClone(SEED_JOB));
    this.events.set(SEED_JOB.id, structuredClone(SEED_JOB_EVENTS));
    this.ledger = structuredClone(SEED_LEDGER);
    for (const entry of this.ledger) {
      if (entry.txId) {
        this.usedTxKeys.add(`${entry.network}:${entry.txId}`);
      }
    }
    this.decisions = structuredClone(SEED_POLICY_DECISIONS);
    this.reports.set(SEED_REPORT.id, structuredClone(SEED_REPORT));
    this.receipts.set(SEED_JOB.id, structuredClone(SEED_RECEIPT));
  }

  /**
   * Load persisted state from PostgreSQL (or seed empty tables).
   * Safe to call multiple times; falls back to in-memory store if DB unavailable.
   */
  async init(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;
    const db = getDb();
    if (!db) return;

    try {
      const dbAgents = await db.select().from(agentsTable);
      if (dbAgents.length === 0) {
        await this.seedPostgres();
        return;
      }

      this.agents.clear();
      for (const a of dbAgents) {
        this.agents.set(a.ensName, {
          ...a,
          role: a.role as AgentDescriptor['role'],
          paymentNetwork: a.paymentNetwork as Network,
          ensStatus: a.ensStatus as AgentDescriptor['ensStatus'],
          availability: 'available',
          serviceOffer: `${a.displayName} · Standard Service`,
          ensipStandards: ['ENSIP-25', 'ENSIP-26', 'ENSIP-28', 'ENSIP-31'],
          lastActivityAt: a.lastActivityAt.toISOString()
        });
      }

      const dbQuotes = await db.select().from(quotesTable);
      this.quotes.clear();
      for (const q of dbQuotes) {
        this.quotes.set(q.id, {
          ...q,
          network: q.network as Network,
          asset: q.asset as Quote['asset'],
          expiresAt: q.expiresAt.toISOString(),
          fxTimestamp: q.fxTimestamp ? q.fxTimestamp.toISOString() : null
        });
      }

      const dbJobs = await db.select().from(jobsTable);
      this.jobs.clear();
      for (const j of dbJobs) {
        const num = Number(j.id.replace('HA-', ''));
        if (Number.isFinite(num) && num > this.jobCounter) this.jobCounter = num;
        this.jobs.set(j.id, {
          ...j,
          status: j.status as Job['status'],
          createdAt: j.createdAt.toISOString(),
          updatedAt: j.updatedAt.toISOString()
        });
      }

      const dbEvents = await db.select().from(jobEventsTable);
      this.events.clear();
      for (const e of dbEvents) {
        const list = this.events.get(e.jobId) ?? [];
        list.push({
          ...e,
          stage: e.stage as JobEvent['stage'],
          status: e.status as JobEvent['status'],
          createdAt: e.createdAt.toISOString()
        });
        list.sort((a, b) => a.cursor - b.cursor);
        this.events.set(e.jobId, list);
      }

      const dbLedger = await db.select().from(ledgerEntriesTable);
      this.ledger = dbLedger
        .map((l) => ({
          ...l,
          network: l.network as Network,
          asset: l.asset as LedgerEntry['asset'],
          direction: l.direction as LedgerEntry['direction'],
          status: l.status as LedgerEntry['status'],
          createdAt: l.createdAt.toISOString()
        }))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      this.usedTxKeys.clear();
      for (const entry of this.ledger) {
        if (entry.txId) this.usedTxKeys.add(`${entry.network}:${entry.txId}`);
      }

      const dbDecisions = await db.select().from(policyDecisionsTable);
      this.decisions = dbDecisions
        .map((d) => ({
          ...d,
          network: d.network as Network,
          verdict: d.verdict as PolicyDecision['verdict'],
          proofType: d.proofType as PolicyDecision['proofType'],
          createdAt: d.createdAt.toISOString()
        }))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      const dbReports = await db.select().from(reportsTable);
      this.reports.clear();
      for (const r of dbReports) {
        this.reports.set(r.id, {
          ...r,
          docsmintExportStatus: r.docsmintExportStatus as ReportDocument['docsmintExportStatus'],
          snapshotAt: r.snapshotAt.toISOString()
        });
      }

      const dbReceipts = await db.select().from(receiptsTable);
      this.receipts.clear();
      for (const rc of dbReceipts) {
        this.receipts.set(rc.jobId, {
          ...rc,
          network: rc.network as Network,
          asset: rc.asset as JobReceipt['asset'],
          generatedAt: rc.generatedAt.toISOString()
        });
      }
    } catch (err) {
      console.warn('[store] PostgreSQL unavailable, using in-memory store:', err instanceof Error ? err.message : err);
    }
  }

  private async seedPostgres() {
    const db = getDb();
    if (!db) return;
    for (const a of SEED_AGENTS) {
      await db.insert(agentsTable).values({ ...a, lastActivityAt: new Date(a.lastActivityAt) }).onConflictDoNothing();
    }
    await db
      .insert(quotesTable)
      .values({
        ...SEED_QUOTE,
        expiresAt: new Date(SEED_QUOTE.expiresAt),
        fxTimestamp: SEED_QUOTE.fxTimestamp ? new Date(SEED_QUOTE.fxTimestamp) : null
      })
      .onConflictDoNothing();
    await db
      .insert(jobsTable)
      .values({
        ...SEED_JOB,
        createdAt: new Date(SEED_JOB.createdAt),
        updatedAt: new Date(SEED_JOB.updatedAt)
      })
      .onConflictDoNothing();
    for (const e of SEED_JOB_EVENTS) {
      await db.insert(jobEventsTable).values({ ...e, createdAt: new Date(e.createdAt) }).onConflictDoNothing();
    }
    for (const l of SEED_LEDGER) {
      await db.insert(ledgerEntriesTable).values({ ...l, createdAt: new Date(l.createdAt) }).onConflictDoNothing();
    }
    for (const d of SEED_POLICY_DECISIONS) {
      await db.insert(policyDecisionsTable).values({ ...d, createdAt: new Date(d.createdAt) }).onConflictDoNothing();
    }
    await db
      .insert(reportsTable)
      .values({ ...SEED_REPORT, snapshotAt: new Date(SEED_REPORT.snapshotAt) })
      .onConflictDoNothing();
    await db
      .insert(receiptsTable)
      .values({ ...SEED_RECEIPT, generatedAt: new Date(SEED_RECEIPT.generatedAt) })
      .onConflictDoNothing();
  }

  getRecoverableJobs(): Array<{ jobId: string; txId: string }> {
    const out: Array<{ jobId: string; txId: string }> = [];
    for (const job of this.jobs.values()) {
      if (['payment_verified', 'acquiring_data', 'researching'].includes(job.status)) {
        const paymentEntry = this.ledger.find(
          (l) => l.jobId === job.id && l.direction === 'in' && l.txId
        );
        if (paymentEntry?.txId) {
          out.push({ jobId: job.id, txId: paymentEntry.txId });
        }
      }
    }
    return out;
  }

  nextJobId(): string {
    this.jobCounter += 1;
    return `HA-${this.jobCounter}`;
  }

  listAgents(): AgentDescriptor[] {
    return Array.from(this.agents.values());
  }

  getAgent(ensName: string): AgentDescriptor | undefined {
    return this.agents.get(ensName);
  }

  upsertAgent(agent: AgentDescriptor) {
    this.agents.set(agent.ensName, agent);
    const db = getDb();
    if (db) {
      void db
        .insert(agentsTable)
        .values({ ...agent, lastActivityAt: new Date(agent.lastActivityAt) })
        .onConflictDoUpdate({
          target: agentsTable.ensName,
          set: {
            ensStatus: agent.ensStatus,
            ownerAddress: agent.ownerAddress,
            endpoint: agent.endpoint,
            capability: agent.capability,
            recordVersion: agent.recordVersion,
            lastActivityAt: new Date(agent.lastActivityAt)
          }
        })
        .catch(() => {});
    }
  }

  saveQuote(quote: Quote) {
    this.quotes.set(quote.id, quote);
    const db = getDb();
    if (db) {
      void db
        .insert(quotesTable)
        .values({
          ...quote,
          expiresAt: new Date(quote.expiresAt),
          fxTimestamp: quote.fxTimestamp ? new Date(quote.fxTimestamp) : null
        })
        .onConflictDoNothing()
        .catch(() => {});
    }
  }

  getQuote(id: string): Quote | undefined {
    return this.quotes.get(id);
  }

  listJobs(): Job[] {
    return Array.from(this.jobs.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
  }

  getJob(id: string): Job | undefined {
    return this.jobs.get(id);
  }

  saveJob(job: Job) {
    this.jobs.set(job.id, job);
    const db = getDb();
    if (db) {
      void db
        .insert(jobsTable)
        .values({
          ...job,
          createdAt: new Date(job.createdAt),
          updatedAt: new Date(job.updatedAt)
        })
        .onConflictDoUpdate({
          target: jobsTable.id,
          set: {
            status: job.status,
            paymentUnits: job.paymentUnits,
            knownCostUnits: job.knownCostUnits,
            reportId: job.reportId,
            updatedAt: new Date(job.updatedAt)
          }
        })
        .catch(() => {});
    }
  }

  appendEvent(
    jobId: string,
    partial: Omit<JobEvent, 'id' | 'cursor' | 'jobId' | 'createdAt'>
  ): JobEvent {
    const list = this.events.get(jobId) ?? [];
    const cursor = list.length + 1;
    const evt: JobEvent = {
      id: `evt-${jobId}-${cursor}`,
      cursor,
      jobId,
      createdAt: new Date().toISOString(),
      ...partial
    };
    list.push(evt);
    this.events.set(jobId, list);

    const db = getDb();
    if (db) {
      void db
        .insert(jobEventsTable)
        .values({ ...evt, createdAt: new Date(evt.createdAt) })
        .onConflictDoNothing()
        .catch(() => {});
    }

    const subs = this.listeners.get(jobId);
    if (subs) {
      for (const cb of subs) cb(evt);
    }
    return evt;
  }

  getEvents(jobId: string, afterCursor = 0): JobEvent[] {
    const list = this.events.get(jobId) ?? [];
    return list.filter((e) => e.cursor > afterCursor);
  }

  subscribeEvents(jobId: string, cb: EventListener): () => void {
    let set = this.listeners.get(jobId);
    if (!set) {
      set = new Set();
      this.listeners.set(jobId, set);
    }
    set.add(cb);
    return () => {
      set?.delete(cb);
    };
  }

  hasTxKey(network: Network, txId: string): boolean {
    return this.usedTxKeys.has(`${network}:${txId}`);
  }

  addLedgerEntry(entry: LedgerEntry) {
    if (entry.txId) {
      const key = `${entry.network}:${entry.txId}`;
      if (this.usedTxKeys.has(key)) {
        throw new Error(`Duplicate transaction binding for ${key}`);
      }
      this.usedTxKeys.add(key);
    }
    this.ledger.unshift(entry);
    const db = getDb();
    if (db) {
      void db
        .insert(ledgerEntriesTable)
        .values({ ...entry, createdAt: new Date(entry.createdAt) })
        .onConflictDoNothing()
        .catch(() => {});
    }
  }

  listLedger(): LedgerEntry[] {
    return this.ledger;
  }

  addDecision(decision: PolicyDecision) {
    this.decisions.unshift(decision);
    const db = getDb();
    if (db) {
      void db
        .insert(policyDecisionsTable)
        .values({ ...decision, createdAt: new Date(decision.createdAt) })
        .onConflictDoNothing()
        .catch(() => {});
    }
  }

  listDecisions(): PolicyDecision[] {
    return this.decisions;
  }

  saveReport(report: ReportDocument) {
    this.reports.set(report.id, report);
    const db = getDb();
    if (db) {
      void db
        .insert(reportsTable)
        .values({ ...report, snapshotAt: new Date(report.snapshotAt) })
        .onConflictDoUpdate({
          target: reportsTable.id,
          set: { docsmintExportStatus: report.docsmintExportStatus }
        })
        .catch(() => {});
    }
  }

  getReport(id: string): ReportDocument | undefined {
    return this.reports.get(id);
  }

  saveReceipt(receipt: JobReceipt) {
    this.receipts.set(receipt.jobId, receipt);
    const db = getDb();
    if (db) {
      void db
        .insert(receiptsTable)
        .values({ ...receipt, generatedAt: new Date(receipt.generatedAt) })
        .onConflictDoNothing()
        .catch(() => {});
    }
  }

  getReceipt(jobId: string): JobReceipt | undefined {
    return this.receipts.get(jobId);
  }

  getTreasurySummary() {
    let hbarIn = 0n;
    let hbarOut = 0n;
    for (const item of this.ledger) {
      if (item.network === 'hedera-testnet' && item.asset === 'HBAR' && item.status === 'confirmed') {
        const amt = parseUnits(item.amountUnits);
        if (item.direction === 'in') hbarIn += amt;
        if (item.direction === 'out') hbarOut += amt;
      }
    }
    const availableHbarUnits = (this.treasuryBaseHbarUnits + hbarIn - hbarOut).toString();
    return {
      hedera: {
        network: 'hedera-testnet' as const,
        accountId: process.env.HEDERA_TREASURY_ACCOUNT_ID || '0.0.1234567',
        availableUnits: availableHbarUnits,
        holdsUnits: '0',
        revenueUnits: hbarIn.toString(),
        costUnits: hbarOut.toString(),
        netUnits: (hbarIn - hbarOut).toString(),
        quoteUsd: '0.0540',
        quoteFreshnessSec: 18
      },
      sepolia: {
        network: 'sepolia' as const,
        ensName: 'treasury.hiagent.eth',
        address: '0x8F4E91c0A22D7e4b6F19C3b7',
        balanceWei: this.sepoliaEthBalanceWei,
        quoteUsd: '3420.00',
        quoteFreshnessSec: 24
      },
      ledger: this.ledger,
      decisions: this.decisions
    };
  }
}

export const store = new HiAgentStore();

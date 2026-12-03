CREATE TABLE IF NOT EXISTS operations (
  id uuid PRIMARY KEY,
  owner text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('report', 'treasury')),
  mode text NOT NULL CHECK (mode IN ('simulation', 'testnet')),
  state text NOT NULL CHECK (state IN ('quoted', 'awaiting_confirmation', 'queued', 'running', 'delivered', 'retryable', 'denied', 'approval_required', 'approved', 'executed')),
  subject text NOT NULL,
  payer text NOT NULL,
  recipient text NOT NULL,
  amount bigint NOT NULL CONSTRAINT operations_positive_amount CHECK (amount > 0),
  chain_id integer NOT NULL,
  calldata text NOT NULL,
  decision text CHECK (decision IN ('allow', 'deny')),
  reason text,
  policy_limit bigint,
  floor_block bigint,
  pending_hash text,
  confirmed_hash text,
  block_number bigint,
  trace_id text NOT NULL,
  report jsonb,
  error text,
  lease_token uuid,
  lease_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS operations_confirmed_hash ON operations (chain_id, confirmed_hash);
CREATE UNIQUE INDEX IF NOT EXISTS operations_active_report ON operations (mode, payer)
  WHERE kind = 'report' AND state IN ('quoted', 'awaiting_confirmation');
CREATE INDEX IF NOT EXISTS operations_owner_mode ON operations (owner, mode, created_at);
CREATE INDEX IF NOT EXISTS operations_worker ON operations (mode, state, lease_until);
CREATE UNIQUE INDEX IF NOT EXISTS operations_active_treasury ON operations (mode, payer)
  WHERE kind = 'treasury' AND state IN ('approved', 'awaiting_confirmation');

<script lang="ts">
  import { Check, Copy, ExternalLink, FileCheck2, X } from 'lucide-svelte';
  import { StatusBadge } from '@hiai-gg/hiai-ui';

  export interface EvidencePayload {
    title: string;
    subtitle?: string;
    status?: string;
    fields: Array<{ label: string; value: string; mono?: boolean }>;
    links?: Array<{ label: string; url: string }>;
    json?: unknown;
  }

  let {
    evidence,
    onClose
  }: {
    evidence: EvidencePayload | null;
    onClose?: () => void;
  } = $props();

  let copied = $state(false);
  let showJson = $state(false);

  async function copyJson() {
    if (!evidence?.json) return;
    await navigator.clipboard.writeText(JSON.stringify(evidence.json, null, 2));
    copied = true;
    setTimeout(() => (copied = false), 1600);
  }
</script>

{#if evidence}
  <aside
    aria-label="Evidence Inspector"
    class="hi-card flex flex-col gap-4 p-4 text-sm"
  >
    <div class="flex items-start justify-between gap-2 border-b border-[#1e282b] pb-3">
      <div class="flex items-center gap-2">
        <FileCheck2 class="h-4 w-4 text-[#2dd4bf]" />
        <div>
          <h3 class="font-semibold text-[#e6edf0]">Evidence Inspector</h3>
          <p class="text-xs text-[#8b9aa0]">{evidence.title}</p>
        </div>
      </div>
      {#if onClose}
        <button
          type="button"
          onclick={onClose}
          aria-label="Close Evidence Inspector"
          class="hi-focus rounded-md p-1 text-[#8b9aa0] hover:bg-[#1a2326] hover:text-white"
        >
          <X class="h-4 w-4" />
        </button>
      {/if}
    </div>

    {#if evidence.status}
      <div class="flex items-center justify-between">
        <span class="text-xs text-[#8b9aa0]">{evidence.subtitle ?? 'Verification'}</span>
        <StatusBadge status={evidence.status} size="sm" />
      </div>
    {/if}

    <dl class="space-y-2.5">
      {#each evidence.fields as field}
        <div class="flex items-baseline justify-between gap-3 border-b border-[#192124] pb-2">
          <dt class="text-xs text-[#8b9aa0]">{field.label}</dt>
          <dd
            class="text-right text-xs text-[#e6edf0] {field.mono ? 'font-mono break-all' : 'font-medium'}"
          >
            {field.value}
          </dd>
        </div>
      {/each}
    </dl>

    {#if evidence.links && evidence.links.length > 0}
      <div class="flex flex-col gap-1.5">
        {#each evidence.links as link}
          <a
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            class="hi-focus inline-flex items-center justify-between rounded-lg border border-[#1e282b] bg-[#0e1315] px-3 py-2 text-xs text-[#2dd4bf] hover:border-[#2dd4bf]/50"
          >
            <span>{link.label}</span>
            <ExternalLink class="h-3.5 w-3.5" />
          </a>
        {/each}
      </div>
    {/if}

    {#if evidence.json}
      <div class="space-y-2">
        <div class="flex items-center justify-between">
          <button
            type="button"
            onclick={() => (showJson = !showJson)}
            class="hi-focus text-xs font-medium text-[#2dd4bf] hover:underline"
          >
            {showJson ? 'Hide raw proof JSON' : 'Inspect raw proof JSON'}
          </button>
          <button
            type="button"
            onclick={copyJson}
            class="hi-focus inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-[#8b9aa0] hover:bg-[#1a2326] hover:text-white"
          >
            {#if copied}
              <Check class="h-3.5 w-3.5 text-[#2dd4bf]" />
              <span>Copied</span>
            {:else}
              <Copy class="h-3.5 w-3.5" />
              <span>Copy</span>
            {/if}
          </button>
        </div>
        {#if showJson}
          <pre
            class="max-h-60 overflow-auto rounded-lg border border-[#1e282b] bg-[#080b0c] p-3 font-mono text-[11px] leading-relaxed text-[#a8c2c7]"
          >{JSON.stringify(evidence.json, null, 2)}</pre>
        {/if}
      </div>
    {/if}
  </aside>
{/if}

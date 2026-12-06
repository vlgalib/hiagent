<script lang="ts">
  import '../app.css';
  import { page } from '$app/state';
  import { afterNavigate } from '$app/navigation';
  import {
    Activity,
    Bot,
    Briefcase,
    KeyRound,
    Landmark,
    Lock,
    Menu,
    Plug,
    ShieldCheck,
    X
  } from 'lucide-svelte';
  import { LiveIndicator, Sonner } from '@hiai-gg/hiai-ui';
  import { getOperatorToken, setOperatorToken } from '$lib/api';

  let { children } = $props();
  let mobileMenuOpen = $state(false);
  let operatorUnlocked = $state(false);
  let showOperatorModal = $state(false);
  let operatorTokenInput = $state('');

  $effect(() => {
    operatorUnlocked = Boolean(getOperatorToken());
  });

  function saveOperatorAccess() {
    setOperatorToken(operatorTokenInput);
    operatorUnlocked = Boolean(getOperatorToken());
    showOperatorModal = false;
  }

  function lockOperatorAccess() {
    setOperatorToken('');
    operatorTokenInput = '';
    operatorUnlocked = false;
  }

  const navItems = [
    { href: '/overview', label: 'Overview', icon: Activity },
    { href: '/agents', label: 'Agents', icon: Bot },
    { href: '/jobs', label: 'Jobs', icon: Briefcase },
    { href: '/treasury', label: 'Treasury', icon: Landmark },
    { href: '/governance', label: 'Governance', icon: ShieldCheck },
    { href: '/connect', label: 'API & MCP', icon: Plug }
  ];

  const isLanding = $derived(page.url.pathname === '/');

  afterNavigate(() => {
    mobileMenuOpen = false;
  });

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      if (mobileMenuOpen) mobileMenuOpen = false;
      if (showOperatorModal) showOperatorModal = false;
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} />
<Sonner />

{#if isLanding}
  {@render children()}
{:else}
  <div class="flex min-h-screen bg-[#0b0f10] text-[#e6edf0]">
    <!-- Desktop Sidebar -->
    <aside
      aria-label="Primary Navigation"
      class="hidden w-60 shrink-0 flex-col border-r border-[#1e282b] bg-[#0d1214] lg:flex"
    >
      <a href="/" class="hi-focus flex items-center gap-2.5 border-b border-[#1e282b] px-5 py-4">
        <div
          class="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2dd4bf]/15 text-[#2dd4bf] font-bold"
        >
          H
        </div>
        <div>
          <div class="text-sm font-semibold tracking-tight text-white">HiAgent</div>
          <div class="text-[11px] text-[#8b9aa0]">Agentic Finance</div>
        </div>
      </a>

      <nav class="flex flex-1 flex-col gap-1 p-3">
        {#each navItems as item}
          {@const active = page.url.pathname.startsWith(item.href)}
          {@const Icon = item.icon}
          <a
            href={item.href}
            class="hi-focus flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors {active
              ? 'bg-[#2dd4bf]/14 text-[#2dd4bf] border border-[#2dd4bf]/30'
              : 'text-[#8b9aa0] hover:bg-[#151c1f] hover:text-[#e6edf0]'}"
          >
            <Icon class="h-4 w-4 shrink-0" />
            <span>{item.label}</span>
          </a>
        {/each}
      </nav>

      <div class="border-t border-[#1e282b] p-4 text-xs text-[#8b9aa0]">
        <div class="flex items-center justify-between">
          <span>Networks</span>
          <span class="text-[#2dd4bf]">Testnet</span>
        </div>
        <div class="mt-1 text-[11px] text-[#6d7c82]">Hedera · Sepolia ENSv2</div>
      </div>
    </aside>

    <!-- Mobile Drawer -->
    {#if mobileMenuOpen}
      <div
        class="fixed inset-0 z-40 bg-black/60 lg:hidden"
        role="presentation"
        onclick={() => (mobileMenuOpen = false)}
      ></div>
      <aside
        aria-label="Mobile Navigation"
        class="fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-[#1e282b] bg-[#0d1214] lg:hidden"
      >
        <div class="flex items-center justify-between border-b border-[#1e282b] px-4 py-3.5">
          <a href="/" class="flex items-center gap-2 font-semibold text-white">
            <span class="flex h-7 w-7 items-center justify-center rounded bg-[#2dd4bf]/15 text-[#2dd4bf]">H</span>
            HiAgent
          </a>
          <button
            type="button"
            onclick={() => (mobileMenuOpen = false)}
            aria-label="Close navigation menu"
            class="hi-focus rounded p-1 text-[#8b9aa0] hover:text-white"
          >
            <X class="h-5 w-5" />
          </button>
        </div>
        <nav class="flex flex-1 flex-col gap-1 p-3">
          {#each navItems as item}
            {@const active = page.url.pathname.startsWith(item.href)}
            {@const Icon = item.icon}
            <a
              href={item.href}
              onclick={() => (mobileMenuOpen = false)}
              class="hi-focus flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium {active
                ? 'bg-[#2dd4bf]/14 text-[#2dd4bf]'
                : 'text-[#8b9aa0] hover:bg-[#151c1f] hover:text-white'}"
            >
              <Icon class="h-4 w-4" />
              <span>{item.label}</span>
            </a>
          {/each}
        </nav>
      </aside>
    {/if}

    <!-- Main Content -->
    <div class="flex min-w-0 flex-1 flex-col">
      <header
        class="flex flex-wrap items-center justify-between gap-3 border-b border-[#1e282b] bg-[#0d1214]/90 px-4 py-3 sm:px-6"
      >
        <div class="flex items-center gap-3">
          <button
            type="button"
            onclick={() => (mobileMenuOpen = true)}
            aria-label="Open navigation menu"
            class="hi-focus rounded-lg border border-[#1e282b] p-1.5 text-[#8b9aa0] hover:text-white lg:hidden"
          >
            <Menu class="h-5 w-5" />
          </button>
          <span class="hidden text-xs text-[#8b9aa0] sm:inline">
            Financial Infrastructure for Autonomous Agents
          </span>
          <span
            class="rounded-full border border-[#2dd4bf]/40 bg-[#2dd4bf]/15 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-[#2dd4bf]"
          >
            TESTNET & DEMO
          </span>
          <span class="hidden text-xs text-[#8b9aa0] md:inline">Read-only guest mode</span>
        </div>

        <div class="flex items-center gap-3 text-xs text-[#8b9aa0]">
          {#if operatorUnlocked}
            <button
              type="button"
              onclick={lockOperatorAccess}
              class="hi-focus inline-flex items-center gap-1.5 rounded-md border border-[#2dd4bf]/40 bg-[#2dd4bf]/10 px-2.5 py-1 text-[11px] font-medium text-[#2dd4bf]"
            >
              <KeyRound class="h-3 w-3" />
              <span>Operator Unlocked (Lock)</span>
            </button>
          {:else}
            <button
              type="button"
              onclick={() => (showOperatorModal = true)}
              class="hi-focus inline-flex items-center gap-1.5 rounded-md border border-[#1e282b] bg-[#111618] px-2.5 py-1 text-[11px] text-[#8b9aa0] hover:text-white"
            >
              <Lock class="h-3 w-3" />
              <span>Operator Mode</span>
            </button>
          {/if}
          <LiveIndicator connected={true} />
          <span class="hidden sm:inline">Hedera + Sepolia</span>
        </div>
      </header>

      {#if showOperatorModal}
        <div
          role="presentation"
          onclick={() => (showOperatorModal = false)}
          class="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Unlock Operator Mode"
            tabindex="-1"
            onclick={(e) => e.stopPropagation()}
            onkeydown={(e) => e.key === 'Escape' && (showOperatorModal = false)}
            class="hi-card w-full max-w-md p-5 space-y-4"
          >
            <div class="flex items-center justify-between">
              <h2 class="text-sm font-semibold text-white">Unlock Operator Mode</h2>
              <button
                type="button"
                onclick={() => (showOperatorModal = false)}
                class="text-xs text-[#8b9aa0] hover:text-white"
              >
                Close
              </button>
            </div>
            <p class="text-xs text-[#8b9aa0]">
              Enter <code class="text-[#c7d3d7]">OPERATOR_TOKEN</code> (default dev: <code class="text-[#2dd4bf]">hiagent-operator-dev-token</code>)
              to create jobs, verify Hedera payments, and run policy checks.
            </p>
            <input
              type="password"
              bind:value={operatorTokenInput}
              placeholder="Operator token..."
              class="w-full rounded-lg border border-[#1e282b] bg-[#0b0f10] px-3 py-2 text-xs text-white"
            />
            <div class="flex justify-end gap-2">
              <button
                type="button"
                onclick={() => (showOperatorModal = false)}
                class="rounded-lg border border-[#1e282b] px-3 py-1.5 text-xs text-[#8b9aa0]"
              >
                Cancel
              </button>
              <button
                type="button"
                onclick={saveOperatorAccess}
                class="rounded-lg bg-[#2dd4bf] px-3.5 py-1.5 text-xs font-semibold text-[#06221e]"
              >
                Unlock
              </button>
            </div>
          </div>
        </div>
      {/if}

      <main class="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6">
        {@render children()}
      </main>
    </div>
  </div>
{/if}

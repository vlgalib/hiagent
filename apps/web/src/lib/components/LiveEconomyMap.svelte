<script lang="ts">
  export interface MapNode {
    id: string;
    label: string;
    sublabel: string;
    x: number;
    y: number;
    stageKey: string;
    flowType: 'work' | 'money' | 'data';
  }

  let {
    activeStage = 'settle',
    onSelectNode
  }: {
    activeStage?: string;
    onSelectNode?: (node: MapNode) => void;
  } = $props();

  const nodes: MapNode[] = [
    { id: 'customer', label: 'Customer', sublabel: 'Quote & Pay', x: 20, y: 30, stageKey: 'trigger', flowType: 'work' },
    { id: 'research', label: 'Research Agent', sublabel: 'research.hiagent.eth', x: 240, y: 30, stageKey: 'research', flowType: 'work' },
    { id: 'data', label: 'Data Provider', sublabel: 'DeFiLlama + Aave V3', x: 470, y: 30, stageKey: 'data', flowType: 'data' },
    { id: 'report', label: 'Report / Evidence', sublabel: 'SHA-256 + Receipt', x: 470, y: 145, stageKey: 'analysis', flowType: 'data' },
    { id: 'treasury', label: 'Treasury Agent', sublabel: 'Hedera + Reserve', x: 240, y: 145, stageKey: 'payment', flowType: 'money' },
    { id: 'governance', label: 'Governance / Policy', sublabel: 'Allow / Deny Gate', x: 20, y: 145, stageKey: 'settle', flowType: 'money' }
  ];

  const edges = [
    { x1: 185, y1: 62, x2: 235, y2: 62, color: '#2dd4bf', label: 'Work' },
    { x1: 405, y1: 62, x2: 465, y2: 62, color: '#38bdf8', label: 'Data' },
    { x1: 552, y1: 95, x2: 552, y2: 140, color: '#38bdf8', label: 'Data' },
    { x1: 465, y1: 177, x2: 405, y2: 177, color: '#10b981', label: 'Money' },
    { x1: 235, y1: 177, x2: 185, y2: 177, color: '#10b981', label: 'Policy' },
    { x1: 102, y1: 140, x2: 102, y2: 95, color: '#2dd4bf', label: 'Proof' }
  ];
</script>

<div class="space-y-3">
  <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#8b9aa0]">
    <span>Click any node to inspect its execution evidence</span>
    <div class="flex items-center gap-4">
      <span class="inline-flex items-center gap-1.5">
        <span class="h-2 w-2 rounded-full bg-[#2dd4bf]"></span> Work flow
      </span>
      <span class="inline-flex items-center gap-1.5">
        <span class="h-2 w-2 rounded-full bg-[#10b981]"></span> Money flow
      </span>
      <span class="inline-flex items-center gap-1.5">
        <span class="h-2 w-2 rounded-full bg-[#38bdf8]"></span> Data flow
      </span>
    </div>
  </div>

  <div class="overflow-x-auto">
    <svg
      viewBox="0 0 655 225"
      class="w-full min-w-[540px] rounded-xl border border-[#1e282b] bg-[#0b0f10] p-2"
      role="img"
      aria-label="HiAgent Live Economy Map"
    >
      {#each edges as e}
        <line
          x1={e.x1}
          y1={e.y1}
          x2={e.x2}
          y2={e.y2}
          stroke={e.color}
          stroke-width="2"
          stroke-dasharray="4 3"
          opacity="0.7"
        />
      {/each}

      {#each nodes as n}
        {@const isActive = activeStage === n.stageKey}
        <g
          class="cursor-pointer"
          role="button"
          tabindex="0"
          onclick={() => onSelectNode?.(n)}
          onkeydown={(ev) => (ev.key === 'Enter' || ev.key === ' ') && onSelectNode?.(n)}
        >
          <rect
            x={n.x}
            y={n.y}
            width="165"
            height="64"
            rx="10"
            fill={isActive ? '#122926' : '#111618'}
            stroke={isActive ? '#2dd4bf' : '#1e282b'}
            stroke-width={isActive ? '2' : '1'}
          />
          <text x={n.x + 12} y={n.y + 26} fill="#ffffff" font-size="12" font-weight="600">
            {n.label}
          </text>
          <text x={n.x + 12} y={n.y + 44} fill="#8b9aa0" font-size="10">
            {n.sublabel}
          </text>
        </g>
      {/each}
    </svg>
  </div>
</div>

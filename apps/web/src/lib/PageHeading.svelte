<script lang="ts">
  let { label, title, summary }: { label: string; title: string; summary: string } = $props();
</script>

<svelte:head><title>{title} | HiAgent</title></svelte:head>
<div class="page-heading">
  <p class="eyebrow">{label}</p>
  <h1>{title}</h1>
  <p class="lead">{summary}</p>
</div>

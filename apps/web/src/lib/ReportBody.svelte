<script lang="ts">
  import { marked, type Token, type Tokens } from 'marked';

  let { markdown }: { markdown: string } = $props();
  const tokens = $derived(marked.lexer(markdown));
</script>

{#snippet inline(parts: Token[])}
  {#each parts as token}
    {#if token.type === 'strong'}
      <strong>{@render inline((token as Tokens.Strong).tokens)}</strong>
    {:else if token.type === 'em'}
      <em>{@render inline((token as Tokens.Em).tokens)}</em>
    {:else if token.type === 'codespan'}
      <code>{(token as Tokens.Codespan).text}</code>
    {:else if token.type === 'link'}
      {@render inline((token as Tokens.Link).tokens)}
    {:else if token.type === 'br'}
      <br />
    {:else}
      {token.type === 'text' ? (token as Tokens.Text).text : token.raw}
    {/if}
  {/each}
{/snippet}

{#snippet blocks(parts: Token[])}
  {#each parts as token}
    {#if token.type === 'heading'}
      <h4>{@render inline((token as Tokens.Heading).tokens)}</h4>
    {:else if token.type === 'paragraph'}
      <p>{@render inline((token as Tokens.Paragraph).tokens)}</p>
    {:else if token.type === 'list'}
      {@const list = token as Tokens.List}
      {@const element = list.ordered ? 'ol' : 'ul'}
      <svelte:element this={element} start={list.ordered && list.start !== '' ? list.start : undefined}>
        {#each list.items as item}<li>{@render blocks(item.tokens)}</li>{/each}
      </svelte:element>
    {:else if token.type === 'blockquote'}
      <blockquote>{@render blocks((token as Tokens.Blockquote).tokens)}</blockquote>
    {:else if token.type === 'code'}
      <pre><code>{(token as Tokens.Code).text}</code></pre>
    {:else if token.type !== 'space'}
      <p>{token.type === 'text' ? (token as Tokens.Text).text : token.raw}</p>
    {/if}
  {/each}
{/snippet}

<div class="report">{@render blocks(tokens)}</div>

<style>
  .report { display: grid; gap: .55rem; overflow-wrap: anywhere; line-height: 1.65; }
  h4 { margin: .35rem 0 0; color: var(--green); font-size: 1rem; font-weight: 680; }
  ol, ul { padding-inline-start: 1.3rem; }
  ol { list-style: decimal; }
  ul { list-style: disc; }
  li { margin-block: .2rem; }
  blockquote { border-inline-start: 2px solid var(--rule); padding-inline-start: .8rem; }
  pre { white-space: pre-wrap; }
</style>

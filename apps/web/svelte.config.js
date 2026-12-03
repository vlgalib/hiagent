import adapter from '@sveltejs/adapter-bun'

export default {
  kit: { adapter: adapter(), alias: { '$market': '../../shared' } }
}

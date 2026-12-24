// Finds the repository's Discussions categories and writes forum.json, which messhall.js reads.
// A forum on the page switches on by itself once a category with the same name exists;
// the chat switches on once a category called "Comms Deck" exists.
import { writeFileSync } from 'node:fs';

const CHAT = 'commsdeck';
export const key = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');

export function build(repository, fullName) {
  const nodes = repository.discussionCategories.nodes;
  const chat = nodes.find(c => key(c.name) === CHAT);
  const topics = {};
  for (const c of nodes) if (c !== chat) topics[key(c.name)] = `https://github.com/${fullName}/discussions/categories/${c.slug}`;
  return { repo: fullName, repoId: repository.id, chat: chat ? { name: chat.name, id: chat.id } : null, topics };
}

async function main() {
  const fullName = process.env.GITHUB_REPOSITORY || '';
  const [owner, name] = fullName.split('/');
  const r = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `bearer ${process.env.GITHUB_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query: 'query($o:String!,$n:String!){repository(owner:$o,name:$n){id discussionCategories(first:25){nodes{id name slug}}}}',
      variables: { o: owner, n: name },
    }),
  });
  const j = await r.json();
  if (j.errors) throw new Error(JSON.stringify(j.errors));
  const out = build(j.data.repository, fullName);
  writeFileSync('forum.json', JSON.stringify(out, null, 1) + '\n');
  console.log(`Chat: ${out.chat ? 'on' : 'waiting for a "Comms Deck" category'}. Forums open: ${Object.keys(out.topics).length}.`);
}
if (import.meta.url === `file://${process.argv[1]}`) main().catch(e => { console.error(e); process.exit(1); });

// Keeps UPDATES for Ishtar's announcements: locks every post in the "UPDATES" category, so only
// people with write access to the repository can add to it. Everyone can still read.
// UPDATES is the ONLY category this ever locks. A post moved out of UPDATES is unlocked again.
import { readFileSync } from 'node:fs';

const key = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');
export const isUpdates = name => key(name || '') === 'updates';

async function gql(query, variables) {
  const r = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `bearer ${process.env.GITHUB_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  });
  const j = await r.json();
  if (j.errors) throw new Error(JSON.stringify(j.errors));
  return j.data;
}

export async function run(event, fullName, call = gql) {
  const [o, n] = fullName.split('/');
  const cats = (await call('query($o:String!,$n:String!){repository(owner:$o,name:$n){discussionCategories(first:25){nodes{id name isAnswerable}}}}', { o, n }))
    .repository.discussionCategories.nodes;
  console.log('Categories:', cats.map(c => c.name + (c.isAnswerable ? ' (Q&A format)' : '')).join(' | '));
  const updates = cats.find(c => isUpdates(c.name));
  if (updates) {
    let after = null;
    do {
      const page = (await call(`query($o:String!,$n:String!,$c:ID!,$after:String){repository(owner:$o,name:$n){discussions(first:50,after:$after,categoryId:$c){
        pageInfo{hasNextPage endCursor} nodes{id number locked category{name}}}}}`, { o, n, c: updates.id, after })).repository.discussions;
      for (const d of page.nodes) {
        if (d.locked || !isUpdates(d.category.name)) continue;
        await call('mutation($id:ID!){lockLockable(input:{lockableId:$id}){lockedRecord{locked}}}', { id: d.id });
        console.log(`Locked UPDATES post #${d.number}.`);
      }
      after = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
    } while (after);
  }
  const moved = event.action === 'category_changed' && event.discussion;
  if (moved && moved.locked && !isUpdates(moved.category.name) && isUpdates(event.changes?.category?.from?.name)) {
    await call('mutation($id:ID!){unlockLockable(input:{lockableId:$id}){unlockedRecord{locked}}}', { id: moved.node_id });
    console.log(`Unlocked post #${moved.number}, moved out of UPDATES.`);
  }
}
if (import.meta.url === `file://${process.argv[1]}`)
  run(JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8')), process.env.GITHUB_REPOSITORY)
    .catch(e => { console.error(e); process.exit(1); });

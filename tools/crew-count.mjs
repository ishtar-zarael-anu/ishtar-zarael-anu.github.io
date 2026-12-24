// Counts each member's comments and replies across the repository's Discussions
// (where giscus stores The Mess Hall) and writes crew.json for the Crew Roster.
// Hidden (minimized) comments and bots are not counted.
import { writeFileSync } from 'node:fs';

const [owner, name] = (process.env.GITHUB_REPOSITORY || '').split('/');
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
const NODE = 'isMinimized author{login __typename}';
export function tally(discussions) {
  const counts = new Map();
  const add = n => {
    if (!n || n.isMinimized || !n.author || n.author.__typename !== 'User') return;
    counts.set(n.author.login, (counts.get(n.author.login) || 0) + 1);
  };
  for (const d of discussions) for (const c of d.comments) { add(c); for (const r of c.replies) add(r); }
  return [...counts].map(([login, posts]) => ({ login, posts }));
}
async function commentsOf(id) {
  const out = []; let after = null;
  do {
    const d = await gql(`query($id:ID!,$after:String){node(id:$id){...on Discussion{comments(first:50,after:$after){
      pageInfo{hasNextPage endCursor} nodes{${NODE} replies(first:100){nodes{${NODE}}}}}}}}`, { id, after });
    const c = d.node.comments;
    for (const n of c.nodes) out.push({ ...n, replies: n.replies.nodes });
    after = c.pageInfo.hasNextPage ? c.pageInfo.endCursor : null;
  } while (after);
  return out;
}
async function main() {
  const discussions = []; let after = null;
  do {
    const d = await gql(`query($o:String!,$n:String!,$after:String){repository(owner:$o,name:$n){discussions(first:50,after:$after){
      pageInfo{hasNextPage endCursor} nodes{id}}}}`, { o: owner, n: name, after });
    const page = d.repository.discussions;
    for (const n of page.nodes) discussions.push({ comments: await commentsOf(n.id) });
    after = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
  } while (after);
  const crew = tally(discussions);
  writeFileSync('crew.json', JSON.stringify({ updated: new Date().toISOString(), crew }, null, 1) + '\n');
  console.log(`Counted ${crew.length} crew members in ${discussions.length} discussions.`);
}
if (import.meta.url === `file://${process.argv[1]}`) main().catch(e => { console.error(e); process.exit(1); });

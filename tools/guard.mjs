// Hides a Mess Hall comment if it contains a word from guard/blocked-words.txt.
// Swearing is allowed; the list holds slurs only. Hidden comments stay readable behind a click
// and do not count toward ranks. Edit guard/blocked-words.txt to add or remove words.
import { readFileSync } from 'node:fs';

export function loadWords(text) {
  return text.split('\n').map(l => l.trim().toLowerCase()).filter(l => l && !l.startsWith('#'));
}
export function normalise(s) {
  return s.toLowerCase()
    .replace(/[0@4]/g, m => ({ '0': 'o', '@': 'a', '4': 'a' }[m]))
    .replace(/[1!|]/g, 'i').replace(/3/g, 'e').replace(/[5$]/g, 's').replace(/7/g, 't')
    .replace(/[*_.\-]+(?=\w)/g, '')        // n*i.g -> nig
    .replace(/(\w)\1{2,}/g, '$1$1');      // collapse long letter runs
}
export function findSlur(body, words) {
  const text = ' ' + normalise(body).replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ') + ' ';
  return words.find(w => text.includes(' ' + w + ' ') || text.includes(' ' + w + 's '));
}

async function main() {
  const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
  const c = event.comment;
  if (!c || !c.node_id) return;
  const words = loadWords(readFileSync(new URL('../guard/blocked-words.txt', import.meta.url), 'utf8'));
  const hit = findSlur(c.body || '', words);
  if (!hit) { console.log('Comment is fine.'); return; }
  const r = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `bearer ${process.env.GITHUB_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query: 'mutation($id:ID!){minimizeComment(input:{subjectId:$id,classifier:ABUSE}){minimizedComment{isMinimized}}}',
      variables: { id: c.node_id },
    }),
  });
  const j = await r.json();
  if (j.errors) { console.error(JSON.stringify(j.errors)); process.exit(1); }
  console.log('Hidden a comment by', c.user && c.user.login);
}
if (import.meta.url === `file://${process.argv[1]}`) main();

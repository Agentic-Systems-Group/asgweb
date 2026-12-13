import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const pages = readdirSync('dist', {recursive:true}).filter(path => path.endsWith('.html'));
for (const page of pages) {
  const html = readFileSync(join('dist',page),'utf8');
  assert.equal(html.match(/<main\b/g)?.length, 1, page);
  assert.equal(html.match(/<h1\b/g)?.length, 1, page);
  assert(!/\b(EdMneme|Zeta RPG)\b/i.test(html),page);
  for (const [,path] of html.matchAll(/(?:src|href)="(\/[^"#?]*)/g)) {
    const target=join('dist',path);
    assert(existsSync(target)||existsSync(target+'.html'),page+' has a missing link to '+path);
  }
  if (html.includes('data-play')) {
    assert(html.includes('id="cinema"') && html.includes('src="/advent.js"'),page);
  }
}
console.log('Verified page structure and local links on '+pages.length+' pages.');

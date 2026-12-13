import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
const html = readFileSync(new URL('../index.html',import.meta.url),'utf8');
test('Four houses link to the matching public Airbnb listings',()=>{
  const section = html.split('<section class="houses"')[1].split('</section>')[0];
  const ids=['1824217507955797836','1824222408068926525','1824222877567065968','1824223360511209608'];
  for (const [i,id] of ids.entries()) {
    const card=section.split('data-listing="'+id+'"')[1].split('</article>')[0];
    const url='https://airbnb.com/h/casabosquemontoya'+(i+1)+'?currency=USD';
    assert.deepEqual([...card.matchAll(/href="([^"]+)"/g)].map(m=>m[1]),[url,url]);
    assert.match(card,/<a class="house-photo"[^>]+><img/);
  }
  assert.doesNotMatch(section.replaceAll("?currency=USD",""),/USD|comisión|commission|precio|price|hosting\/listings/i);
  for (const [,file] of section.matchAll(/src="\/(assets\/[^"]+)"/g)) assert.ok(existsSync(file),file);
  for (const n of [1,2,3,4]) assert.equal(html.split("'houses.note"+n+"':").length,3);
});

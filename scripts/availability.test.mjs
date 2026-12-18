import { test } from 'node:test';
import assert from 'node:assert/strict';
import {packagesFor} from '../availability.js';
const houses = [1,2,3,4].map(id=>({id,capacity:4,pets:id!==1}));
const group = {adults:2,children:6,infants:1,pets:0};
test('eight guests get the six distinct pairs',()=>{
  const options=packagesFor(houses,group);
  assert.equal(options.length,6);
  for(const option of options) {
    assert.equal(option.length,2);
    for(const key of Object.keys(group)) assert.equal(option.reduce((n,h)=>n+h[key],0),group[key]);
    assert.ok(option.every(h=>h.adults>=1 && h.adults+h.children===4));
  }
});
test('pets require separate eligible houses',()=>{
  assert.equal(packagesFor(houses,{...group,pets:2}).length,3);
  assert.deepEqual(packagesFor(houses,{...group,pets:3}),[]);
});
test('no inventory and insufficient adults',()=>{
  assert.deepEqual(packagesFor([],group),[]);
  assert.deepEqual(packagesFor(houses,{...group,adults:1}),[]);
});
test('only the smallest groups are returned',()=>{
  assert.equal(packagesFor(houses,{...group,children:2})[0].length,1);
  assert.equal(packagesFor(houses,{...group,adults:10})[0].length,4);
});
test('six gallery rows include a three-photo row for the grill, kitchen and bedroom',async()=>{
  const {readFileSync}=await import('node:fs');
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  assert.equal([...html.matchAll(/<figure class="tile t(\d)\b/g)].map(m=>m[1]).join(''),'1221' + '222' + '211221');
});

import {searchUrl,readParty} from '../availability.js';
test('shared filters round trip and clearing preserves unrelated params',()=>{
  const values={checkIn:'2026-12-31',checkOut:'2027-01-04',...group};
  const original='https://casabosquemontoya.com/?utm_source=test';
  const url=new URL(searchUrl(original,values));
  assert.equal(url.hash,'#disponibilidad');
  assert.deepEqual(readParty(url.searchParams),group);
  for(const key of Object.keys(values)) assert.equal(url.searchParams.get(key),String(values[key]));
  assert.equal(searchUrl(url.href,null),original);
});
test('invalid parties cannot trigger searches from a link',()=>{
  for(const q of ['adults=0','children=16','adults=15&children=2','pets=5','infants=-1','adults=NaN'])
    assert.equal(readParty(new URLSearchParams(q)),null);
});

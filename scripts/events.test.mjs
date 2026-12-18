import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const code = readFileSync(new URL('../visitor-events.js',import.meta.url),'utf8');
function setup(){
  const events=[], listeners={};
  const window={va:(type,event)=>events.push([type,event.name,{...event.data}])};
  runInNewContext(code,{window, location:{origin:"https://casabosquemontoya.com"}, document:{documentElement:{lang:"es"},addEventListener:(type,fn)=>listeners[type]=fn}});
  function click(url,selector='',defaultPrevented=false){
    const link=new URL(url);
    link.closest=s=>s===selector;
    listeners.click({target:{closest:()=>link},type:'click',defaultPrevented});
  }
  return {click,events,window};
}

test('outbound analytics uses fixed labels, excluding query strings and contact details',()=>{
  const {click,events}=setup();
  click('https://wa.me/123?text=secret');
  click('https://www.instagram.com/mot.constructora/');
  click('https://www.instagram.com/casabosquemontoya/');
  click('mailto:test@example.com');
  click('https://example.com/');
  click('https://wa.me/123','',true);
  assert.deepEqual(events,['WhatsApp','Mot Constructora','Instagram','Email'].map(destino=>['event','Enlace',{destino}]));
});

test('Airbnb attribution includes cloned packages and degrades gracefully without analytics',()=>{
  const {click,events,window}=setup();
  const url='https://airbnb.com/h/casabosquemontoya3?check_in=2027-01-01';
  for(const selector of ['', '#matches', '.package']) click(url,selector);
  delete window.va;
  click(url);
  assert.deepEqual(events,['catalogo','resultado','paquete'].map(origen=>['event','Airbnb',{casa:3,origen}]));
});

test('only the first Airbnb result click converts each search',()=>{
  const {window,click,events}=setup();
  const url='https://airbnb.com/h/casabosquemontoya1';
  window.trackMontoya('Resultado',{estado:'casas',origen:'manual'});
  click(url);
  click(url,'#matches');
  click(url,'#matches');
  window.trackMontoya('Resultado',{estado:'paquetes',origen:'compartida'});
  click(url,'.package');
  click(url,'.package');
  assert.deepEqual(events.filter(e=>e[1]==='Busqueda a Airbnb'),[
    ['event','Busqueda a Airbnb',{origen:'manual',tipo:'resultado'}],
    ['event','Busqueda a Airbnb',{origen:'compartida',tipo:'paquete'}]
  ]);
});

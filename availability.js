// Choose the smallest possible sets, with one adult per reservation.
function packagesFor(houses, party) {
  const {adults, children, infants, pets} = party;
  const results = [];
  for (let size = 1; size <= Math.min(adults, houses.length); size++) {
    for (let mask = 1; mask < 2 ** houses.length; mask++) {
      const group = houses.filter((_, i) => mask & (1 << i));
      if (group.length !== size || group.filter(h => h.pets).length < pets ||
          group.reduce((sum,h) => sum + h.capacity,0) < adults + children) continue;
      const bookings = group.map(h => ({...h, adults:1, children:0, infants:0, pets:0}));
      let remaining = pets;
      group.forEach((h,i) => {
        if (remaining && h.pets) { bookings[i].pets = 1; remaining--; }
      });
      for (const [key,count] of [['adults',adults-size],['children',children],['infants',infants]]) {
        let left = count;
        while (left) {
          for (const b of bookings) {
            if (left && (key === 'infants' || b.adults + b.children < b.capacity)) {
              b[key]++;
              left--;
            }
          }
        }
      }
      results.push(bookings);
    }
    if (results.length) break;
  }
  return results;
}

function stayTotalCents(bookings) {
  let total = 0;
  for (const {totalUsdCents,petStayUsdCents,pets} of bookings) {
    if (!Number.isSafeInteger(totalUsdCents) || totalUsdCents <= 0) return null;
    if (pets && (!Number.isSafeInteger(petStayUsdCents) || petStayUsdCents < 0)) return null;
    total += totalUsdCents + (pets ? petStayUsdCents : 0);
  }
  return total;
}

const defaults = {adults:1,children:0,infants:0,pets:0};
const filters = ['checkIn','checkOut',...Object.keys(defaults)];

function searchUrl(href,values) {
  const url = new URL(href);
  for (const key of filters) {
    if (values && values[key] !== '') url.searchParams.set(key,values[key]);
    else url.searchParams.delete(key);
  }
  if (values) url.hash = 'disponibilidad';
  else if (url.hash === '#disponibilidad') url.hash = '';
  return url.href;
}

function readParty(params) {
  const party = {...defaults};
  for (const key of Object.keys(defaults)) {
    if (!params.has(key)) continue;
    const value = params.get(key);
    if (!/^\d{1,2}$/.test(value)) return null;
    party[key] = Number(value);
  }
  return party.adults && party.adults+party.children<=16 && party.infants<=16 && party.pets<=4 ? party : null;
}

if (typeof module !== 'undefined') module.exports = { stayTotalCents, packagesFor, searchUrl, readParty };
if (typeof document !== 'undefined') {
  const form = document.querySelector('#disponibilidad');
  const grid = document.querySelector('.bosque-homes');
  const cards = [...grid.querySelectorAll('article')];
  const results = document.querySelector('#matches');
  const submit = form.querySelector('[type=submit]');
  const mobile = window.matchMedia('(max-width:660px)');
  function positionSearch() {
    if (mobile.matches) form.querySelector('.party').after(submit);
    else form.querySelector('.stay-dates').append(submit);
  }
  positionSearch();
  mobile.addEventListener('change',positionSearch);
  const message = document.querySelector('#search-message');
  const start = form.elements.checkIn, end = form.elements.checkOut;
  const today = new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Montevideo'}).format(new Date());
  const plus = (date,n) => new Date(Date.parse(date)+86400000*n).toISOString().slice(0,10);
  start.min = today > '2026-12-26' ? today : '2026-12-26';
  end.max = plus(today,366);
  start.max = plus(end.max,-3);
  const t = (es,en,pt) => {
    const lang = document.documentElement.lang;
    return lang === 'pt-BR' ? pt : lang === 'en' ? en : es;
  };
  const party = {...defaults};
  function updateUrl(clear=false) {
    const values = clear ? null : {checkIn:start.value,checkOut:end.value,...party};
    const href = searchUrl(location.href,values);
    if (location.href !== href) history.replaceState(history.state,'',href);
    form.querySelector('[type=reset]').hidden = clear;
  }
  let pending;
  let source = 'manual';
  function runSearch(origin) {
    source = origin;
    try { form.requestSubmit(); } finally { source = 'manual'; }
  }
  const layouts = document.querySelector('#distribuciones');
  function showLayouts(visibleCards) {
    layouts.hidden = visibleCards.size === 0;
    for (const layout of layouts.querySelectorAll('.home-layout')) {
      const matching = [...visibleCards].filter(card => card.dataset.layout === layout.dataset.layout);
      layout.hidden = matching.length === 0;
      const [pair, single] = layout.querySelectorAll('.layout-homes span');
      pair.hidden = matching.length === 1;
      single.hidden = !pair.hidden;
      single.textContent = pair.hidden ? matching[0].querySelector('h3').textContent : '';
    }
  }
  function resetResults() {
    pending?.abort(); pending = null;
    results.removeAttribute('aria-busy');
    form.querySelector('[type=submit]').disabled = false;
    grid.style.display = '';
    results.replaceChildren();
    showLayouts(new Set(cards));
    message.textContent = '';
    form.querySelector('[type=reset]').hidden = true;
    end.min = plus(start.value || start.min,3);
  }
  const infoButtons = [];
  function closeInfo(except) {
    for (const button of infoButtons) {
      if (button !== except) button.nextElementSibling.hidden = true;
    }
  }
  document.addEventListener('pointerdown', e=>{
    if (!e.target.closest('.guest-info, .guest-tip')) closeInfo();
  });
  document.addEventListener('keydown', e=>{
    if (e.key === 'Escape') closeInfo();
  });
  function guestInfo(row,key,name,text) {
    let button = row.querySelector('.guest-info');
    if (!button) {
      button = document.createElement('button');
      button.type='button';
      button.className='guest-info';
      button.innerHTML='<svg aria-hidden="true" width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="10" cy="10" r="8.2"/><path stroke-linecap="round" d="M10 9v5M10 6v.25"/></svg>';
      const tip = document.createElement('span');
      tip.className='guest-tip';
      tip.id='tip-'+key;
      tip.hidden=true;
      tip.setAttribute('role','tooltip');
      button.setAttribute('aria-describedby',tip.id);
      row.querySelector('strong').after(button,tip);
      infoButtons.push(button);
      const show = () => { closeInfo(button); tip.hidden=false; };
      let openOnPress=false;
      button.onpointerdown=()=>{ openOnPress=!tip.hidden; };
      button.onfocus=()=>{ if (button.matches(':focus-visible')) show(); };
      button.onblur=()=>{ tip.hidden=true; };
      button.onpointerenter=e=>{ if (e.pointerType==='mouse') show(); };
      button.parentElement.onpointerleave=e=>{
        if (e.pointerType==='mouse' && !button.matches(':focus-visible')) tip.hidden=true;
      };
      button.onclick=e=>{
        if (e.pointerType==='touch' && openOnPress) tip.hidden=true;
        else show();
      };
    }
    button.setAttribute('aria-label',t('Información sobre ','Information about ', 'Informações sobre ')+name.toLowerCase());
    button.nextElementSibling.textContent=text;
  }
  function labels() {
    const copy = [
      [t('Adultos','Adults', 'Adultos'),t('13 años o más','Ages 13+', 'A partir de 13 anos')],
      [t('Niños','Children', 'Crianças'),t('De 2 a 12 años','Ages 2–12', 'De 2 a 12 anos'),
        t('Los niños pagan lo mismo que los adultos. Saber cuántos son nos ayuda a distribuir mejor las camas.','Children pay the same rate as adults. Knowing how many are coming helps us plan sleeping arrangements.', 'Crianças pagam o mesmo valor que adultos. Saber quantas vêm nos ajuda a organizar as camas.')],
      [t('Bebés','Infants', 'Bebês'),t('Menores de 2 años','Under 2', 'Menores de 2 anos'),
        t('Los bebés se alojan sin costo adicional.','Infants stay at no extra charge.', 'Bebês se hospedam sem custo adicional.')],
      [t('Mascotas','Pets', 'Pets'),t('Una por casa','One per house', 'Um por casa'),
        t('USD 10 por día por mascota. Máximo una mascota por casa.','USD 10 per pet per day. Maximum one pet per house.', 'USD 10 por dia por pet. Máximo de um pet por casa.')]
    ];
    form.querySelectorAll('.counter').forEach((row,i) => {
      const key = Object.keys(party)[i];
      const [name,hint,info] = copy[i];
      if (info) guestInfo(row,key,name,info);
      row.querySelector('strong').textContent = name;
      row.querySelector('small').textContent = hint;
      row.querySelector('output').textContent = party[key];
      row.querySelectorAll(':scope > button').forEach((button,j) => {
        const max = [16-party.children,16-party.adults,16,4][i];
        button.disabled = j ? party[key]>=max : party[key]<=Number(i===0);
        button.setAttribute('aria-label',(j?t('Sumar','Add', 'Adicionar'):t('Restar','Remove', 'Remover'))+' '+name);
        button.onclick = () => {party[key]+=j?1:-1; resetResults(); labels(); updateUrl();};
      });
    });
    form.querySelector('[type=submit]').textContent=t('Buscar','Search', 'Buscar');
    form.querySelector('[type=reset]').textContent=t('Limpiar búsqueda','Clear search', 'Limpar busca');
    form.querySelector('h3').textContent=t('Buscar disponibilidad','Check availability', 'Consultar disponibilidade');
    form.querySelector('p').textContent=t('Mínimo 3 noches · Hasta 4 huéspedes por casa.','Minimum 3 nights · Up to 4 guests per house.', 'Mínimo de 3 noites · Até 4 hóspedes por casa.');
  }
  labels();
  form.hidden=false;
  resetResults();
  new MutationObserver(()=>{
    labels();
    if (pending || grid.style.display==='none') {
      if (form.checkValidity()) runSearch('idioma');
    }
  }).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  form.oninput = () => {
    resetResults();
    if (end.value && end.value < end.min) end.value = '';
    updateUrl();
  };
  form.onreset = e => {
    e.preventDefault();
    start.value=end.value='';
    Object.assign(party,defaults);
    updateUrl(true);
    labels(); resetResults();
  };
  form.onsubmit = async e => {
    e.preventDefault();
    resetResults();
    updateUrl();
    const origin = source;
    const track = origin === 'idioma' ? undefined : window.trackMontoya;
    const nights = (Date.parse(end.value)-Date.parse(start.value))/86400000;
    const guests = party.adults + party.children;
    track?.(origin === 'manual' ? 'Busqueda' : 'Busqueda compartida', {
      fechas: start.value + ' / ' + end.value, grupo: guests
    });
    if (origin === 'manual') {
      const needed = Math.max(party.pets, Math.ceil(guests / 4));
      track?.('Casas requeridas', {casas:needed, varias:needed > 1 ? 'si' : 'no'});
      track?.('Estadia', {mes:start.value.slice(0,7), noches:nights});
      track?.('Grupo', {huespedes:guests, composicion:
        [party.children && 'niños',party.infants && 'bebés',party.pets && 'mascotas'].filter(Boolean).join(' + ') || 'adultos'});
    }
    const controller = pending = new AbortController();
    const timeout = setTimeout(()=>controller.abort(),20000);
    const dates = new URLSearchParams({checkIn:start.value,checkOut:end.value});
    message.textContent=t('Consultando calendarios…','Checking calendars…', 'Consultando calendários…');
    form.querySelector('[type=submit]').disabled=true;
    results.setAttribute('aria-busy','true');
    grid.style.display='none';
    layouts.hidden = true;
    try {
      const response = await fetch('/api/disponibilidad?'+dates,{signal:controller.signal});
      if (!response.ok) throw Error();
      const data = await response.json();
      if (pending!==controller) return;
      if (controller.signal.aborted) throw Error();
      const houses = cards.flatMap(card => {
        const listing = card.dataset.listing;
        const found = data.available.find(h=>h.listing===listing);
        return found ? [{...found,card}] : [];
      });
      const options = packagesFor(houses,party);
      const multi = options[0]?.length > 1;
      message.textContent = options.length ? (multi ?
        t('Paquetes disponibles · Reservá cada casa por separado en Airbnb.','Available packages · Book each house separately on Airbnb.', 'Pacotes disponíveis · Reserve cada casa separadamente no Airbnb.') :
        t('Casas disponibles · Confirmá la reserva en Airbnb.','Available houses · Confirm your booking on Airbnb.', 'Casas disponíveis · Confirme a reserva no Airbnb.')) :
        data.partial ? '' : t('No hay opciones para esta búsqueda. Probá otras fechas o ajustá el grupo.','No matches. Try other dates or adjust your group.', 'Não há opções para essa busca. Tente outras datas ou ajuste o número de hóspedes.');
      if (data.partial) message.textContent += t(' No pudimos verificar todos los calendarios.',' Some calendars could not be verified.', ' Não foi possível verificar todos os calendários.');
      const invalidGroup = party.adults < Math.max(party.pets,Math.ceil(guests/4));
      if (invalidGroup)
        message.textContent=t('Se necesita al menos un adulto por casa.','At least one adult is needed per house.', 'É preciso ter pelo menos um adulto por casa.');
      const hasPrices = houses.some(h => Object.hasOwn(h, "totalUsdCents"));
      if (hasPrices && options.length) message.textContent += t(
        ' Totales estimados en USD. Airbnb confirma el precio final.',
        ' Estimated totals in USD. Airbnb confirms the final price.', ' Totais estimados em USD. O Airbnb confirma o preço final.');
      function stayPrice(bookings, packagePrice = false) {
        const line = document.createElement('div');
        line.className = 'stay-price';
        const cents = stayTotalCents(bookings);
        if (cents === null) {
          line.textContent = t('Precio a consultar','Price on request', 'Preço sob consulta');
          return line;
        }
        const amount = document.createElement('strong');
        amount.textContent = 'USD ' + (cents/100).toLocaleString(t('es-UY','en-US', 'pt-BR'), {
          minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2
        });
        if (packagePrice) line.append(t('Total del paquete · ','Package total · ', 'Total do pacote · '));
        line.append(amount, t(' por '+nights+' noches',' for '+nights+' nights',' por '+nights+' noites'));
        return line;
      }
      const singles = document.createElement('div');
      singles.className='bosque-homes';
      options.forEach((option,i)=>{
        const row = multi ? document.createElement('div') : singles;
        if (multi) {
          const title=document.createElement('h4');
          title.textContent=t('Paquete ','Package ', 'Pacote ')+(i+1)+' · '+option.map(h=>h.card.querySelector('h3').textContent).join(' + ');
          const heading=document.createElement('div');
          heading.className='package-heading';
          heading.append(title);
          if (hasPrices) heading.append(stayPrice(option,true));
          row.className='bosque-homes package';
          row.style.setProperty('--count',option.length);
          results.append(heading,row);
        }
        for (const booking of option) {
          const card=booking.card.cloneNode(true);
          card.querySelectorAll(".slide, .progress").forEach(el=>el.remove());
          const link=card.querySelector('a');
          const url=new URL(link.href);
          url.searchParams.set('check_in',start.value);
          url.searchParams.set('check_out',end.value);
          for (const key of Object.keys(party)) url.searchParams.set(key,booking[key]);
          url.searchParams.set('lang', document.documentElement.lang);
          card.querySelectorAll('a').forEach(anchor => { anchor.href='/airbnb#'+url.pathname+url.search; });
          if (hasPrices) card.querySelector('h3').after(stayPrice([booking]));
          row.append(card);
        }
      });
      if (!multi && options.length) results.append(singles);
      showLayouts(new Set(options.flat().map(booking => booking.card)));
      const estado = invalidGroup ? 'faltan adultos' : data.partial ? 'parcial' :
        multi ? 'paquetes' : options.length ? 'casas' : 'sin disponibilidad';
      track?.('Resultado', {estado, origen:origin});
      if (estado === 'sin disponibilidad') track?.('Sin disponibilidad', {mes:start.value.slice(0,7), grupo:guests});
    } catch {
      if (pending===controller) track?.('Resultado', {estado:'error', origen:origin});
      if (pending===controller) message.textContent=t('No pudimos verificar la disponibilidad. Volvé a intentar o consultá Airbnb.','Unable to check availability. Try again or check Airbnb.', 'Não foi possível verificar a disponibilidade. Tente novamente ou consulte o Airbnb.');
    } finally {
      clearTimeout(timeout);
      if (pending===controller) {
        pending=null;
        results.removeAttribute('aria-busy');
        form.querySelector('[type=submit]').disabled=false;
        form.querySelector('[type=reset]').hidden=false;
      }
    }
  };

  const params = new URLSearchParams(location.search);
  if (params.has('checkIn') || params.has('checkOut') ||
      (location.hash === '#disponibilidad' && filters.some(key=>params.has(key)))) {
    const group = readParty(params);
    if (group) Object.assign(party,group);
    for (const field of [start,end]) {
      const date = params.get(field.name);
      if (/^\d{4}-\d{2}-\d{2}$/.test(date)) field.value = date;
    }
    labels();
    resetResults();
    form.querySelector('[type=reset]').hidden=false;
    if (group && form.checkValidity()) runSearch('compartida');
    else message.textContent=t('Revisá las fechas y los huéspedes del enlace.','Check the dates and guests in the link.', 'Confira as datas e o número de hóspedes do link.');
    requestAnimationFrame(()=>form.scrollIntoView({block:'start',behavior:'instant'}));
  }
  window.mountStayCalendar?.(form,start,end,t,plus);
}


// Bind on first interaction so cloned package cards work without preloading interiors.
if (typeof document !== 'undefined') {
  const initialized = new WeakSet();
  document.addEventListener('pointerover', event => {
    const link = event.target.closest('.house-photo');
    if (!link || initialized.has(link)) return;
    initialized.add(link);
    const house = new URL(link.href).pathname.slice(-1);
    const progress = document.createElement('span');
    progress.className='progress';
    progress.setAttribute('aria-hidden','true');
    const dots = Array.from({length:7},()=>progress.appendChild(document.createElement('i')));
    const slides = [];
    let current=0, timer, touch, dragged=false;
    function show(index) {
      current=(index+7)%7;
      if (current && !slides[current]) {
        const image=new Image();
        image.className='slide';
        image.alt='';
        image.src='/assets/interiors/'+house+'-'+current+'.webp';
        slides[current]=image;
        link.append(image);
      }
      link.append(progress);
      dots.forEach((dot,i)=>dot.classList.toggle('active',i===current));
      slides.forEach((image,i)=>image.classList.toggle('active',i===current));
    }
    function stop() {
      clearInterval(timer);
      current=0;
      slides.forEach(image=>image.classList.remove('active'));
      progress.remove();
    }
    link.addEventListener('pointerenter', e=>{
      if (e.pointerType!=='mouse' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      stop();
      show(1);
      timer=setInterval(()=> {
        if (!link.isConnected || !link.getClientRects().length) stop();
        else show(current+1);
      },2200);
    });
    link.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse') stop();});
    link.addEventListener('pointerdown',e=>{
      dragged=false;
      touch=e.pointerType==='touch'?e.clientX:null;
    });
    link.addEventListener('pointerup',e=>{
      if(touch!==null && Math.abs(e.clientX-touch)>35) {
        dragged=true;
        show(current+(e.clientX<touch?1:-1));
      }
      touch=null;
    });
    link.addEventListener('click',e=>{if(dragged && e.detail) e.preventDefault();});
  });
}

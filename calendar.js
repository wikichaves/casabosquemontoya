// Keep the native date controls as the form's ISO values and fallback.
function mountStayCalendar(form, start, end, t, plus) {
  if (!window.HTMLDialogElement?.prototype.showModal) return;
  const popup = document.createElement('dialog');
  popup.className = 'stay-calendar';
  popup.setAttribute('aria-labelledby','stay-title');
  popup.innerHTML = `
    <div class="stay-top"><h2 id="stay-title" aria-live="polite"></h2>
      <button class="dismiss">×</button></div>
    <div class="stay-nav"><button class="prev">←</button><button class="next">→</button></div>
    <div class="months"></div>
    <div class="stay-foot"><button class="clear"></button><span role="status"></span><button class="apply"></button></div>`;
  document.body.append(popup);
  const el = selector => popup.querySelector(selector);
  const compact = matchMedia('(max-width:740px)');
  const date = iso => new Date(iso+'T00:00:00Z');
  const fmt = options => new Intl.DateTimeFormat(document.documentElement.lang,{...options,timeZone:'UTC'});
  const monthOf = iso => iso.slice(0,7)+'-01';
  function shift(iso,delta) {
    const d = date(monthOf(iso));
    d.setUTCMonth(d.getUTCMonth()+delta);
    return d.toISOString().slice(0,10);
  }
  const fields = [start,end].map((input,i)=>{
    const button = document.createElement('button');
    button.type='button';
    button.className='date-trigger';
    button.setAttribute('aria-haspopup','dialog');
    button.innerHTML='<span></span><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18M7 14h2m3 0h2m-7 3h2"/></svg>';
    input.hidden=true;
    input.before(button);
    button.onclick=()=>open(i);
    input.addEventListener('invalid',e=>{
      e.preventDefault();
      if (!popup.open && document.activeElement===form.querySelector('[type=submit]')) open(i);
    });
    return button;
  });
  form.querySelector('[type=submit]').addEventListener('click',event=>{
    if(start.validity.valid && end.validity.valid)return;
    event.preventDefault();
    open(start.validity.valid?1:0);
  });
  function refresh(){
    [start,end].forEach((input,i)=>{
      const value=input.value ? fmt({day:'numeric',month:'short',year:'numeric'}).format(date(input.value)).replaceAll(' de ',' ') : t('Elegir fecha','Select date','Escolher data');
      fields[i].firstChild.textContent=value;
      fields[i].setAttribute('aria-label',(i?'Check-out':'Check-in')+', '+value);
    });
  }
  let a,b,month,leaving;
  function open(i){
    a=start.validity.valid?start.value:'';
    b=a && end.validity.valid?end.value:'';
    leaving=!!(i && a);
    const focus=leaving ? b || plus(a,3) : a || start.min;
    month=monthOf(focus);
    render();
    popup.showModal();
    focusDay(focus);
  }
  function focusDay(day){
    const target=el('[data-day="'+day+'"]:not(:disabled)') || el('[data-day]:not(:disabled)');
    if(target){
      const previous=el('[data-day][tabindex="0"]');
      if(previous) previous.tabIndex=-1;
      target.tabIndex=0;
      target.focus();
    }
  }
  function render(){
    const count=compact.matches?1:2;
    const first=monthOf(start.min), last=shift(end.max,1-count);
    month=month<first?first:month>last?last:month;
    el('.prev').disabled=month===first;
    el('.next').disabled=month===last;
    el('.prev').ariaLabel=t('Mes anterior','Previous month','Mês anterior');
    el('.next').ariaLabel=t('Mes siguiente','Next month','Próximo mês');
    el('.dismiss').ariaLabel=t('Cerrar','Close','Fechar');
    el('h2').textContent=leaving?t('Elegí la salida','Choose check-out','Escolha a saída'):t('Elegí la llegada','Choose check-in','Escolha a chegada');
    el('.clear').textContent=t('Limpiar','Clear','Limpar');
    el('.apply').textContent=t('Aplicar','Apply','Aplicar');
    el('.apply').disabled=!a||!b;
    const short=fmt({day:'numeric',month:'short'});
    el('[role=status]').textContent=a&&b ? short.format(date(a))+' – '+short.format(date(b))+' · '+((date(b)-date(a))/86400000)+t(' noches',' nights',' noites') : (a?short.format(date(a))+' · ':'')+t('Mínimo 3 noches','3 nights minimum','Mínimo 3 noites');
    const months=el('.months');
    months.replaceChildren();
    const full=fmt({dateStyle:'full'}), title=fmt({month:'long',year:'numeric'}), weekday=fmt({weekday:'short'});
    for(let j=0;j<count;j++){
      const m=shift(month,j), next=shift(m,1);
      const grid=document.createElement('div');
      grid.className='month';
      grid.innerHTML='<h3>'+title.format(date(m))+'</h3>';
      for(let k=0;k<7;k++){
        const name=document.createElement('small');
        name.textContent=weekday.format(date(plus('2024-01-01',k))).slice(0,2);
        grid.append(name);
      }
      for(let day=m;day<next;day=plus(day,1)){
        const d=date(day), btn=document.createElement('button');
        btn.dataset.day=day;
        btn.tabIndex=-1;
        btn.textContent=d.getUTCDate();
        btn.setAttribute('aria-label',full.format(d));
        btn.setAttribute('aria-pressed',String(day===a||day===b));
        if(day===m) btn.style.gridColumnStart=(d.getUTCDay()+6)%7+1;
        if(day>a && day<b) btn.className='between';
        btn.disabled=day<start.min || day>(leaving?end.max:start.max) || (leaving && day>a && day<plus(a,3));
        btn.onclick=()=>{
          if(leaving && day>a){ b=day; leaving=false; }
          else { a=day; b=''; leaving=true; }
          render();
          if(b) el('.apply').focus();
          else focusDay(day);
        };
        grid.append(btn);
      }
      months.append(grid);
    }
    const firstDay=el('[data-day]:not(:disabled)');
    if(firstDay) firstDay.tabIndex=0;
  }
  el('.prev').onclick=()=>{month=shift(month,-1);render()};
  el('.next').onclick=()=>{month=shift(month,1);render()};
  el('.dismiss').onclick=()=>popup.close();
  popup.onclick=e=>{
    const r=popup.getBoundingClientRect();
    if(e.target===popup && (e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)) popup.close();
  };
  popup.onkeydown=e=>{
    const step={ArrowRight:1,ArrowLeft:-1,ArrowDown:7,ArrowUp:-7}[e.key];
    if(!step||!e.target.dataset.day)return;
    e.preventDefault();
    let day=plus(e.target.dataset.day,step);
    if(leaving&&day>a&&day<plus(a,3))day=step>0?plus(a,3):a;
    if(day<start.min||day>(leaving?end.max:start.max))return;
    if(!el('[data-day="'+day+'"]')){month=monthOf(day);render()}
    focusDay(day);
  };
  function commit(from,to){
    start.value=from;
    end.value=to;
    popup.close();
    start.dispatchEvent(new Event('input',{bubbles:true}));
    refresh();
  }
  el('.apply').onclick=()=>commit(a,b);
  el('.clear').onclick=()=>commit('','');
  compact.addEventListener('change',()=>{if(popup.open)render()});
  form.addEventListener('reset',()=>queueMicrotask(refresh));
  new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  refresh();
}

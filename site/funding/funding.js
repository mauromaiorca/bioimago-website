(() => {
  'use strict';
  const review = document.getElementById('fund-review-date')?.dateTime;
  const controls = document.querySelector('.fund-filters');
  const summary = document.querySelector('.fund-filter-summary');
  if (!controls || !summary) return;
  const rows = [...document.querySelectorAll('.fund-row')];
  const search = document.getElementById('fund-search');
  const status = document.getElementById('fund-status');
  const region = document.getElementById('fund-region');
  const pathway = document.getElementById('fund-pathway');
  const count = document.getElementById('fund-count');
  const empty = document.getElementById('fund-empty');
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit'
  }).formatToParts(new Date()).filter(x=>x.type!=='literal').map(x=>[x.type,x.value]));
  const today = [parts.year,parts.month,parts.day].join('-');
  const days = x => Math.round((Date.parse(x+'T00:00:00Z')-Date.parse(today+'T00:00:00Z'))/86400000);
  const format = x => new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(x+'T00:00:00Z'));
  const term = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  for (const row of rows) {
    const dates = row.dataset.dates.split(',').filter(Boolean).sort();
    const next = dates.find(d=>d>=today);
    const original = row.dataset.status;
    const passed = dates.length > 0 && !next;
    const effective = passed && ['open','upcoming','closed'].includes(original) ? 'closed' : original;
    row.dataset.effective = effective;
    row.dataset.next = next || '';
    const recordReview=row.dataset.reviewed;
    if(recordReview && -days(recordReview)>30){
      const reviewed=row.querySelector('.fund-reviewed');
      if(reviewed) {reviewed.classList.add('fund-review-stale');reviewed.append(' · verify');}
    }
    row.dataset.text = term(row.textContent);
    const relative = row.querySelector('.fund-relative');
    const value = row.querySelector('.fund-date-value');
    const label = row.querySelector('.fund-date-label');
    if(next){
      const time = document.createElement('time'); time.dateTime=next;time.textContent=format(next);
      value.replaceChildren(time);
      label.textContent='Next date';
      const n=days(next);
      relative.textContent=n===0?'Date is today':n===1?'Tomorrow':n+' days';
      if(n<=30 && original==='open')row.classList.add('due-soon');
    }else if(passed){
      label.textContent='Past date';
      relative.textContent='Date passed';
      if(original!=='closed') {
        const badge=row.querySelector('.fund-status');
        badge.textContent='Dates passed · verify';badge.className='fund-status closed';
      }
    }
    const copy=row.querySelector('.copy-link');
    if (copy && navigator.clipboard?.writeText && window.isSecureContext) {
      copy.hidden=false;
      copy.addEventListener('click',async ()=>{
        try{
          const url=new URL(location.href);url.hash=row.id;
          await navigator.clipboard.writeText(url.href);
          copy.textContent='Link copied';setTimeout(()=>copy.textContent='Copy item link',1800);
        }catch(e){copy.textContent='Could not copy';}
      });
    }
  }
  // Sorting dynamically by the next date keeps recurring batches in sequence.
  const sorted=rows.slice().sort((a,b)=>{
    const aClosed=a.dataset.effective==='closed', bClosed=b.dataset.effective==='closed';
    if(aClosed!==bClosed)return Number(aClosed)-Number(bClosed);
    const ad=a.dataset.next||'9999-12-31',bd=b.dataset.next||'9999-12-31';
    return ad.localeCompare(bd);
  });
  const list=document.getElementById('funding-list');
  sorted.forEach(r=>list.insertBefore(r,empty));
  function apply(){
    const tokens=term(search.value.trim()).split(/\s+/).filter(Boolean);
    let shown=0;
    for(const row of sorted){
      const s=row.dataset.effective;
      const st=status.value;
      const d=row.dataset.next;
      const matchStatus=st==='all'||(st==='current'&&s!=='closed')||(st==='soon'&&d&&days(d)>=0&&days(d)<=30&&['open','upcoming'].includes(s))||s===st;
      const matches=matchStatus&&(!region.value||row.dataset.region===region.value)&&(!pathway.value||row.dataset.pathway===pathway.value)&&tokens.every(t=>row.dataset.text.includes(t));
      row.hidden=!matches;if(matches)shown++;
    }
    count.textContent=shown+' of '+rows.length+' records';
    empty.hidden=shown!==0;
  }
  controls.hidden=false;summary.hidden=false;
  search.addEventListener('input',apply);
  [status,region,pathway].forEach(el=>el.addEventListener('change',apply));
  function clear(){search.value='';status.value='current';region.value='';pathway.value='';apply();}
  document.getElementById('fund-reset').addEventListener('click',clear);
  function openHash(){
    let id=location.hash.slice(1);
    try{id=decodeURIComponent(id)}catch(e){}
    const row=rows.find(x=>x.id===id);
    if(row){
      if(row.hidden){clear();if(row.hidden){status.value='all';apply();}}
      const detail=row.querySelector('details'); if(detail)detail.open=true;
      row.scrollIntoView({block:'start'});
    }
  }
  apply();openHash();addEventListener('hashchange',openHash);
  if(review && -days(review)>30){
    const info=document.querySelector('.fund-snapshot');
    const msg=document.createElement('span');
    msg.className='stale-source';
    msg.textContent='The registry was last updated more than 30 days ago: confirm each item with the source.';
    info.append(msg);
  }
})();

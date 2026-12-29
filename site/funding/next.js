(() => {
  'use strict';
  // Home page: drop dates that have passed since the registry review, so the
  // first four entries are always the nearest ones still ahead.
  const list = document.querySelector('.fund-next-list');
  if (!list) return;
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit'
  }).formatToParts(new Date()).filter(x=>x.type!=='literal').map(x=>[x.type,x.value]));
  const today = [parts.year,parts.month,parts.day].join('-');
  const days = x => Math.round((Date.parse(x+'T00:00:00Z')-Date.parse(today+'T00:00:00Z'))/86400000);
  for (const item of [...list.children]) {
    const n = days(item.dataset.date);
    if (n < 0) { item.remove(); continue; }
    const note = document.createElement('small');
    note.textContent = n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : 'In ' + n + ' days';
    item.querySelector('time').append(note);
    if (n <= 30) item.classList.add('soon');
  }
  if (!list.children.length) list.closest('.fund-next').hidden = true;
})();

/* BML-001. A pixel with coordinates (x,y) has index 12*y+x, starting at zero. */
(function () {
  'use strict';
  const width = 12, height = 8, size = width * height;
  const reference = new Set();
  for (let y = 2; y <= 4; y++) {
    for (const x of [2,3,4,7,8,9]) reference.add(y * width + x);
  }

  const corners = [26,57], cut = [27,38], bridge = [41,42], islands = [73,82];
  const cases = {
    A: [corners, bridge, 'Two added pixels bridge the gap. A foreground counter now sees one connected region.'],
    B: [corners, [37,46], 'The same two extra pixels sit on the outer edges. Each square still corresponds to one region.'],
    C: [corners, [77,78], 'The two added pixels touch each other below the squares. Together they form a third region.'],
    D: [corners, islands, 'Two isolated pixels create two extra regions. Even a one-pixel island counts here.'],
    E: [cut, islands, 'Removing two neighbours detaches the upper-left corner. Allow diagonal contact to reconnect it.'],
    F: [cut, bridge, 'A bridge joins the two squares, while one corner breaks away. With four neighbours the errors cancel in the total.']
  };

  function preset(letter) {
    const [remove, add] = cases[letter];
    const mask = new Set(reference);
    for (const p of remove) mask.delete(p);
    for (const p of add) mask.add(p);
    return mask;
  }

  function areas(mask, neighbours) {
    const unseen = new Set(mask);
    const sizes = [];
    while (unseen.size) {
      const first = unseen.values().next().value;
      const stack = [first];
      unseen.delete(first);
      let region = 0;
      while (stack.length) {
        region++;
        const cell = stack.pop(), x = cell % width, y = Math.floor(cell / width);
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (neighbours === 4 && dx && dy) continue;
            const u = x + dx, v = y + dy;
            if (u < 0 || u >= width || v < 0 || v >= height) continue;
            const id = v * width + u;
            if (unseen.delete(id)) stack.push(id);
          }
        }
      }
      sizes.push(region);
    }
    return sizes.sort((a,b) => b-a);
  }

  function components(mask, neighbours) {
    return areas(mask, neighbours).length;
  }

  function measure(mask, neighbours) {
    let tp = 0;
    for (const p of reference) if (mask.has(p)) tp++;
    const fp = mask.size - tp, fn = reference.size - tp;
    const sizes = areas(mask, neighbours);
    return {tp, fp, fn, tn: size - tp - fp - fn,
            score: 2 * tp / (reference.size + mask.size),
            count: sizes.length, sizes};
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {reference, cases, preset, measure, components};
    return;
  }
  const lab = document.getElementById('experiment');
  const el = id => document.getElementById('bml-' + id);
  const write = (id, value) => { el(id).textContent = value; };
  const presets = Array.from(lab.querySelectorAll('[data-case]'));
  const connectivity = Array.from(lab.querySelectorAll('[data-neighbours]'));
  const grid = el('prediction');
  const cells = [];
  let letter = 'A', mask = preset(letter), neighbours = 4;
  let mode = 'preset', focusIndex = 41;
  const state = p => mask.has(p) ? (reference.has(p) ? 'hit' : 'extra') :
    (reference.has(p) ? 'miss' : 'empty');
  const words = {hit:'True positive', extra:'False positive', miss:'False negative', empty:'True negative'};
  const regionText = n => n + (n === 1 ? ' region' : ' regions');

  function update() {
    const {tp,fp,fn,tn,score,count,sizes} = measure(mask,neighbours);
    for (const b of presets) b.setAttribute('aria-pressed', String(mode === 'preset' && b.dataset.case === letter));
    for (const b of connectivity) b.setAttribute('aria-pressed', String(Number(b.dataset.neighbours) === neighbours));
    for (const [i,cell] of cells.entries()) {
      const kind = state(i);
      cell.className = 'dm-pixel ' + kind;
      cell.setAttribute('aria-pressed', String(mask.has(i)));
      cell.setAttribute('aria-label', 'Row ' + (Math.floor(i / width)+1) + ', column ' + (i % width + 1) + '. ' + words[kind]);
    }
    write('tp', tp);
    write('fp', fp);
    write('fn', fn);
    write('tn', tn);
    write('count', regionText(count));
    const grouped = new Map();
    for (const n of sizes) grouped.set(n, (grouped.get(n) || 0) + 1);
    const areasLabel = sizes.length > 6 ?
      Array.from(grouped, ([n,repeats]) => repeats > 1 ? repeats + ' × ' + n : String(n)).join(' + ') :
      sizes.join(' + ');
    write('areas', areasLabel || '—');
    write('score', score.toFixed(4));
    write('fraction', (2 * tp) + ' / (' + reference.size + ' + ' + mask.size + ')');
    write('formula', (2 * tp) + ' / ' + (reference.size + mask.size));
    write('change', count === 2 ? 'Same count' : (count > 2 ? '+' : '−') + Math.abs(count - 2) + ' vs reference');
    write('type', mode === 'preset' ? 'Case ' + letter : 'Custom mask');
    let note = cases[letter][2];
    if (mode === 'preset' && neighbours === 8 && ['E','F'].includes(letter)) {
      note = letter === 'E' ? 'The detached corner now touches its square diagonally. The two isolated pixels still count separately.' :
        'Diagonal contact brings the corner back into the merged region. Only the counting rule changed. The Dice score stayed the same.';
    } else if (mode !== 'preset') {
      if (score === 1) note = 'Both masks match pixel for pixel. Dice reaches its maximum of 1.';
      else if (!tp) note = 'No foreground pixels overlap. Dice is zero even when many background pixels agree.';
      else note = 'Your mask contains ' + mask.size + ' foreground pixels. It shares ' + tp + ' with the reference. ' +
        (count === 2 ? 'Check whether each region matches a different square.' : 'Try moving a pixel to connect or separate regions.');
    }
    write('note', note);
    write('spoken', 'Dice ' + score.toFixed(4) + '. ' + regionText(count) + ' with ' + neighbours + ' neighbours. Areas in pixels, ' + (areasLabel || 'none') + '. ' + note);
  }

  function moveFocus(i, focus) {
    cells[focusIndex].tabIndex = -1;
    focusIndex = i;
    cells[i].tabIndex = 0;
    if (focus) cells[i].focus();
  }
  for (let i=0; i<size; i++) {
    const ref = document.createElement('span');
    ref.className = 'dm-pixel ' + (reference.has(i) ? 'hit' : 'empty');
    el('reference').append(ref);
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.tabIndex = i === focusIndex ? 0 : -1;
    cell.addEventListener('focus', () => moveFocus(i, false));
    cell.addEventListener('click', () => {
      moveFocus(i, false);
      if (!mask.delete(i)) mask.add(i);
      mode = 'custom';
      update();
    });
    cell.addEventListener('keydown', e => {
      const x = i % width, start = i - x;
      const keys = {ArrowRight:i + Number(x < width-1), ArrowLeft:i - Number(x > 0),
        ArrowUp:Math.max(x, i-width), ArrowDown:Math.min(size-width+x, i+width),
        Home:start, End:start+width-1};
      if (!Object.prototype.hasOwnProperty.call(keys,e.key)) return;
      e.preventDefault();
      moveFocus(keys[e.key],true);
    });
    grid.append(cell);
    cells.push(cell);
  }

  function loadCase(key) {
    letter = key;
    mode = 'preset';
    mask = preset(key);
    update();
  }
  for (const b of presets) b.addEventListener('click', () => loadCase(b.dataset.case));
  for (const b of connectivity) b.addEventListener('click', () => {
    neighbours = Number(b.dataset.neighbours);
    update();
  });
  el('reset').addEventListener('click', () => loadCase(letter));
  el('match').addEventListener('click', () => {mask = new Set(reference); mode='custom'; update();});
  el('clear').addEventListener('click', () => {mask.clear(); mode='custom'; update();});
  for (const link of document.querySelectorAll('[data-try]')) {
    link.addEventListener('click', () => {
      neighbours = 4;
      loadCase(link.dataset.try);
      presets.find(b=>b.dataset.case === letter).focus({preventScroll:true});
    });
  }
  update();
  lab.hidden = false;
  el('fallback').hidden = true;
})();

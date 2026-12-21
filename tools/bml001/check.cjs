/* Exercise the numerical code and the event handlers using a small DOM test double.
   Run with Node.js 18+ against an extracted BML-001 distribution. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const dir = path.resolve(process.argv[2]);
const html = fs.readFileSync(path.join(dir,'index.html'),'utf8');
const code = path.join(dir,'dice.js');
const {preset, reference, measure, components} = require(code);
const data = file => fs.readFileSync(path.join(dir,file),'utf8').trim().split(/\r?\n/);
const letters = 'ABCDEF';
const mask = key => new Set(data('masks/'+key+'.csv').flatMap(row => row.split(','))
    .map((x,i) => x==='1' ? i : -1).filter(i => i>=0));
assert.deepEqual(mask('reference'),reference);
for (const row of data('examples.csv').slice(2)) {
  const [key,tp,fp,fn,tn,dice,c4,c8] = row.split(',');
  const m = preset(key[0]);
  assert.deepEqual(mask(key),m);
  for (const n of [4,8]) {
    const current=measure(m,n);
    assert.deepEqual([current.tp,current.fp,current.fn,current.tn],[tp,fp,fn,tn].map(Number));
    assert.equal(current.score.toFixed(8),dice);
    assert.equal(current.count,Number(n===4 ? c4 : c8));
    assert.equal(current.sizes.reduce((a,b)=>a+b),18);
  }
}
assert.equal(components(new Set([11,12]),8),2);
assert.equal(components(new Set([0,13]),4),2);
assert.equal(components(new Set([0,13]),8),1);
assert.deepEqual(measure(new Set(),4).sizes,[]);
assert.equal(measure(new Set(),4).score,0);
assert.equal(measure(reference,4).score,1);
assert.equal(measure(new Set(Array.from({length:96},(_,i)=>i)),8).count,1);

let focus;
function node(dataset={}) {
  return { dataset, children:[], attrs:{}, events:{},
    append(child) {this.children.push(child);},
    setAttribute(k,v) {this.attrs[k]=v;},
    addEventListener(name,fn) {this.events[name]=fn;},
    click() {this.events.click();},
    focus() {focus=this; this.events.focus?.();},
    key(key) {this.events.keydown({key,preventDefault(){}});}
  };
}
const ids = Object.fromEntries([...html.matchAll(/ id="([^"]+)"/g)].map(m=>[m[1],node()]));
const select = key => [...html.matchAll(new RegExp(' data-'+key+'="([^"]+)"','g'))].map(m=>node({[key]:m[1]}));
const cases=select('case'), conn=select('neighbours'), links=select('try');
assert.equal(cases.map(n=>n.dataset.case).join(''),letters);
assert.equal(conn.length,2);
ids.experiment.querySelectorAll = q=>({'[data-case]':cases,'[data-neighbours]':conn}[q]);
const document={getElementById:key=>ids[key], createElement:()=>node(),querySelectorAll:q=>q==='[data-try]'?links:[]};
vm.runInNewContext(fs.readFileSync(code,'utf8'),{document});
const el = k=>ids['bml-'+k];
const expected=(key,s)=>assert.equal(String(el(key).textContent),s);
const grid=el('prediction').children;
assert.equal(grid.length,96);
assert.equal(el('reference').children.length,96);
assert.equal(ids.experiment.hidden,false);
assert.equal(el('fallback').hidden,true);
expected('score','0.8889');
for (const [i,b] of cases.entries()) {
  b.click();
  expected('type','Case '+letters[i]);
  expected('count',['1 region','2 regions','3 regions','4 regions','5 regions','2 regions'][i]);
}
expected('areas','17 + 1');
conn[1].click();
expected('count','1 region');
expected('areas','18');
expected('score','0.8889');
links.find(n=>n.dataset.try==='B').click();
expected('areas','9 + 9');
assert.equal(conn[0].attrs['aria-pressed'],'true');
el('match').click();
expected('score','1.0000');
grid[26].focus();
grid[26].key('ArrowRight');
assert.equal(focus,grid[27]);
focus.click();
expected('score','0.9714');
expected('fn','1');
focus.key('End');
assert.equal(focus,grid[35]);
focus.key('ArrowRight');
assert.equal(focus,grid[35]);
focus.key('Home');
assert.equal(focus,grid[24]);
focus.key('ArrowUp');
assert.equal(focus,grid[12]);
focus.key('ArrowDown');
assert.equal(focus,grid[24]);
assert.equal(grid.filter(c=>c.tabIndex===0).length,1);
el('clear').click();
expected('score','0.0000');
expected('count','0 regions');
grid[0].click();grid[95].click();
expected('count','2 regions');
expected('score','0.0000');
el('reset').click();
expected('type','Case B');
expected('areas','9 + 9');
assert.match(el('spoken').textContent,/0\.8889/);
console.log('Masks and CSVs agree. Numerical cases, event handlers, focus movement and status are correct.');

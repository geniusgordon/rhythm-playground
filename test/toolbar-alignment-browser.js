import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const browser=(...args)=>execFileSync('agent-browser',['--session','toolbar-alignment-check',...args],{encoding:'utf8',timeout:25000}).trim();
try {
  browser('open',process.env.TOOLBAR_URL??'http://127.0.0.1:5178');
  browser('wait','.entry-toolbar');
  for(const width of [1280,1000,768,390]) {
    browser('set','viewport',String(width),'720');
    const rows=JSON.parse(browser('eval',`[...document.querySelectorAll('.entry-toolbar button')].map(e=>{const r=e.getBoundingClientRect();return {id:e.id,height:r.height,center:r.y+r.height/2};})`));
    assert.deepEqual(rows.map(r=>r.id).sort(),['hand-right','hand-left','undo','redo','duration-2','duration-4','duration-8','duration-16','more-notes-trigger','rest-toggle','dot-toggle','insert-triplet','tuplets-trigger'].sort());
    assert.ok(rows.every(r=>Math.abs(r.height-44)<1),JSON.stringify({width,rows}));
    if(width>=1000)for(const a of rows)for(const b of rows){const distance=Math.abs(a.center-b.center);assert.ok(distance<1||distance>=44,JSON.stringify({width,rows}));}
    const overflow=JSON.parse(browser('eval',`[...document.querySelectorAll('.toolbar-row')].some(e=>e.scrollWidth>e.clientWidth)`));
    assert.equal(overflow,false,`Toolbar overflow at ${width}`);
  }
  console.log('Toolbar alignment passed: equal 44px buttons, desktop vertical centers, no row overflow at 1280/1000/768/390px.');
} finally {browser('close');}

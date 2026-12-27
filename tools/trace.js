// Run with Node.js from any directory. Add --write to regenerate the two figures.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const C = require('../versions/v2/cube.js');

const cube = C.build({seed: 892, wall: 'turn', kernel: 'power', p: 1});
const input = C.vec();
input[1] = 0.8;
input[4] = -0.5;
const model = C.forward(cube);
const value = j => C.dot(model.v.subarray(j * C.N, (j + 1) * C.N), input);
const a = cube.paths[5], b = cube.paths[18];
const contacts = cube.events.filter(e =>
  cube.nodes[e.from].id === a.id && cube.nodes[e.to].id === b.id);
const [P, Q] = contacts;
const transfer = e => value(e.from) * e.k;
const step = (wire, e) => wire.points.findIndex(p => p.join() === e.point.join());
const close = (x, y) => assert.ok(Math.abs(x - y) < 1e-10, x + ' vs ' + y);

assert.deepEqual([cube.sites, cube.events.length], [55, 86]);
assert.deepEqual(contacts.map(e => e.point), [[3,4,3], [1,3,7]]);
assert.deepEqual([a.port, b.port, a.dir, b.dir], [1,4,1,2]);
assert.deepEqual([cube.order.indexOf(a.id), cube.order.indexOf(b.id)], [1,11]);
assert.deepEqual([step(a,P), step(b,P)], [7,4]);
assert.equal(model.w.indexOf(Math.max(...model.w)), 8);
close(P.d, Math.sqrt(19));
close(Q.d, Math.sqrt(62));
close(value(P.from), input[a.port] / 4);
close(value(Q.from), value(P.from));
close(value(P.to), input[b.port] / 4 + transfer(P));
close(value(Q.to), value(P.to) + transfer(Q));
close(value(cube.ends[b.id]), value(Q.to));
close(value(cube.ends[a.id]), value(P.from));
const third = cube.events.filter(e => e.point.join() === P.point.join() && e.dst === 3);
assert.deepEqual(third.map(e => e.from), [P.from, P.to]);
close(transfer(third[1]), value(P.to) / Math.sqrt(10));

const gains = C.vec(cube.events.length).fill(1);
gains[cube.events.indexOf(P)] = 0; // Leave Q and both transfers to the third wire at P on.
const off = C.forward(cube, gains);
const output = C.dot(model.w, input), without = C.dot(off.w, input);
close(output, 0.42887616698);
close(without, 0.30997481726);
const changes = model.ends.map((end, i) => C.dot(end, input) - C.dot(off.ends[i], input));
assert.equal(changes.filter(delta => Math.abs(delta) > 1e-10).length, 6);
close(changes[b.id], transfer(P));
close(C.sum(changes), output - without);
const noContacts = C.forward(cube, C.vec(cube.events.length));
assert.ok(noContacts.w.every(w => w === 1));
console.log('A, B paths:', a.points.map(String).join(' > '), '\n', b.points.map(String).join(' > '));
for (const e of contacts) {
  console.log(e.point, 'distance', e.d, 'A', value(e.from), 'added', transfer(e), 'B', value(e.to));
}
console.log('Weights', model.w[1], model.w[4], 'output', output, 'without A -> B at P', without);

// A separate archived example used wrapping walls. Select on training data alone.
const data = C.examples('positive', 'mix', 20261227);
const first = C.build({seed: 892, wall: 'wrap'});
const best = C.fullSearch(first, data.train, 64);
const scores = C.score(best, data);
const log = fs.readFileSync(path.join(__dirname, '../versions/v2/results/trials.csv'), 'utf8')
  .trim().split(/\r?\n/).map(line => line.split(','));
function archived(method) {
  return log.find(r => r[0] === 'positive' && r[1] === '-1' && r[4] === method);
}
const row = archived('random64');
assert.deepEqual([data.train.X.length, data.test.X.length, best.t.cfg.seed], [64, 256, 931]);
assert.equal(best.t.cfg.seed, Number(row[10]));
close(best.history[0], Number(archived('raw')[5]));
close(scores.train, Number(row[5]));
close(scores.test, Number(row[6]));
console.log('64 circuits, winning seed', best.t.cfg.seed, 'RMSE', scores);

function figure(en) {
  const pick = (zh, english) => en ? english : zh;
  const ink = '#142d37', sub = '#47616a', teal = '#00796f', rust = '#b9461f';
  const paper = '#f7f8f4', outline = '#98afa9';
  const body = [];
  const add = line => body.push(line);
  const number = (v, n=6) => v.toFixed(n).replace('-', '−');
  const label = (x, y, t, size, color=ink, weight=500, align='start') =>
    add(`<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${color}" text-anchor="${align}">${t}</text>`);
  const line = (pts, color, width, dash='') =>
    add(`<polyline points="${pts.join(' ')}" fill="none" stroke="${color}" stroke-width="${width}"${dash ? ' stroke-dasharray="'+dash+'"' : ''}/>`);
  const dot = ([x,y],r,fill,edge='none',width=0) =>
    add(`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${edge}" stroke-width="${width}"/>`);
  const project = ([x,y,z]) => [56+24*x+18*y, 100-10*x+12*y+28*z];
  const corners = z => [[0,0,z],[8,0,z],[8,8,z],[0,8,z]].map(project);
  const top = corners(0), floor = corners(8);
  const face = (pts, color) => add(`<polygon points="${pts.join(' ')}" fill="${color}"/>`);
  const title = pick('两根支线，两次相遇', 'Two wires meet twice');
  add('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1068 458" width="1068" height="458" role="img">');
  add('<title>'+title+'</title>');
  add('<desc>'+pick('种子 892。只关闭 P 处 A 给 B 的传递，总输出从 0.428876 降至 0.309975。',
      'Seed 892. Disabling only A to B at P changes the output from 0.428876 to 0.309975.')+'</desc>');
  add(`<rect width="1068" height="458" rx="18" fill="${paper}"/>`);
  add('<g font-family="Segoe UI, Microsoft YaHei, Arial, sans-serif" stroke-linejoin="round" stroke-linecap="round">');
  face([top[0], top[3], floor[3], floor[0]], '#edf2ee');
  face([top[2], top[3], floor[3], floor[2]], '#e5eeea');
  face(floor, '#dce9e4');
  face(top, '#fbfdfb');
  for (let k=1; k<8; k++) {
    line([[0,k,0],[8,k,0]].map(project), '#deebe5', 1);
    line([[k,0,0],[k,8,0]].map(project), '#deebe5', 1);
  }
  line([...top,top[0]],outline,1.7);
  line([floor[0],floor[3],floor[2]],outline,1.7);
  line([floor[0],floor[1],floor[2]],outline,1.3,'5 6');
  top.forEach((v,i) => line([v,floor[i]], outline,i===1?1.1:1.6,i===1?'5 6':''));
  for (const [x,y] of C.ports) dot(project([x,y,0]),4.8,'#839b96','#ffffff',1.5);
  for (const [wire,color] of [[a,teal],[b,rust]]) {
    for (const branch of cube.paths.filter(w => w.port===wire.port)) {
      line(branch.points.slice(0,2).map(project),color,2.5);
    }
    const pts = wire.points.map(project);
    line(pts,'white',8.5);
    line(pts,color,4.8);
    dot(pts[0],7.7,color,'white',2);
    dot(pts[pts.length-1],5.3,color,'white',1.8);
  }
  const A = project(a.points[0]), B = project(b.points[0]);
  line([[A[0]-5,A[1]-5],[146,44]],teal,1.8);
  label(127,42,'A',21,teal,750);
  line([[B[0]+6,B[1]-4],[258,89]],rust,1.8);
  label(263,94,'B',21,rust,750);
  for (const [e,name,tx,ty] of [[P,'P',78,195],[Q,'Q',282,326]]) {
    const pt = project(e.point);
    line([pt, [tx+(e===P?53:-11),ty-7]],ink,1.5);
    dot(pt,8.3,'#ffda79',ink,2.5);
    label(tx,ty,name,20,ink,750);
    label(tx,ty+23,'('+e.point.join(', ')+')',16,sub);
  }
  label(233,440,pick('九个输入孔 · 图中追踪 36 根支线中的两根','9 ports  ·  2 of 36 wires traced'),16,sub,550,'middle');
  line([[464,32],[464,426]],'#cbd9d3',1.5);
  label(501,50,title,29,ink,720);
  label(1028,48,pick('v2  /  种子 892','v2  /  seed 892'),17,sub,600,'end');
  label(502,98,pick('A    2 号孔向南','A    Port 2, south'),20,teal,650);
  label(757,98,'0.8 ÷ 4 = 0.2',22,teal,650);
  label(502,134,pick('B    5 号孔向西','B    Port 5, west'),20,rust,650);
  label(757,134,'−0.5 ÷ 4 = −0.125',22,rust,650);
  line([[502,158],[1028,158]],'#cbd9d3',1.5);
  label(502,194,pick('P  ·  A 保留原值，B 收到 A 的一部分','P  ·  A keeps 0.2 and adds a share to B'),20,ink,650);
  label(541,230,'−0.125 + 0.2 / √19 ≈ '+number(value(P.to)),24,rust,600);
  label(502,272,pick('Q  ·  两线再遇，仍从 A 的输入孔量距离','Q  ·  Measure again from the same port'),20,ink,650);
  label(541,308,number(value(P.to))+' + 0.2 / √62 ≈ '+number(value(Q.to)),24,rust,600);
  add(`<rect x="499" y="334" width="533" height="98" rx="12" fill="${ink}"/>`);
  label(521,370,pick('底面汇总全部 36 根支线','Sum of all 36 branches'),19,'#ffffff',600);
  label(1010,372,number(output),26,'#8bf2d7',700,'end');
  label(521,408,pick('仅关闭 P 处的 A → B','Only A → B at P disabled'),18,'#d6e4e0',500);
  label(1010,408,number(without),21,'#ffffff',600,'end');
  add('</g></svg>');
  return body.join('\n')+'\n';
}

for (const lang of ['zh','en']) {
  const svg = figure(lang === 'en');
  const file = path.join(__dirname, '../assets/origin.'+lang+'.svg');
  if (process.argv.includes('--write')) fs.writeFileSync(file, svg);
  assert.equal(fs.readFileSync(file,'utf8'), svg, 'Run node tools/trace.js --write to update '+lang);
}

// オンライン対戦：部屋の画面、開始の合図、レース中の同期、切断と引き継ぎ、結果と再戦
import { Room, WHY, MAXP } from './net.js';
import { Guest, Seat, DT, SNAP, encodeSnap, packEv, openEv, packFull, openFull } from './netrace.js';
import { COURSES, ARENA } from './tracks.js';
import { CUPS, cId, cRev } from './meta.js';
import { embEl } from './look.js';
import { ALL, VEHICLES, CLASSES, charById, pointsFor } from './data.js';

const OPT = { mode: 'one', cup: 0, team: false, course: 'coast', cls: 1, cpu: 8, it: true, wx: 'n', time: 'std', rev: false, mir: false, laps: 0 };
export const PC = ['#ffd62a', '#4ad0ff', '#ff7ad0', '#7cf08a'];
const fixO = o => { const q = { ...OPT, ...o }, pick = (v, L, d) => L.includes(v) ? v : d; return { mode: pick(q.mode, ['one', 'gp', 'arena'], 'one'), cup: pick(q.cup, [0, 1, 2, 3], 0), team: !!q.team && q.mode !== 'arena', course: COURSES.some(c => c.id === q.course) ? q.course : 'coast', cls: CLASSES[q.cls] ? +q.cls : 1, cpu: pick(q.cpu, [0, 6, 8, 12], 8), it: !!q.it, wx: pick(q.wx, ['n', 'rain', 'snow', 'storm'], 'n'), time: pick(q.time, ['std', 'day', 'dusk', 'night'], 'std'), rev: !!q.rev, mir: !!q.mir, laps: pick(q.laps, [0, 1, 2, 3, 5], 0) }; };

export function Online(A) {
  const { $, show, snd, sel, save, seg } = A, el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const nt = { room: null, live: false, get on() { return !!this.room; }, get host() { return !!this.room?.host; }, get inRace() { return !!race; }, saved: () => Room.saved() };
  const SAY_ = ['よろしく！', 'もう1回！', 'ナイス！', 'ありがとう！', 'ごめん！', 'ちょっと待って！']; let nx = false, hoT = -9e9, mySeat = 0, people = [], GP = null, nextT = 0, sayT = 0, race = null, gs = null, seats = [], rid = '', job = null, acc = 0, mark = 0, evq = [], ready = new Set(), goT = 0, done = false, doneAt = 0, lastSnap = 0, snN = 0, hid = 0, loading = false, pend = null, wasReady = false, load0 = 0;
  const bar = (t, hot) => { const e = $('nb'); e.textContent = t || ''; e.className = t ? 'on' + (hot ? ' hot' : '') : ''; }; let noteT = 0; const note = (t, ms = 3200) => { clearTimeout(noteT); bar(t); noteT = setTimeout(() => bar(''), ms); };
  const kartOf = s => race?.karts.find(k => k.seat === s), nameOf = s => nt.room?.seats[s]?.name || 'プレイヤー';

  /* ---- 画面：部屋に入る前 ---- */
  let view = '', busy = false; const M = t => { $('lo-m').textContent = t || ''; };
  function lock(v) { busy = v; for (const i of ['lo-mk', 'lo-jo']) $(i).disabled = v; }
  function open(code) { A.scene(); view = 'door'; show('lob'); show('lo-door'); show('lo-room', false); $('lo-h').textContent = 'オンライン対戦'; M(''); lock(false); $('lo-nm').value = A.name(); if (code) $('lo-cd').value = code; $('lo-go').hidden = true; $('lo-x').textContent = '戻る'; btn(); }
  const btn = () => { $('lo-jo').disabled = busy || $('lo-cd').value.length !== 6; };
  function nm() { A.setName($('lo-nm').value); return A.prof(); }
  async function make() { if (busy) return; lock(true); M('部屋を作っています'); const r = new Room(nm(), on); nt.room = r; try { await r.create(fixO(sel.net)); if (nt.room !== r) return; snd.sfx('ok'); lobby(); } catch (e) { stop(r, e); } }
  async function join(code, o = {}) { if (busy) return; lock(true); M('部屋を探しています'); const r = new Room(A.prof(), on); if (o.token) { r.token = o.token; r.rk = o.rk; r.seat = o.seat; } nt.room = r; try { await r.join(code, o.ep ?? null); if (nt.room !== r) return; snd.sfx('ok'); if (r.phase === 'lobby') lobby(); else M('レースに戻っています'); } catch (e) { stop(r, e); } }
  function stop(r, e) { r.over || r.close(); if (nt.room === r) nt.room = null; if (view !== 'door') return; lock(false); btn(); M(WHY[e.code] || WHY.broker); snd.sfx('low'); if (!e.code) console.error(e); }
  function back() { /* リロードの後、同じ席へ戻る */ const s = Room.saved(); open(); if (!s) { M(WHY.lost); return; } $('lo-cd').value = s.code; join(s.code, s); }

  /* ---- 画面：部屋 ---- */
  function lobby() {
    race = null; gs = null; nt.live = false; done = false; loading = false; bar(''); A.scene(); view = 'room'; show('lob'); show('lo-door', false); show('lo-room'); const r = nt.room; $('lo-h').textContent = '部屋'; $('lo-no').textContent = r.code.replace(/(...)(...)/, '$1 $2'); $('lo-x').textContent = '退出'; M(''); sets(); paint();
  }
  const SEG = [['lo-md', 'mode', [['one', '1レース'], ['gp', 'グランプリ'], ['arena', 'アリーナ']]], ['lo-te', 'team', [[false, '個人戦'], [true, 'チーム戦']]], ['lo-cp', 'cup', CUPS.map((c, i) => [i, c.name.replace('カップ', '')])], ['lo-cls', 'cls', CLASSES.map(c => [c.id, c.name])], ['lo-cpu', 'cpu', [[0, 'なし'], [6, '6台'], [8, '8台'], [12, '12台']]], ['lo-lap', 'laps', [[0, '標準'], [1, '1周'], [2, '2周'], [3, '3周'], [5, '5周']]], ['lo-it', 'it', [[true, 'あり'], [false, 'なし']]], ['lo-wx', 'wx', [['n', '晴れ'], ['rain', '雨'], ['snow', '雪'], ['storm', '嵐']]], ['lo-tm', 'time', [['std', '標準'], ['day', '昼'], ['dusk', '夕方'], ['night', '夜']]], ['lo-rv', 'rev', [[false, '通常'], [true, '逆走']]], ['lo-mr', 'mir', [[false, '通常'], [true, 'ミラー']]]];
  function sets() {
    const r = nt.room, h = r.host; show('lo-set', h); show('lo-sum', !h); if (!h) return; const o = r.opts, vis = () => { const g = o.mode === 'gp', a = o.mode === 'arena'; for (const [i, v] of [['lo-crs', !g && !a], ['lo-ch3', !g && !a], ['w-te', !a], ['w-cp', g], ['w-lap', !a], ['w-it', !a], ['w-wx', !a], ['w-rv', !g && !a], ['w-mr', !a]]) show(i, v); }, put = (k, v) => { o[k] = v; r.opts = fixO(o); Object.assign(o, r.opts); sel.net = { ...r.opts }; save(); for (const s of r.seats) if (s && !s.host) s.ready = false; r.sync(); vis(); }; vis();
    const L = $('lo-crs'); L.innerHTML = ''; for (const c of COURSES) { const b = el('button'); const p = el('span', 'ph'); p.style.backgroundImage = `url(img/${c.id}.webp)`; b.append(p, el('b', '', c.name)); b.setAttribute('aria-pressed', o.course === c.id); b.onclick = () => { snd.sfx('ui'); put('course', c.id); [...L.children].forEach(x => x.setAttribute('aria-pressed', x === b)); }; L.append(b); } setTimeout(() => L.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' }), 0);
    for (const [id, k, I] of SEG) seg(id, I, () => o[k], v => put(k, v));
  }
  function paint() {
    const r = nt.room; if (!r || view !== 'room') return; const o = r.opts, P = r.pub_ || r.pub(), me = P[r.seat], L = $('lo-ps'); L.innerHTML = '';
    for (let i = 0; i < MAXP; i++) { const s = P[i], d = el('div', s ? (s.on ? '' : 'off') + (i === r.seat ? ' me' : '') : 'emp'); const t = el('i'); t.style.background = s ? PC[i] : 'none'; d.append(t); if (!s) { d.append(el('b', '', '空き')); L.append(d); continue; } const c = charById(s.char), v = VEHICLES.find(v => v.id === s.veh); const nb = el('b', '', s.name), E_ = embEl(s.em, 18); if (E_) nb.prepend(E_); d.append(nb, el('span', '', `${s.lv ? `Lv${s.lv}　` : ''}${c.name}・${v?.name || ''}${s.ms > 0 ? `　${s.ms}ms` : ''}`)); const st = el('em', s.ready ? 'ok' : '', !s.on ? '切断' : s.host ? 'ホスト' : s.ready ? '準備完了' : '準備中'); d.append(st); if (o.team) { const t2 = el(i === r.seat ? 'button' : 'u', 'tm' + (s.team || 0), ['青●', '橙▲'][s.team || 0]); if (i === r.seat) { t2.setAttribute('aria-label', 'チームを変える'); t2.onclick = () => { snd.sfx('ui'); r.team(s.team ? 0 : 1); }; } d.append(t2); } if (r.host && i !== r.seat) { const k = el('button', '', '外す'); k.onclick = () => { snd.sfx('back'); r.kick(i); }; d.append(k); } L.append(d); }
    const g_ = o.mode === 'gp', a_ = o.mode === 'arena', c = a_ ? { ...ARENA, laps: 0 } : COURSES.find(c => c.id === (g_ ? cId(CUPS[o.cup || 0].c[0]) : o.course)) || COURSES[0]; A.theme(c.id); if (!r.host) { $('lo-sp').style.backgroundImage = `url(img/${c.id}.webp)`; $('lo-sn').textContent = g_ ? `グランプリ　${CUPS[o.cup || 0].name}` : a_ ? 'バトルアリーナ' : c.name; $('lo-sd').textContent = [g_ && CUPS[o.cup || 0].c.map(q => COURSES.find(c => c.id === cId(q)).name + (cRev(q) ? '（逆走）' : '')).join('→'), o.team && 'チーム戦', a_ && '3回当てられたら脱落', CLASSES[o.cls]?.name, o.cpu ? `全${o.cpu}台` : 'CPUなし', !a_ && (o.laps ? o.laps + '周' : g_ ? '' : `${c.laps || 3}周`), !a_ && (o.it ? 'アイテムあり' : 'アイテムなし'), !a_ && { rain: '雨', snow: '雪', storm: '嵐' }[o.wx], { day: '昼', dusk: '夕方', night: '夜' }[o.time], !g_ && !a_ && o.rev && '逆走', !a_ && o.mir && 'ミラー'].filter(Boolean).join('・'); }
    const N = P.filter(Boolean), oth = N.filter(s => !s.host), all = oth.length && oth.every(s => s.on && s.ready), g = $('lo-go'); g.hidden = false; if (r.host) { g.textContent = 'スタート'; const one_ = o.team && !o.cpu && N.length > 1 && N.every(s => (s.team || 0) === (N[0].team || 0)); g.disabled = !all || one_; M(one_ ? 'CPUなしのチーム戦は、青と橙の両方に人が必要です。' : !oth.length ? '友だちに部屋の番号を伝えてください。2人以上で始められます。' : all ? '全員の準備ができました。' : '全員の準備完了を待っています。'); } else { g.disabled = false; g.textContent = me?.ready ? '準備を取り消す' : '準備完了'; M(me?.ready ? 'ホストが始めるのを待っています。' : 'コースを確かめて「準備完了」を押してください。'); } g.classList.toggle('alt', !r.host && !!me?.ready);
  }
  function leave() { const r = nt.room; nt.room = null; nt.live = false; race = null; gs = null; bar(''); r?.close(); }
  function text() { const c = nt.room.code; return A.hosted ? `風見島グランプリで対戦しよう！部屋の番号は ${c}\n${location.origin + location.pathname}#r=${c}` : `風見島グランプリで対戦しよう！部屋の番号は ${c}`; }

  /* ---- 開始 ---- */
  function launch() {
    const r = nt.room, o = fixO(r.opts), H = r.seats.map((s, i) => s && { ...s, i }).filter(s => s && s.on); if (H.length < 2) return; const arena = o.mode === 'arena', hum = H.map(s => ({ c: s.char, v: s.veh, p: s.paint, k: s.kit, n: s.name, s: s.i, a: s.assist, e: s.em, po: s.po, tm: o.team ? s.team || 0 : undefined })).sort(() => Math.random() - .5), used = new Set(hum.map(h => h.c)), pool = ALL.filter(c => !used.has(c.id)).sort(() => Math.random() - .5), num = arena ? Math.min(8, o.cpu) : o.cpu, cpu = pool.slice(0, Math.max(0, num - hum.length)).map(c => ({ c: c.id, v: VEHICLES[Math.floor(Math.random() * 6)].id, s: -1 }));
    if (o.team) { const n = [0, 1].map(t => hum.filter(h => h.tm === t).length); for (const c of cpu) { c.tm = n[0] <= n[1] ? 0 : 1; n[c.tm]++; } } const at = Math.ceil(cpu.length * .6); GP = o.mode === 'gp' ? { i: 0, cup: o.cup, pts: {} } : null; send(o, [...cpu.slice(0, at), ...hum, ...cpu.slice(at)]);
  }
  function send(o, E) { const r = nt.room; if (GP) { const q = CUPS[GP.cup].c[GP.i]; o = { ...o, course: cId(q), rev: cRev(q) }; } job = { t: 'load', id: Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36), o, E, gp: GP && { ...GP } }; ready = new Set(); nextT = 0; r.seats.forEach((s, i) => { if (s && i !== r.seat) s.ready = false; }); r.setPhase('load'); r.all(job); run(job); }
  const key = e => e.s >= 0 ? 's' + e.s : e.c;
  /* グランプリの次の1戦。総合順位の上の人が前に並ぶ */
  function nextRace() { if (!nt.host || !GP || !job || GP.i >= 4) return; const E = [...job.E].sort((a, b) => (GP.pts[key(b)] || 0) - (GP.pts[key(a)] || 0)); send(fixO(job.o), E); }
  async function run(j) {
    const r = nt.room; if (loading) { pend = j; return; } const same = race && rid === j.id; if (same) { if (r.host) return; race.guest = true; gs = new Guest(race); gs.rtt = Math.ceil((r.up?.rtt ?? 100) / 16.7); r.send({ t: 'loaded', id: j.id }); return; }
    nx = false; job = j; GP = j.gp || null; rid = j.id; nt.live = false; done = false; doneAt = 0; seats = []; gs = null; race = null; evq = []; view = 'race'; show('lob', false); show('sh', false); loading = true; load0 = performance.now(); bar('');
    const o = fixO(j.o), me = j.E.findIndex(e => e.s === r.seat); mySeat = r.seat; if (me < 0) { loading = false; on.end('lost'); return; } let ok; try { ok = await A.load(o, j.E.map(e => ({ ...e, c: charById(e.c).id, v: VEHICLES.some(v => v.id === e.v) ? e.v : 'tsubame' })), me, !r.host, j.gp); } finally { loading = false; } if (nt.room !== r || rid !== j.id) { if (pend) { const p = pend; pend = null; run(p); } return; }
    race = ok; people = r.seats.map((s, i) => s && i !== r.seat ? { seat: i, name: s.name, fc: s.fc || '' } : null).filter(Boolean); race.karts.forEach((k, i) => { k.seat = j.E[i].s; }); if (pend) { const p = pend; pend = null; if (p.id !== j.id) { run(p); return; } }
    if (r.host) { ready.add(r.seat); seats = MK(); bar('ほかの選手の読み込みを待っています'); } else { gs = new Guest(race); gs.rtt = Math.ceil((r.up?.rtt ?? 100) / 16.7); r.send({ t: 'loaded', id: j.id }); bar('スタートを待っています'); }
  }
  const MK = () => { const S = []; for (const k of race.karts) if (k.seat >= 0 && k.seat !== nt.room.seat) S[k.seat] = new Seat(k); return S; };
  /* 全員の読み込みが終わったら、いっせいに時計を動かす */
  function gate() { const r = nt.room; if (!r?.host || nt.live || !race || loading || done) return; const W = race.karts.filter(k => k.seat >= 0 && !ready.has(k.seat) && r.seats[k.seat]?.on); if (W.length && performance.now() - load0 < 75000) { bar(`${W.map(k => k.name).join('、')}の読み込みを待っています`); return; } for (const k of race.karts) if (k.seat >= 0 && !ready.has(k.seat)) { k.auto = true; } r.setPhase('race'); r.all({ t: 'go', id: rid }); start(); }
  function start() { nt.live = true; acc = 0; mark = 0; snN = 0; lastSnap = performance.now(); bar(''); A.go(); }

  /* ---- 部屋からの知らせ ---- */
  const on = {
    room() { if (view === 'room') { nt.room.pub_ = nt.room.host ? null : nt.room.seats; if (nt.room.host !== !$('lo-set').hidden) sets(); paint(); } else if (view === 'res') resBar(); },
    msg(m, s) {
      const r = nt.room; if (!r) return;
      if (s != null) { // ホスト側
        if (m.t === 'loaded' && m.id === rid) { ready.add(s); if (nt.live) { const k = kartOf(s); seats[s] = new Seat(k); if (!k.finished) { k.auto = false; k.rk = false; } r.to(s, { t: 'go', id: rid, L: packFull(race) }); full = 2; } } else if (m.t === 'say') said(s, m.i); else if (m.t === 'fix' && nt.live) { const k = kartOf(s); if (k && !k.finished && k.rescue <= 0 && race.state === 'go') race.save(k); } return; }
      if (m.t === 'load') { if (Array.isArray(m.E) && m.E.length <= 24) run(m); } else if (m.t === 'go' && m.id === rid && race && !loading) { if (m.L) openFull(race, m.L); gs ||= new Guest(race); gs.reset(); start(); }
      else if (m.t === 'ev' && m.id === rid && race && gs && !done) { for (const o of m.L) { const e = openEv(race, o); if (e) race.events.push(e); } } else if (m.t === 'res' && m.id === rid && race) finish(m.L, m.gp); else if (m.t === 'say') heard(m.s, m.i); else if (m.t === 'note') note(m.x);
    },
    bin(b, s) { if (!race || !nt.live) return; const k = new DataView(b).getUint8(0); if (s != null) { if (k === 1 && seats[s]) { seats[s].recv(b, race.n); } } else if (k === 2 && gs) { gs.take(b); lastSnap = performance.now(); } },
    seat(s, w) {
      const r = nt.room; if (w === 'join') { snd.sfx('ok'); return; } if (!race || view === 'room') return; const k = kartOf(s); if (!k) return; const say = t => { note(t); r.all({ t: 'note', x: t }); };
      if ((w === 'off' || w === 'leave') && GP && done) { r.sync(); } else if (w === 'off' || w === 'leave') { if (!k.finished) { k.auto = true; k.rk = false; } if (!done) say(`${k.name}の接続が切れました。CPUが代わりに走ります`); } else if (w === 'wake') { if (nt.live && !k.finished && ready.has(s)) { k.auto = false; k.rk = false; seats[s] = new Seat(k); say(`${k.name}が戻りました`); } } else if (w === 'back' && !done) { ready.delete(s); r.to(s, job); if (nt.live) say(`${k.name}が戻りました`); }
    },
    wait(w) { if (view === 'room') { M(w === 'reconnect' ? '接続が切れました。つなぎ直しています。' : ''); $('lo-go').disabled = true; return; } bar(w === 'reconnect' ? '接続が切れました。つなぎ直しています' : 'ホストがいなくなりました。引き継いでいます', 1); },
    /* つなぎ直せた（子機として） */
    guest() { if (nx && GP && done) nt.room.ready(true); bar(''); if (view === 'room') paint(); },
    /* 自分が新しいホストになった */
    host() { const r = nt.room; if (GP && done && GP.i < 4) { job.gp = GP; r.phase = 'gp'; r.me().ready = nx; hoT = performance.now(); nextT = 0; note('ホストを引き継ぎました', 4000); return; } if (!race || done || r.phase !== 'race' || !nt.live) { nt.live = false; r.setPhase('lobby'); lobby(); return; } if (gs) { gs.undress(); gs = null; } race.guest = false; race.re = false; race.alive = race.karts.filter(k => !k.out).length; for (const c of race.coins) if (c.t > 5) c.t = 5; for (const c of race.orbs) if (c.t > 2) c.t = 2; for (const s of race.shots) { s.safe ??= 0; s.sf ||= {}; } for (const k of race.karts) { if (k.seat >= 0 && k.seat !== r.seat && !k.finished) { k.auto = true; k.rk = false; } if (k.roul > 0 && k.roul < .01) k.roul = .02; } ready = new Set([r.seat]); seats = MK(); full = 2; acc = 0; note('ホストを引き継ぎました。レースを続けます', 4000); },
    end(w) { const t = WHY[w] || WHY.lost, v = view; nt.room = null; nt.live = false; if (gs) gs.undress(); gs = null; if (race) race.guest = false; race = null; bar(''); if (v === 'res') { resBar(t); return; } A.home(t); }
  };

  /* ---- レース中の1コマ ---- */
  let full = 0; const sendSnap = () => { const r = nt.room, f = full > 0 || snN % 4 === 0; if (full) full--; snN++; const b = encodeSnap(race, f); r.links.forEach((l, s) => { if (!l || !seats[s] || !ready.has(s)) return; const c = b.slice(0); new DataView(c).setInt8(1, seats[s].margin()); l.fast(c); }); };
  nt.tick = (dt, racing) => {
    const r = nt.room, me = race.player; if (r.host) {
      acc += dt; let n = 0; mark = race.events.length; while (acc >= DT && n++ < 15) { acc -= DT; if (racing && !me.auto) A.read(); for (const s of seats) s?.use(race.n + 1); A.rec(DT); race.step(DT); for (let i = mark; i < race.events.length; i++) { const p = packEv(race, race.events[i]); if (p) evq.push(p); } mark = race.events.length; if (race.n % SNAP === 0) { if (evq.length) { r.all({ t: 'ev', id: rid, L: evq }); evq = []; } sendSnap(); } } if (n >= 15) acc = 0; judge(); return;
    }
    if (!gs) return; gs.undress(); const q = performance.now() - lastSnap; if (q > 1500 && gs.on) { if (!r.busy) bar('通信が不安定です', 1); nt.stall = true; gs.dress(dt); return; } if (nt.stall) { nt.stall = false; if (!r.busy) bar(''); }
    gs.correct(); if (!gs.on) return; const n = gs.pace(dt); for (let i = 0; i < n; i++) { if (racing && !me.auto) A.read(); gs.step(me.input); A.rec(DT); } if (n) r.up?.fast(gs.inputs()); gs.dress(dt);
  };
  /* 全員がゴールしたか、最初のゴールから60秒で締め切る */
  function judge() { if (done) return; const H = race.karts.filter(k => k.seat >= 0), act = H.filter(k => !k.finished && (k.seat === nt.room.seat || nt.room.seats[k.seat]?.on)), f = H.filter(k => k.finished).map(k => k.time); if (race.rule && act.length) return; if (f.length && act.length) { const left = Math.ceil(Math.min(...f) + 60 - race.clock); if (left <= 20 && left > 0) { const t = `残り${left}秒で締め切ります`; if (t !== nt.lt) { nt.lt = t; bar(t); nt.room.all({ t: 'note', x: t }); } } if (left > 0) return; } else if (act.length) return; if (!doneAt) { doneAt = race.clock; } if (race.clock - doneAt < 1.6) return; const O_ = race.rule ? [...race.karts].sort((a, b) => a.place - b.place) : race.settle(), L = O_.map(k => ({ i: k.id, t: k.time, l: k.laps, f: k.finished, o: k.out, oa: k.outAt })); if (GP) { O_.forEach((k, i) => { const q = key(job.E[k.id]); GP.pts[q] = (GP.pts[q] || 0) + pointsFor(i + 1, O_.length); }); GP.i++; } if (evq.length) { nt.room.all({ t: 'ev', id: rid, L: evq }); evq = []; } nt.room.all({ t: 'res', id: rid, L, gp: GP }); finish(L, GP); }
  function finish(L, gp) { if (done) return; done = true; GP = gp || null; if (job) job.gp = GP; if (gs) { gs.undress(); gs = null; } nt.live = false; race.guest = false; bar(''); const O = L.map((o, i) => { const k = race.karts[o.i]; if (!k) return null; k.time = o.t; if (o.l?.length) k.laps = o.l; k.place = i + 1; k.finished = true; k.auto = true; if (o.o) { k.out = true; k.outAt = o.oa; } return k; }).filter(Boolean); view = 'res'; if (nt.host) { nt.room.seats.forEach((s, i) => { if (s) s.ready = false; }); nt.room.setPhase(GP && GP.i < 4 ? 'gp' : 'lobby'); } A.result(O, GP && { ...GP, rows: job.E.map(e => ({ k: key(e), pt: GP.pts[key(e)] || 0, c: e.c, n: e.s >= 0 ? e.n : charById(e.c).name, s: e.s, tm: e.tm, v: e.v, p: e.p, e: e.e, po: e.po })).sort((a, b) => b.pt - a.pt) }); }
  /* 次の1戦へ：全員が押すか、20秒たつと始まる */
  nt.next = () => { const r = nt.room; if (!r) { open(); return; } if (!GP || r.phase === 'lobby') { lobby(); return; } nx = true; if (r.host) { r.me().ready = true; r.sync(); } else r.ready(true); resBar(); };
  function gpGate() { const r = nt.room; if (!r?.host || r.phase !== 'gp' || !GP || loading) return; const H = r.seats.filter(s => s?.on); if (H.length < 2 && performance.now() - hoT < 20000) return; const n = H.filter(s => s.ready).length; if (n && !nextT) nextT = performance.now() + 20000; if (n && (n >= H.length || performance.now() > nextT)) { if (H.length < 2) { GP = null; r.setPhase('lobby'); lobby(); note('相手がいなくなったので、部屋に戻りました', 5000); return; } nextRace(); } }

  /* ---- 結果と再戦 ---- */
  function resBar(t) { const e = $('rw'); if (!e) return; $('rw-sy').hidden = !nt.room; if (!nt.room) { e.textContent = t || WHY.lost; return; } const P = nt.room.host ? nt.room.pub() : nt.room.seats, n = P.filter(s => s?.on).length; const rd = P.filter(s => s?.on && s.ready).length; e.textContent = `部屋 ${nt.room.code.replace(/(...)(...)/, '$1 $2')}　${n}人が接続中${GP && GP.i < 4 && rd ? `　次へ進む準備 ${rd}/${n}` : ''}`; }
  nt.seat = () => nt.room ? nt.room.seat : mySeat; nt.again = () => { if (!nt.room) { open(); return; } const r = nt.room; lobby(); if (!r.host) r.ready(true); }; nt.resBar = resBar;
  nt.leave = () => { leave(); }; nt.open = open; nt.back = back; nt.join = join; nt.fix = () => { if (!race || !nt.live || race.state !== 'go') return; const k = race.player; if (k.finished || k.rescue > 0) return; if (nt.host) race.save(k); else nt.room.send({ t: 'fix' }); }; nt.lobby = lobby;
  nt.prof = () => nt.room?.setProf(A.prof());
  setInterval(() => { gate(); gpGate(); }, 250);

  /* 画面を離れている間もホストのレースを進める（許される端末だけ。止まったら子機が引き継ぐ） */
  let wk = null, wl = 0; try { wk = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),33)'], { type: 'text/javascript' }))); wk.onmessage = () => { const t = performance.now(); if (document.hidden && nt.live && nt.host) { const dt = Math.min(.24, (t - wl) / 1000); nt.tick(dt, false); A.events(); } wl = t; }; wk.onerror = () => { }; } catch { }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { hid = performance.now(); return; } const r = nt.room, t = performance.now(); if (!r || !nt.live || !r.host || t - hid < 4000) return; setTimeout(async () => { if (nt.room !== r || !nt.live || r.links.some(l => l && !l.dead && l.seen > t)) return; bar('部屋に戻っています', 1); if (!await r.demote()) bar(''); }, 2500); });
  addEventListener('pagehide', () => { nt.room?.close(true); });

  /* あいさつ：決まった言葉だけを送る */
  const last = []; function said(s, i) { const t = performance.now(); if (!SAY_[i] || t - (last[s] || -9e9) < 900) return; last[s] = t; nt.room.all({ t: 'say', s, i }); heard(s, i); }
  function heard(s, i) { if (!SAY_[i] || !nt.room?.seats[s]) return; const e = el('p'); const b = el('b', '', nameOf(s)); b.style.color = PC[s]; e.append(b, el('span', '', SAY_[i])); for (const q of ['lo-ca', 'rw-ca']) { const c = $(q), x = e.cloneNode(true); c.append(x); while (c.children.length > 3) c.firstChild.remove(); setTimeout(() => x.remove(), 8000); } snd.sfx('ui'); }
  nt.say = i => { const r = nt.room, t = performance.now(); if (!r || t - sayT < 900) return; sayT = t; if (r.host) said(r.seat, i); else r.send({ t: 'say', i }); };
  for (const q of ['lo-sy', 'rw-sy']) SAY_.forEach((t, i) => { const b = el('button', '', t); b.onclick = () => nt.say(i); $(q).append(b); });
  nt.people = () => people; nt.status = () => { const r = nt.room; if (!r || !r.code) return { s: 'idle' }; const n = r.seats.filter(Boolean).length; return { s: r.phase === 'lobby' ? 'room' : 'race', r: r.phase === 'lobby' && n < MAXP ? r.code : '', n }; }; nt.make = make;
  /* ---- ボタン ---- */
  nt.wire = onb => {
    onb('lo-mk', make); onb('lo-jo', () => { nm(); join($('lo-cd').value); }); $('lo-cd').addEventListener('input', e => { e.target.value = e.target.value.normalize('NFKC').replace(/\D/g, '').slice(0, 6); btn(); }); $('lo-cd').addEventListener('keydown', e => { if (e.key === 'Enter' && !$('lo-jo').disabled) $('lo-jo').click(); });
    onb('lo-x', () => { if (view === 'door') { const r = nt.room; nt.room = null; r?.close(); A.back(); } else { leave(); open(); } }, 'back'); onb('lo-go', () => { const r = nt.room; if (!r) return; if (r.host) launch(); else r.ready(!r.seats[r.seat]?.ready); }); onb('lo-ch', () => A.change()); onb('lo-fr', () => A.invite());
    onb('lo-sh', async () => { const t = text(); if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ text: t }); return; } catch (e) { if (e.name === 'AbortError') return; } } try { await navigator.clipboard.writeText(t); M('招待の文字をコピーしました。'); } catch { M(`番号 ${nt.room.code} を伝えてください。`); } });
  };
  nt._ = { get race() { return race; }, get gs() { return gs; }, get seats() { return seats; }, get view() { return view; }, get rid() { return rid; } }; return nt;
}

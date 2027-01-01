// 週の大会：全プレイヤーが同じコースで競うタイムアタック。記録は Firebase の無料枠に1人1件だけ置く
import { NET } from './netcfg.js';
import { COURSES } from './tracks.js';
import { ALL, VEHICLES, CLASSES, charById } from './data.js';
import { txt } from './net.js';
import { embEl } from './look.js';
import { checkAch } from './meta.js';
import { rng, fmtTime } from './util.js';

const WK = 6048e5, T0 = 3132e5 /* 1970年1月5日 月曜0時（日本時間） */, TOP = 100, int = (v, a, b) => Math.max(a, Math.min(b, Math.floor(+v) || 0));
/* 順位ごとの賞金。割合は参加者の数に対する順位 */
export const PRIZE = [[1, '1位', 20000], [2, '2位', 14000], [3, '3位', 10000], [10, '4〜10位', 6000]], PART = [[.1, '上位10%', 4000], [.3, '上位30%', 2500], [.6, '上位60%', 1500], [1, '完走した全員', 800]];
export const prize = (r, n) => (PRIZE.find(p => r <= p[0]) || PART.find(p => r <= Math.ceil(n * p[0])) || PART[3])[2];
export const weekOf = t => Math.floor((t - T0) / WK), weekAt = w => T0 + w * WK;
/* 週の番号だけで決まるので、どの端末でも同じ大会になる */
export function rule(w) { const n = COURSES.length, k = Math.floor(w / n), L = COURSES.map(c => c.id), r = rng(k * 97 + 13); for (let i = n - 1; i > 0; i--) { const j = r.int(i + 1);[L[i], L[j]] = [L[j], L[i]]; } const q = rng(w * 41 + 7); for (let i = 0; i < 4; i++) q(); return { w, c: L[w % n], cls: [1, 2, 2, 3][q.int(4)], rev: q() < .22 ? 1 : 0, mir: q() < .18 ? 1 : 0 }; }
/* 公開の場に出す名前なので、目立つ言葉は伏せる */
const NG = /死ね|しね|シネ|殺す|ころす|コロス|ころせ|きもい|キモい|キモイ|ばか|バカ|馬鹿|あほ|アホ|ちんこ|チンコ|まんこ|マンコ|うんこ|ウンコ|セックス|えっち|エロ|ガイジ|がいじ|fuck|shit|bitch|nigg|sex|penis|dick|cunt|rape/i; export const safeName = n => { const s = txt(n, 10).trim(); return !s || NG.test(s.normalize('NFKC').replace(/[\s._\-・]/g, '')) ? 'ドライバー' : s; };

export function Cup(A) {
  const C = window.__cup || NET.cup || {}, on = !!(C.url && C.key), { prog, saveP, store, snd } = A, el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const P = prog.cup ??= {}; P.m ??= {}; P.e ??= {}; P.got ??= {};
  let I = store.get('cup', null), tok = null, tokT = 0, skew = 0, cache = {}, busy = null; const now = () => Date.now() + skew, base = (C.url || '').replace(/\/+$/, ''), idp = C.idp || 'https://identitytoolkit.googleapis.com', stp = C.stp || 'https://securetoken.googleapis.com';
  const err = c => Object.assign(new Error(c), { code: c });
  async function req(u, o = {}) { const a = new AbortController(), t = setTimeout(() => a.abort(), 12000); let r, j = null; try { r = await fetch(u, { ...o, signal: a.signal, cache: 'no-store', referrerPolicy: 'strict-origin-when-cross-origin' }); try { j = await r.json(); } catch { } } catch { throw err('net'); } finally { clearTimeout(t); } if (!r.ok) throw Object.assign(err(r.status === 401 || r.status === 403 ? 'deny' : 'srv'), { st: r.status, why: j?.error?.message || j?.error || '' }); return j; }
  /* 名前もメールもいらない匿名の登録。本人の記録だけを書きかえられるようにするため */
  async function token() {
    if (tok && Date.now() < tokT) return tok; if (I?.rt) try { const j = await req(`${stp}/v1/token?key=${C.key}`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(I.rt) }); I = { uid: j.user_id, rt: j.refresh_token }; store.set('cup', I); tok = j.id_token; tokT = Date.now() + (+j.expires_in - 120) * 1000; return tok; } catch (e) { if (e.code === 'net' || e.st >= 500 || e.st === 429) throw e; }
    const j = await req(`${idp}/v1/accounts:signUp?key=${C.key}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"returnSecureToken":true}' }); I = { uid: j.localId, rt: j.refreshToken }; store.set('cup', I); tok = j.idToken; tokT = Date.now() + (+j.expiresIn - 120) * 1000; return tok;
  }
  /* 開発者の記録よりありえないほど速いものと、形の合わないものは数えない */
  const ok = (r, w) => r && typeof r === 'object' && Number.isFinite(r.t) && r.t >= floor(w) && r.t < 36e5, floor = w => { const q = rule(w), d = A.dev(q.c + 1); return d ? d * 780 * CLASSES[1].mul / CLASSES[q.cls].mul : 3e4; };
  const fix = (u, r) => ({ u, n: safeName(r.n), l: int(r.l, 1, 9999), c: charById(txt(r.c, 12)).id, v: VEHICLES.some(v => v.id === r.v) ? r.v : 'tsubame', e: txt(r.e, 12), t: Math.round(r.t), at: +r.at || 0 }), sort = (j, w) => Object.entries(j || {}).filter(([, r]) => ok(r, w)).map(([u, r]) => fix(u, r)).sort((a, b) => a.t - b.t || a.at - b.at);
  const path = w => `${base}/cup/w${w}`;
  async function board(w, force) { const c = cache[w]; if (c && !force && Date.now() - c.at < 30000) return c; await A.ready(); const [a, s] = await Promise.all([req(`${path(w)}.json?orderBy=%22t%22&limitToFirst=${TOP}`), req(`${path(w)}.json?shallow=true`)]), L = sort(a, w), n = Math.max(L.length, Object.keys(s || {}).length), me = I?.uid; let r = L.findIndex(x => x.u === me) + 1, mine = r ? L[r - 1] : null; if (!r && me && s?.[me]) { mine = await req(`${path(w)}/${me}.json`); if (ok(mine, w)) { mine = fix(me, mine); const q = sort(await req(`${path(w)}.json?orderBy=%22t%22&endAt=${mine.t}&limitToFirst=3000`), w); r = q.findIndex(x => x.u === me) + 1 || q.length + 1; } else mine = null; } return cache[w] = { at: Date.now(), L, n, r, mine }; }
  /* 送信。失敗しても端末に残し、次に開いたときに送り直す */
  async function send(w) {
    const e = P.e[w]; if (!e || e.ok) return true; if (weekOf(now()) !== w) return false; const body = { n: safeName(prog.name || charById(e.c).name), l: A.lv(), c: e.c, v: e.v, e: prog.emb || '', t: Math.round(e.t * 1000), w, at: { '.sv': 'timestamp' } };
    const put = async () => req(`${path(w)}/${I.uid}.json?auth=${await token()}`, { method: 'PUT', body: JSON.stringify(body) }); await token(); try { const j = await put(); if (+j?.at) skew = j.at - Date.now(); } catch (x) { if (x.code !== 'deny') throw x; /* もう速い記録があるなら、それでよい */ const o = await req(`${path(w)}/${I.uid}.json`).catch(() => null); if (!(o && o.t <= body.t)) throw x; } e.ok = 1; saveP(); delete cache[w]; return true;
  }
  const flush = () => busy ||= Promise.resolve().then(async () => { try { for (const w in P.e) if (!P.e[w].ok && +w === weekOf(now())) await send(+w); } finally { busy = null; } });
  /* 終わった大会の賞金を、1回だけ受け取る */
  async function claim() { const c = weekOf(now()), O = []; for (const k of Object.keys(P.e)) { const w = +k; if (w >= c || P.got[w] !== undefined) continue; if (!P.e[w].ok) { P.got[w] = 0; continue; } if (now() - weekAt(w + 1) < 12e4) continue; const b = await board(w, true); if (!b.r) { P.got[w] = 0; saveP(); continue; } const y = prize(b.r, b.n); P.got[w] = b.r; if (b.r < 4) P.m[b.r] = (P.m[b.r] || 0) + 1; P.best = Math.min(P.best || 1e9, b.r); prog.wal += y; const a = checkAch(prog); saveP(); O.push({ w, r: b.r, n: b.n, y, a }); } for (const k of Object.keys(P.e)) if (+k < c - 8) { delete P.e[k]; delete P.got[k]; } saveP(); return O; }

  /* ---- 画面 ---- */
  const WHY = { net: '通信できませんでした。つながる場所で、もう一度お試しください。', deny: '記録を受け付けてもらえませんでした。ページを読み込み直してから、もう一度お試しください。', srv: '大会のサーバーが混み合っています。時間をおいてお試しください。' };
  const left = w => { const m = Math.max(0, Math.floor((weekAt(w + 1) - now()) / 6e4)), d = Math.floor(m / 1440), h = Math.floor(m / 60) % 24; return d ? `あと${d}日${h}時間` : h ? `あと${h}時間${m % 60}分` : `あと${m}分`; }, cname = q => `${COURSES.find(c => c.id === q.c).name}${q.rev ? '・逆走' : ''}${q.mir ? '・ミラー' : ''}`, day = t => { const d = new Date(t + 324e5); return `${d.getUTCMonth() + 1}/${d.getUTCDate()}`; };
  function card(w, go) { const q = rule(w), d = el('div', 'cu_'), p = el('span'), x = el('div'); p.style.backgroundImage = `url(img/${q.c}.webp)`; x.append(el('small', '', go ? `${day(weekAt(w))}〜${day(weekAt(w + 1) - 1)}　${left(w)}` : `${day(weekAt(w))}〜${day(weekAt(w + 1) - 1)}　終了`), el('b', '', cname(q)), el('span', '', `${CLASSES[q.cls].name}・3周の合計タイム`)); d.append(p, x); return d; }
  function row(r, i, me) { const d = el('div', 'cr_' + (i < 4 ? ' g' + i : '') + (me ? ' me' : '')), x = el('div'), n = el('b'), E = embEl(r.e, 17); if (E) n.append(E); n.append(r.n); x.append(n, el('span', '', `Lv${r.l}　${charById(r.c).name}・${VEHICLES.find(v => v.id === r.v).name}`)); d.append(el('em', '', i), A.face(r.c), x, el('strong', '', fmtTime(r.t / 1000))); return d; }
  function list(B, w, cur) { const M = el('p', 'lead', '順位を読み込んでいます。'), D = el('div', 'cl_'); B.append(M, D); (async () => { if (cur) await flush().catch(() => { }); return board(w); })().then(b => { if (!D.isConnected) return; const un = cur && P.e[w] && !P.e[w].ok; M.textContent = b.r ? `あなたは ${b.r}位 / ${b.n}人（${fmtTime(b.mine.t / 1000)}）　賞金の見込み ${prize(b.r, b.n).toLocaleString()}コイン` : b.n ? `参加 ${b.n}人${un ? '　あなたの記録はまだ送れていません' : ''}` : cur ? 'まだ誰も走っていません。最初の1人になれます。' : 'この週の記録はありません。'; if (!cur && b.r) M.textContent = `あなたは ${b.r}位 / ${b.n}人`; b.L.forEach((r, i) => D.append(row(r, i + 1, r.u === I?.uid))); if (b.r > b.L.length && b.mine) D.append(el('p', 'nt', '…'), row(b.mine, b.r, true)); }).catch(e => { if (D.isConnected) { M.textContent = WHY[e.code] || WHY.srv; D.append(btn('もう一度読み込む', () => open(cur ? 0 : 1), 'btn pale')); } }); }
  const btn = (t, f, c = 'btn') => { const b = el('button', c, t); b.onclick = () => { snd.sfx('ok'); f(); }; return b; };
  function open(k = 0) {
    const w = weekOf(now()); A.sheet('週の大会', [['今週', B => { const e = P.e[w]; B.append(card(w, true), btn(e ? 'もう一度走る' : '大会に出る', () => enter(w))); list(B, w, true); }], ['先週', B => { B.append(card(w - 1, false)); list(B, w - 1, false); }],
      ['賞金とルール', B => { B.append(el('p', 'lead', '毎週月曜の0時（日本時間）に新しい大会が始まります。終わったあとにゲームを開くと、順位に応じた賞金を受け取れます。')); const T = el('div', 'cp_'); for (const [, n, y] of [...PRIZE, ...PART]) { const d = el('div'); d.append(el('span', '', n), el('b', '', y.toLocaleString() + 'コイン')); T.append(d); } B.append(T, el('p', 'nt', '1位から3位には、名前の横につけられる大会のエンブレムも贈られます。何度でも走れて、いちばん速い記録だけが残ります。パーツの性能と風の影響はなく、全員が同じ条件です。')); B.append(el('p', 'nt', '順位表には、ニックネーム、レベル、使ったキャラとマシン、エンブレム、記録が載り、ゲームを開いた全員が見られます。')); if (P.e[w]?.ok) { let s = 0; const b = btn('今週の自分の記録を消す', () => { if (!s) { s = 1; b.textContent = 'もう一度押すと、順位表から消します'; return; } b.disabled = true; token().then(t => req(`${path(w)}/${I.uid}.json?auth=${t}`, { method: 'DELETE' })).then(() => { delete P.e[w]; delete cache[w]; saveP(); open(0); }).catch(e => { b.disabled = false; b.textContent = WHY[e.code] || WHY.srv; }); }, 'btn pale'); B.append(b); } }]], k);
  }
  function enter(w) { if (P.agree) { A.start(rule(w)); return; } A.sheet('週の大会', [['', B => { B.append(el('p', 'lead', '記録は全プレイヤーが見られる順位表に載ります。'), el('p', 'nt', `載るもの：ニックネーム「${safeName(prog.name || 'ドライバー')}」、レベル、使ったキャラとマシン、エンブレム、記録。本名や学校名など、本人が分かる名前は使わないでください。名前は「プロフィール」で変えられます。`), btn('この内容で出場する', () => { P.agree = 1; saveP(); A.start(rule(w)); }), btn('戻る', () => open(0), 'btn pale')); }]]); }
  /* 走り終えたとき。結果の画面に出す文を say に渡す */
  async function done(w, t, c, v, say) { const e = P.e[w], nw = !e || t < e.t; if (nw) { P.e[w] = { t, c, v, at: Date.now() }; saveP(); } if (weekOf(now()) !== w) { say('走っている間に大会が終わりました。この記録は順位に入りません。'); return; } const h = nw ? e ? `大会の自己記録を${(e.t - t).toFixed(3)}秒更新` : '大会に初めて記録' : `大会の自己記録 ${fmtTime(e.t)} まで ${(t - e.t).toFixed(3)}秒`; say(h + '　送信しています'); try { await flush(); const b = await board(w, true); say(`${h}　現在${b.r || '--'}位 / ${b.n}人`); } catch (x) { say(`${h}　まだ送れていません。次に「週の大会」を開いたときに送ります`); } }
  /* タイトルを開いたとき：送り残しと賞金を確かめる */
  async function boot() { if (!on) return; try { await flush(); } catch { } try { const O = await claim(); if (O.length) A.idle(() => { snd.sfx('win'); A.sheet('大会の結果', [['', B => { for (const o of O) { const d = el('div', 'cw_' + (o.r < 4 ? ' g' + o.r : '')); d.append(el('small', '', cname(rule(o.w))), el('b', '', `${o.r}位`), el('span', '', `${o.n}人中`), el('strong', '', `+${o.y.toLocaleString()}コイン`)); B.append(d); if (o.r < 4) B.append(el('p', 'lead', `大会の${['金', '銀', '銅'][o.r - 1]}エンブレムを獲得しました。「プロフィール」の「見た目」で選べます。`)); for (const a of o.a) B.append(el('p', 'lead', `実績「${a}」を達成`)); } B.append(btn('今週の大会を見る', () => open(0))); }]]); }); } catch { } }
  const tile = () => { const w = weekOf(now()), q = rule(w), e = P.e[w]; return { c: q.c, a: `週の大会　${left(w)}`, b: cname(q), s: e ? fmtTime(e.t) : '出場する' }; };
  return { on, open, done, boot, tile, flush, claim, board, _: { P, get I() { return I; }, send, rule, set skew(v) { skew = v; cache = {}; }, get now() { return now(); } } };
}

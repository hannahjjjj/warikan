// 한 줄 메모를 지출로 바꾸는 규칙. AI를 쓰지 않고 폰 안에서만 계산함
const KIND = [
  ['교통', /택시|버스|지하철|전철|기차|신칸센|스이카|suica|파스모|icoca|이코카|jr|교통|공항철도|하루카|라피트|스카이라이너|렌트|주유|주차|톨비|항공|비행기|페리/i],
  ['숙소', /호텔|숙소|료칸|에어비앤비|게스트하우스|숙박|민박|캡슐/],
  ['관광', /입장|티켓|관람|유니버설|usj|디즈니|박물관|미술관|전망대|타워|스카이트리|온천|투어|체험|수족관|동물원|신사|유람선|놀이|패스/i],
  ['쇼핑', /쇼핑|돈키|드럭|약국|마츠모토|기념품|선물|유니클로|gu|백화점|옷|신발|화장품|굿즈|무인양품|다이소|면세|돈돈|로프트/i],
  ['식비', /라멘|라면|우동|소바|초밥|스시|규동|돈까스|돈카츠|카레|야키|이자카야|맥주|술|사케|하이볼|커피|카페|편의점|세븐|로손|패밀리마트|패미마|점심|저녁|아침|밥|식|디저트|빵|간식|음료|물|타코|오코노미|텐동|텐푸라|샤브|스키야키|장어|회|맥도날드|아이스크림|마트/],
];
const MARK = '\u0001';
const pad = n => String(n).padStart(2, '0');
const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const n = s => Number(String(s).replace(/,/g, ''));

// "1만 2천엔", "만5000엔", "4,200엔", "¥4200" -> 표시 토큰
function amounts(s) {
  s = s.replace(/[¥￥]\s*(\d[\d,]*)/g, (_, a) => ` ${MARK}A${n(a)}|JPY `).replace(/₩\s*(\d[\d,]*)/g, (_, a) => ` ${MARK}A${n(a)}|KRW `);
  s = s.replace(/(?:(\d+(?:\.\d+)?)?\s*만)?\s*(?:(\d+)?\s*천)?\s*(?:(\d+)?\s*백)?\s*(\d[\d,]*)?\s*(엔화|엔|원|円|yen\b|jpy\b|krw\b)(?!샤)/gi, function (m, a, b, c, d, u, at, all) {
    const lead = m.match(/^\s*/)[0], body = m.slice(lead.length), prev = lead ? ' ' : all[at - 1] || ' ';
    const head = body.match(/^[만천백]/);
    // "인천 500원"의 천은 숫자가 아님. "공원", "병원"의 원도 숫자가 아님
    if (head && /[가-힣A-Za-z]/.test(prev)) { if (!d || /[만천백]/.test(body.slice(1))) return m; return lead + head[0] + ` ${MARK}A${n(d)}|${/원|krw/i.test(u) ? 'KRW' : 'JPY'} `; }
    const has = /만/.test(body) * (a ? +a : 1) * 10000 + /천/.test(body) * (b ? +b : 1) * 1000 + /백/.test(body) * (c ? +c : 1) * 100 + (d ? n(d) : 0);
    return has ? ` ${MARK}A${has}|${/원|krw/i.test(u) ? 'KRW' : 'JPY'} ` : m;
  });
  return s;
}
function dates(s, now) {
  const rel = k => { const d = new Date(now); d.setDate(d.getDate() - k); return ` ${MARK}D${iso(d)} `; };
  const md = (m, d) => { let y = now.getFullYear(), x = new Date(y, m - 1, d); if (x - now > 183 * 864e5) x = new Date(--y, m - 1, d); else if (now - x > 183 * 864e5) x = new Date(++y, m - 1, d); return ` ${MARK}D${iso(x)} `; };
  return s.replace(/(\d{1,2})\s*월\s*(\d{1,2})\s*일(?:에|날)?/g, (_, a, b) => md(+a, +b))
    .replace(/(^|\s)(1[0-2]|[1-9])\/(3[01]|[12]\d|[1-9])(?=\s|$)/g, (_, p, a, b) => p + md(+a, +b))
    .replace(/(^|\s)(?:그저께|그제|엊그제)(?:에)?(?=\s|$)/g, () => rel(2)).replace(/(^|\s)어제(?:는|에)?(?=\s|$)/g, () => rel(1)).replace(/(^|\s)오늘(?:은|에)?(?=\s|$)/g, () => rel(0));
}
// 이름은 "박자영"과 "자영" 둘 다 알아들음. 같은 이름이 둘이면 성까지 적어야 함
function aliases(members, me) {
  const a = {}, dup = {};
  for (const m of members) { a[m.name] = m.id; }
  for (const m of members) if (/^[가-힣]{3}$/.test(m.name)) { const g = m.name.slice(1); if (a[g] && a[g] !== m.id) dup[g] = 1; else a[g] = m.id; }
  for (const g in dup) if (!members.some(m => m.name === g)) delete a[g];
  for (const w of ['나', '내', '저', '제']) if (!a[w]) a[w] = me;
  return Object.entries(a).sort((x, y) => y[0].length - x[0].length);
}
const PART = '(이랑|랑|하고|이가|님이|님|이는|이도|이만|씨가|씨|와|과|이|가|은|는|도|만|거|꺼|것|몫|의|네)?(만|은|는)?';

export function parse(text, { members, me, now = new Date() }) {
  const names = aliases(members, me), all = members.map(m => m.id), out = [], lost = [];
  let s = dates(amounts(text), now), day = iso(now), cur = null;
  const isName = w => { for (const [k, id] of names) if (w.startsWith(k)) { const r = w.slice(k.length).match(new RegExp('^' + PART + '$')); if (r) return { id, p: (r[1] || '') + (r[2] || ''), w }; } };
  const blank = () => ({ t: [], amt: 0, cur: 'JPY', by: null, cand: null, out: [], only: null, per: 1, g: [], pay: 'cash', date: null });
  const done = c => {
    if (c.cand) c.by = c.by || c.cand;
    if (c.g.length) { if (c.g.some(x => /만$/.test(x.p))) c.only = c.g.map(x => x.id); else c.t.push(...c.g.map(x => x.w)); }
    const title = c.t.join(' ').replace(/(에서|으로|은|는|을|를)$/, (m, _, i) => i > 1 ? '' : m).trim();
    if (!c.amt) { if (title) lost.push(title); return; }
    const w = (c.only || all).filter(i => !c.out.includes(i));
    const f = w.length ? w : all, tt = title || '지출';
    out.push({ title: tt.slice(0, 60), amt: c.amt * (c.per ? 1 : f.length), cur: c.cur, by: c.by || c.pay, for: [...new Set(f)], cat: (KIND.find(k => k[1].test(tt)) || ['기타'])[0], date: c.date || day });
  };
  // 쉼표와 줄바꿈으로 나누되, 금액 없이 "민수가 냈어"만 있으면 앞 지출에 붙임
  for (const line of s.split(/\n|,|;|，|、|그리고/)) {
    const w = line.replace(/[.!~()]+(?=\s|$)/g, ' ').split(/\s+/).filter(Boolean); if (!w.length) continue;
    const hasAmt = w.some(x => x.startsWith(MARK + 'A')) || w.some(x => /^\d{3,}$/.test(x));
    if (hasAmt || !cur) { if (cur && cur.amt) { done(cur); cur = null; } cur = cur || blank(); }
    const left = i => w.slice(i + 1).some(x => x.startsWith(MARK + 'A'));
    for (let i = 0; i < w.length; i++) {
      let x = w[i], m;
      if (x.startsWith(MARK + 'D')) { if (cur.amt && left(i)) { done(cur); cur = blank(); } day = x.slice(2); cur.date = day; continue; }
      if (x.startsWith(MARK + 'A')) { if (cur.amt) { done(cur); cur = blank(); } [cur.amt, cur.cur] = [Number(x.slice(2).split('|')[0]), x.split('|')[1]]; continue; }
      if (/^\d{3,}$/.test(x) && !cur.amt && !left(i)) { cur.amt = +x; continue; }
      if (/^(1?인당|일인당|한명당|각자|각각)$/.test(x)) { cur.per = 0; continue; }
      if (/^\d+(명이서|명이|명|인분)$/.test(x) && cur.t.length) continue;
      if ((m = isName(x))) {
        const next = w[i + 1] || '';
        if (/^(이|가|이가|님이|씨가)$/.test(m.p) || (/^(내|제)가$/.test(x))) { cur.cand = m.id; if (/^(내|제)가$/.test(x)) cur.mine = 1; }
        else if (/(거|꺼|것|몫)/.test(m.p)) cur.only = [...cur.g.splice(0).map(y => y.id), m.id];
        else if (/만$/.test(m.p)) cur.only = [...cur.g.splice(0).map(y => y.id), m.id];
        else if (/^(거|꺼|것|몫)$/.test(next)) { cur.only = [...cur.g.splice(0).map(y => y.id), m.id]; i++; }
        else cur.g.push(m);
        continue;
      }
      const ids = () => cur.g.splice(0).map(y => y.id);
      if (/^(빼고|빼곤|제외|제외하고|빼|빼면|말고|없이)$/.test(x) && (cur.g.length || cur.cand)) { cur.out.push(...ids()); if (cur.cand) { cur.out.push(cur.cand); cur.cand = null; } continue; }
      if (/^(둘이|둘이서|셋이|셋이서|넷이|넷이서|끼리|같이)$/.test(x) && cur.g.length) { const g = ids(), k = { 둘: 2, 셋: 3, 넷: 4 }[x[0]] || 0; if (g.length < k && !g.includes(me) || x === '같이') g.push(me); cur.only = g; continue; }
      if (/^(냈|낸|내줌|내줬|결제|계산|샀|사줌|사줬|쐈|쏨|긁|지불|대신|냄)/.test(x)) { if (cur.cand || cur.g.length) { const g = ids(); const p = cur.cand || g.pop(); if (!(cur.mine && p === me)) cur.by = p; cur.cand = null; cur.mine = 0; for (const q of g) cur.out.length; } continue; }
      if (/^(개인돈|개인|사비|사비로|개인돈으로|돈으로|돈)$/.test(x)) { const g = ids(); cur.by = cur.cand || g.pop() || (x === '돈' || x === '돈으로' ? null : me); cur.cand = null; cur.mine = 0; continue; }
      if (/^공금(으로|에서)?$/.test(x)) continue;
      if (/^(공금|법인|체크|신용|트래블|트래블로그|트래블월렛)?카드(로|결제)?$/.test(x)) { if (cur.g.length) { cur.by = ids().pop(); } else cur.pay = 'card'; continue; }
      if (/^현금(으로|결제)?$/.test(x)) { cur.pay = 'cash'; continue; }
      if (/^(전원|다같이|다|다같이서|모두|전부|같이|우리|씀|썼어|썼음|썼다|나왔어|나옴|들었어|정도|했어|함|요|줬어|에서|으로)$/.test(x)) continue;
      if (cur.amt && left(i)) { done(cur); cur = blank(); }
      cur.t.push(x);
    }
    if (cur.mine && cur.cand === me) { cur.cand = null; cur.mine = 0; }
  }
  if (cur) done(cur);
  return { entries: out, lost };
}
export const isQuestion = t => !/\d{3}/.test(t) && /얼마|남았|남은|총액|합계|\?$/.test(t);

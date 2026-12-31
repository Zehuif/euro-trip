// 中文导览：首页、出发前须知、各国景点与美食、常用语。内容在 zh/data/，朗读在 zh/speak.js。
import { ROUTE, DAY_CITY, PREP, PHRASES } from './data/general.js';
import { ES } from './data/es.js';
import { FR } from './data/fr.js';
import { CH } from './data/ch.js';
import { IT } from './data/it.js';
import { GR } from './data/gr.js';
import { PT } from './data/pt.js';
import { MARKETS, marketURL } from '../js/data/markets.js';
import { DAYS } from '../js/data/days.js';
import { routeURL } from '../js/lib/geo.js';
import { isTried, setTried, countTried } from '../js/features/tried.js';
import { speak, stop, togglePause, onChange, canSpeak, hasVoice, getPref, setPref } from './speak.js';

const COUNTRIES = {es:ES, fr:FR, ch:CH, it:IT, gr:GR, pt:PT};   // 有详细内容的国家（zh/data/<id>.js）
// 每个国家（或城市）给当地人看的语言：lang 声音、langZh 中文名、want “我要这个”
const langOf = (c, city) => ({lang:city?.lang || c.lang || 'es-ES', langZh:city?.langZh || c.langZh || '西班牙语', want:city?.want || c.want || 'Quiero esto, por favor.'});
const $ = id => document.getElementById(id);

/* ---------- 超市和购物（数据和西班牙语网站共用：js/data/markets.js） ---------- */
const SHOP_CITIES = {es:[['madrid', '马德里'], ['barcelona', '巴塞罗那']], fr:[['paris', '巴黎']], ch:[['zurich', '苏黎世'], ['lucerna', '卢塞恩'], ['chur', '库尔']],
  it:[['milan', '米兰'], ['venecia', '威尼斯'], ['florencia', '佛罗伦萨'], ['roma', '罗马']], gr:[['atenas', '雅典']], pt:[['lisboa', '里斯本']]};
const shopHTML = id => (SHOP_CITIES[id] || []).map(([k, zh]) => { const m = MARKETS[k]; return `<div class="shop"><h3>${zh}</h3><ul>${m.list.map(x =>
    `<li><b>${esc(x.zh || x.n)}</b>${x.asia ? ' <span class="tag">亚洲超市</span>' : ''}<a class="lnk" href="${marketURL(x, k)}" target="_blank" rel="noopener">📍 ${x.ll || x.q && !/^(Coop|Migros)$/.test(x.q) ? '在谷歌地图看' : '在谷歌地图找最近的'}</a></li>`).join('')}</ul>
    ${m.shop.zh ? `<p><b>🛍️ 购物：</b>${m.shop.zh}</p>` : ''}</div>`; }).join('');
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const main = $('main');

/* ---------- Cui 的单独路线：紫色、默认收起，记住打开/收起（和西班牙语网站同一个设置） ---------- */
const CUI_OPEN = 'eurotrip2027-cui-open';
const cuiOpen = () => { try { return localStorage.getItem(CUI_OPEN) === '1'; } catch(e){ return false; } };
const cuiHTML = ci => (ci.cui || []).map(x => { const d = DAYS.find(y => y.n === x.n && y.m === x.m), c = d && d.cui;
  return `<details class="cui"${cuiOpen() ? ' open' : ''}><summary>👤 Cui 的单独路线（点击展开）· ${x.t}</summary><ul>${x.items.map(([h, t]) => `<li><b>${h}</b> ${t}</li>`).join('')}</ul>
    ${c ? `<a class="lnk cuigm" href="${routeURL(c.route, c.city)}" target="_blank" rel="noopener">📍 在谷歌地图看 Cui 的路线</a>` : ''}</details>`; }).join('');
document.addEventListener('toggle', e => { if(e.target.matches && e.target.matches('details.cui')) try { localStorage.setItem(CUI_OPEN, e.target.open ? '1' : '0'); } catch(er){} }, true);

/* ---------- 今天 ---------- */
const pad = n => String(n).padStart(2, '0');
const today = (() => { const q = new URLSearchParams(location.search).get('hoy'); const d = q ? new Date(q + 'T12:00') : new Date(); return d; })();
const todayISO = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
const zhDate = d => `${d.getMonth() + 1}月${d.getDate()}日`;
const START = new Date('2027-01-09T00:00');

/* ---------- 目录 ---------- */
const TABS = [['home', '首页'], ['prep', '出发前'], ...ROUTE.filter(r => !r.go).map(r => [r.id, r.zh]), ['phrases', '常用语']];
function renderTabs(cur){
  $('tabs').innerHTML = TABS.map(([id, t]) => `<a href="#${id}" ${id === cur ? 'aria-current="page"' : ''}>${t}</a>`).join('');
  $('tabs').querySelector('[aria-current]')?.scrollIntoView({inline:'center', block:'nearest'});
}

/* ---------- 按钮 ---------- */
// data-say: 朗读这个元素里标了 data-read 的文字
const sayBtn = (key, label = '🔊 听介绍') => canSpeak ? `<button type="button" class="say" data-say="${key}">${label}</button>` : '';
const showBtn = (text, lang = 'es-ES', label = '🗣 给当地人看') => `<button type="button" class="show" data-show="${esc(text)}" data-lang="${lang}">${label}</button>`;
const mapsURL = q => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);
const claudeURL = q => 'https://claude.ai/new?q=' + encodeURIComponent(q);
const baikeURL = w => 'https://baike.baidu.com/item/' + encodeURIComponent(w);

/* ---------- 首页 ---------- */
function home(){
  const dc = DAY_CITY[todayISO];
  const days = Math.ceil((START - today) / 864e5);
  let card;
  if(dc){
    const c = COUNTRIES[dc[0]], r = ROUTE.find(x => x.id === dc[0]);
    const pls = c ? todayPlaces(c) : [];
    card = `<section class="today"><small>今天 · ${zhDate(today)}</small><h2>${r.flag} ${esc(dc[1])}</h2>
      ${pls.length ? `<ul>${pls.map(p => `<li><a href="#${c.id}/${p.id}">${esc(p.zh)}</a></li>`).join('')}</ul>` : ''}
      <a class="btn" href="#${dc[0]}">打开${esc(r.zh)}导览 →</a></section>`;
  } else if(days > 0){
    card = `<section class="today"><small>2027年1月9日出发</small><h2>还有 ${days} 天</h2><p>先看看“出发前”，准备好衣服、药和充电宝。</p><a class="btn" href="#prep">出发前须知 →</a></section>`;
  } else card = `<section class="today"><h2>欢迎回家！</h2><p>希望这趟旅程留下满满的回忆。</p></section>`;
  main.innerHTML = `<section class="hero"><small>2027年1月9日 – 2月10日 · 6个国家</small><h1>欧洲家庭之旅</h1>
      <p>一路向南，再回到马德里。每个景点都有介绍、必看、小贴士，以及和广州、和智利的故事。点 🔊 可以用手机读给你听。</p></section>
    ${card}
    <h2 class="sec">路线</h2>
    <div class="route">${ROUTE.map((r, i) => `<a class="stop" href="#${r.go || r.id}"><span class="n">${i + 1}</span>
      <span><b>${r.flag} ${r.zh}</b><small>${r.dates} · ${r.cities}</small></span></a>`).join('')}</div>
    <div class="two"><a class="big" href="#prep">🧳 出发前须知</a><a class="big" href="#phrases">💬 常用语</a></div>
    <section class="note">${sayBtn('help', '🔊 怎么用这份导览')}<p data-read>怎么用这份导览：上面的目录可以选国家。每个景点点一下就会打开详细介绍；点“听介绍”，手机会用中文读出来。点“给当地人看”，会用大字显示当地语言的名字，给司机或路人看就可以。想知道更多，可以点“问AI”，把问题交给人工智能回答。</p></section>`;
}
const todayPlaces = c => {
  const md = zhDate(today);
  const list = c.places.filter(p => p.day.includes(md));
  return list.length ? list : (todayISO >= '2027-02-08' && todayISO <= '2027-02-10' ? c.places.filter(p => p.city === 'madrid2') : []);
};

/* ---------- 出发前 ---------- */
function prep(){
  main.innerHTML = `<section class="hero sm"><small>出发前须知</small><h1>准备好了吗？</h1><p>钱、安全、天气和生活上的小事，出发前看一遍，路上随时可以再查。</p></section>
    ${PREP.map((g, i) => `<section class="card" data-block="prep${i}"><div class="chead"><h2>${g.zh}</h2>${sayBtn('prep' + i, '🔊 听')}</div>
      <dl>${g.items.map(([t, d]) => `<div><dt data-read>${t}</dt><dd data-read>${d}</dd></div>`).join('')}</dl></section>`).join('')}`;
}

/* ---------- 常用语 ---------- */
function phrases(){
  main.innerHTML = `<section class="hero sm"><small>常用语</small><h1>一句当地话，笑容就来了</h1><p>点 🔊 听当地人怎么说；点“给对方看”，用大字显示给对方。汉字发音只是大概。</p></section>
    ${PHRASES.map(l => `<section class="card"><div class="chead"><h2>${l.zh}</h2><small>${l.where}</small></div>
      ${hasVoice(l.lang) || !canSpeak ? '' : `<p class="warn">这部手机没有${l.zh}的声音，只能看字。</p>`}
      <ul class="phr">${l.list.map(([zh, loc, pr]) => `<li><span class="pz">${zh}</span><span class="ploc"><b>${esc(loc)}</b><small>${pr}</small></span>
        <span class="pb">${canSpeak ? `<button type="button" class="say sm" data-speak="${esc(loc)}" data-lang="${l.lang}" aria-label="听">🔊</button>` : ''}${showBtn(loc, l.lang, '👀')}</span></li>`).join('')}</ul></section>`).join('')}`;
}

/* ---------- 国家 ---------- */
function placeHTML(c, p){
  const city = c.cities.find(x => x.id === p.city), L = langOf(c, city), loc = p.loc || p.es;
  return `<details class="pl" id="${c.id}-${p.id}" data-block="${c.id}-${p.id}">
    <summary><img src="${p.img}" alt="" width="480" height="320" loading="lazy" decoding="async"><span class="pt"><small>${city.zh} · ${p.day}</small><b data-read>${p.zh}</b><span class="py">${p.py}</span><span class="es">${esc(loc)}</span>${p.loc && p.loc !== p.es ? `<span class="sp">${esc(p.es)}</span>` : ''}</span></summary>
    <div class="pbody">
      <div class="acts">${sayBtn(c.id + '-' + p.id)}${showBtn(loc, L.lang)}<a class="lnk" href="${mapsURL(p.maps)}" target="_blank" rel="noopener">📍 地图</a></div>
      <h4>这是什么</h4><p data-read>${p.what}</p>
      <h4 data-read>必看</h4><ul class="see">${p.see.map(s => `<li data-read>${s}</li>`).join('')}</ul>
      <h4 data-read>小贴士</h4><ul class="tips">${p.tips.map(s => `<li data-read>${s}</li>`).join('')}</ul>
      <h4 data-read>过来人经验</h4><p data-read>${p.said}</p>
      <h4 data-read>小故事</h4><p data-read>${p.story}</p>
      <div class="link gz"><h4 data-read>与广州 · 中国</h4><p data-read>${p.gz}</p></div>
      <div class="link cl"><h4 data-read>与智利</h4><p data-read>${p.cl}</p></div>
      <details class="more" data-block="${c.id}-${p.id}-more"><summary>📖 展开更多 · 深入了解</summary><p data-read>${p.more}</p>${sayBtn(c.id + '-' + p.id + '-more', '🔊 听这一段')}</details>
      <div class="ask"><h4>还想知道更多？</h4><p>可以问人工智能（AI），下面的问题已经写好了：</p><q>${esc(p.ask)}</q>
        <div class="acts"><a class="lnk" href="${claudeURL(p.ask)}" target="_blank" rel="noopener">🤖 问 AI</a><button type="button" class="lnk" data-copy="${esc(p.ask)}">📋 复制问题</button><a class="lnk" href="${baikeURL(p.baike)}" target="_blank" rel="noopener">📚 百度百科</a></div></div>
    </div></details>`;
}
// 吃过就打勾：存在这个浏览器里（和西班牙语网站的 Comer 同一个地方，键名前面加 zh:）
const triedKey = (c, f) => `zh:${c.id}:${f.id}`;
const triedLine = c => `必尝美食，吃过就打勾 · 已尝 <b>${countTried(c.food.map(f => triedKey(c, f)))}</b> / ${c.food.length}`;
const foodHTML = (c, f) => { const L = langOf(c, f), loc = f.loc || f.es, t = isTried(triedKey(c, f)); return `<article class="dish${t ? ' done' : ''}">${f.img ? `<img src="${f.img}" alt="" width="480" height="360" loading="lazy" decoding="async">` : `<div class="noimg" aria-hidden="true">${f.emo || '🍽'}</div>`}<label class="tried"><input type="checkbox" data-tried="${c.id}:${f.id}" ${t ? 'checked' : ''}> 吃过了 ✓</label><div class="dt" data-block="food-${c.id}-${f.id}">
    <b data-read>${f.zh}</b><span class="py">${f.py}</span><span class="es">${esc(loc)}</span>${f.loc && f.loc !== f.es ? `<span class="sp">${esc(f.es)}</span>` : ''}
    <p data-read>${f.d}</p><p class="gzs" data-read>${f.gz}</p><p class="tip"><b>小贴士：</b><span data-read>${f.tip}</span></p><p class="where">📍 ${esc(f.where)}</p>
    <div class="acts">${sayBtn(`food-${c.id}-${f.id}`, '🔊')}${showBtn(loc + '\n\n' + L.want, L.lang, '🗣 给服务员看')}</div></div></article>`; };

function country(id){
  const c = COUNTRIES[id];
  const r = ROUTE.find(x => x.id === id);
  main.innerHTML = `<section class="hero"><small>${r.flag} ${c.dates}</small><h1>${c.zh}</h1><p class="py">${c.py} · ${c.es}</p><p data-read>${c.intro}</p>
      <div class="acts">${sayBtn('intro-' + id, '🔊 听这个国家的介绍')}</div>
      <div class="pair" data-block="intro-${id}"><div class="link cl"><h4 data-read>与智利</h4><p data-read>${c.cl}</p></div><div class="link gz"><h4 data-read>与广州 · 中国</h4><p data-read>${c.gz}</p></div></div></section>
    <nav class="jump"><a href="#${id}/places">🏛 景点</a><a href="#${id}/food">🍽 美食</a><a href="#${id}/shop">🛒 超市购物</a><a href="#${id}/must">⭐ 必做</a><a href="#${id}/stay">🏨 住哪里</a></nav>
    <div id="${id}-places">${c.cities.map(ci => `<section class="city"><h2 class="sec">${ci.zh} <small>${ci.py} · ${ci.es} · ${ci.dates}</small></h2><p class="cint">${ci.intro}</p>${cuiHTML(ci)}
      ${c.places.filter(p => p.city === ci.id).map(p => placeHTML(c, p)).join('')}</section>`).join('')}</div>
    <h2 class="sec" id="${id}-food">${c.zh}美食</h2><p class="cint">点“给服务员看”，会用大字显示${langOf(c).langZh}菜名和“我要这个”。</p><p class="triedc" id="triedc">${triedLine(c)}</p>
    <div class="dishes">${c.food.map(f => foodHTML(c, f)).join('')}</div>
    <h2 class="sec" id="${id}-shop">🛒 超市 · 🛍️ 购物</h2>
    <p class="cint">米饭和蔬菜：在超市买菠菜、西兰花或现成沙拉和水果带回酒店；想吃米饭，去中餐馆，或买亚洲超市的熟食。西班牙语网站的餐厅旁边有图标：🍚 有米饭 · 🍚★ 招牌米饭 · 🥬 有绿叶蔬菜（“verificar”表示还要确认）。</p>
    <div class="shops">${shopHTML(id)}</div>
    <h2 class="sec" id="${id}-must">必做清单</h2>
    <ol class="must" data-block="must-${id}">${c.must.map(([zh, es]) => `<li><b data-read>${zh}</b><small>${esc(es)}</small></li>`).join('')}</ol>
    <div class="acts center">${sayBtn('must-' + id, '🔊 听必做清单')}</div>
    <h2 class="sec" id="${id}-stay">住哪里</h2><p class="cint">走散了或要坐出租车，把地址给司机看。</p>
    <div class="stays">${c.cities.filter(ci => ci.stay).map(ci => `<div class="stay"><b>${ci.zh} · ${ci.dates}</b><span>${ci.stay.zh}</span><code>${esc(ci.stay.es)}</code>${showBtn(ci.stay.es, langOf(c, ci).lang, '🚕 给司机看')}</div>`).join('')}</div>`;
}

/* ---------- 路由 ---------- */
function route(){
  stop();
  const [view, sub] = decodeURIComponent(location.hash.slice(1) || 'home').split('/');
  const known = TABS.some(([t]) => t === view);
  const v = known ? view : 'home';
  renderTabs(v);
  if(v === 'home') home(); else if(v === 'prep') prep(); else if(v === 'phrases') phrases(); else country(v);
  // #es/sagrada 打开那个景点；#es/food 跳到那一段
  const target = sub && (document.getElementById(`${v}-${sub}`));
  if(target){ if(target.tagName === 'DETAILS') target.open = true; setTimeout(() => target.scrollIntoView({block:'start'}), 30); }
  else window.scrollTo(0, 0);
}

/* ---------- 弹窗 ---------- */
const dlg = $('dlg');
function showBig(text, lang){
  dlg.innerHTML = `<div class="bigtxt" lang="${lang.slice(0, 2)}">${esc(text).replace(/\n/g, '<br>')}</div>
    <div class="acts center">${canSpeak ? `<button type="button" class="say" data-speak="${esc(text)}" data-lang="${lang}">🔊 读出来</button>` : ''}<button type="button" class="close">关闭</button></div>`;
  dlg.showModal ? dlg.showModal() : dlg.setAttribute('open', '');
}
function settings(){
  const rate = getPref('rate'), dia = getPref('dialect');
  const opt = (k, v, t, cur) => `<button type="button" class="opt" data-pref="${k}" data-v="${v}" aria-pressed="${String(cur) === String(v)}">${t}</button>`;
  dlg.innerHTML = `<h2>声音设置</h2>
    ${canSpeak ? '' : '<p class="warn">这个浏览器不能朗读。请用 Safari（iPhone）或 Chrome（安卓）打开。</p>'}
    <p class="warn">听不到声音？先关掉 iPhone 的静音模式：左边的静音键拨上去（不要露出橙色）；新款 iPhone 从右上角往下拉，在控制中心关掉“静音”。再按音量键把声音调大。</p>
    <h4>语速</h4><div class="opts">${opt('rate', 1, '正常', rate)}${opt('rate', .8, '慢一点', rate)}${opt('rate', .65, '很慢', rate)}</div>
    <h4>语言</h4><div class="opts">${opt('dialect', 'zh-CN', '普通话', dia)}${opt('dialect', 'zh-HK', '粤语', dia)}</div>
    ${canSpeak && !hasVoice(dia) ? `<p class="warn">这部手机还没有${dia === 'zh-HK' ? '粤语' : '中文'}声音。iPhone：设置 → 辅助功能 → 朗读内容 → 声音 → 中文，下载一个声音。</p>` : ''}
    <div class="acts center">${sayBtn('test', '🔊 试听')}<button type="button" class="close">关闭</button></div>`;
  dlg.showModal ? dlg.showModal() : dlg.setAttribute('open', '');
}

/* ---------- 朗读：收集一个区块里标了 data-read 的文字 ---------- */
function blockText(key){
  if(key === 'test') return '你好！我会用这个声音给你读导览。';
  if(key === 'help') return document.querySelector('.note [data-read]').textContent;
  const el = document.querySelector(`[data-block="${key}"]`);
  if(!el) return '';
  // 景点：读主体，不读“展开更多”（它有自己的按钮）
  const nodes = [...el.querySelectorAll('[data-read]')].filter(n => key.endsWith('-more') || !n.closest('details.more'));
  return nodes.map(n => n.textContent.trim().replace(/[。！？]?$/, m => m || '。')).join('');
}

/* ---------- 事件 ---------- */
document.addEventListener('click', e => {
  const t = e.target.closest('button'); if(!t) return;
  if(t.dataset.say){
    let key = t.dataset.say;
    if(key.startsWith('intro-')){ const hero = t.closest('.hero'); const intro = hero.querySelector(':scope > p[data-read]')?.textContent || ''; speak(intro + blockText(key), '国家介绍'); return; }
    if(key.startsWith('prep')){ const el = t.closest('[data-block]'); speak([...el.querySelectorAll('[data-read]')].map(n => n.textContent + '。').join(''), el.querySelector('h2').textContent); return; }
    const title = document.querySelector(`[data-block="${key}"] b[data-read]`)?.textContent || '导览';
    speak(blockText(key), title); return;
  }
  if(t.dataset.speak){ speak([{text:t.dataset.speak, lang:t.dataset.lang}], t.dataset.speak.split('\n')[0]); return; }
  if(t.dataset.show){ showBig(t.dataset.show, t.dataset.lang); return; }
  if(t.dataset.copy){
    const done = () => { t.textContent = '✅ 已复制'; setTimeout(() => { t.textContent = '📋 复制问题'; }, 2000); };
    navigator.clipboard?.writeText(t.dataset.copy).then(done, () => prompt('复制这个问题：', t.dataset.copy)) ?? prompt('复制这个问题：', t.dataset.copy);
    return;
  }
  if(t.dataset.pref){ setPref(t.dataset.pref, t.dataset.pref === 'rate' ? +t.dataset.v : t.dataset.v); settings(); return; }
  if(t.classList.contains('close')){ stop(); dlg.close ? dlg.close() : dlg.removeAttribute('open'); return; }
  if(t.id === 'setBtn') settings();
  if(t.id === 'pPause') togglePause();
  if(t.id === 'pStop') stop();
});
dlg.addEventListener('click', e => { if(e.target === dlg) dlg.close(); });
main.addEventListener('change', e => {
  const b = e.target.closest('[data-tried]'); if(!b) return;
  const [cid, fid] = b.dataset.tried.split(':'), c = COUNTRIES[cid];
  setTried(`zh:${cid}:${fid}`, b.checked);
  b.closest('.dish').classList.toggle('done', b.checked);
  const n = $('triedc'); if(n && c) n.innerHTML = triedLine(c);
});

onChange(({playing, paused}) => {
  $('player').hidden = playing == null;
  $('pTit').textContent = playing ? `🔊 ${playing}` : '';
  $('pPause').textContent = paused ? '▶ 继续' : '⏸ 暂停';
});

addEventListener('hashchange', route);
route();

// 离线：和西班牙语导览共用同一个 service worker；看过的页面和图片会存在手机里
if('serviceWorker' in navigator && /^https?:$/.test(location.protocol)){
  // 网站有新版本时，下面出现一个小提示（不会自动刷新，免得打断正在看的内容）
  navigator.serviceWorker.addEventListener('message', e => {
    if(!e.data || e.data.type !== 'update' || document.getElementById('updBar')) return;
    const bar = document.createElement('div'); bar.id = 'updBar'; bar.className = 'updbar'; bar.setAttribute('role', 'status');
    bar.innerHTML = '<span>行程已更新</span> · <button type="button">刷新</button><button type="button" class="x" aria-label="关闭">✕</button>';
    bar.querySelector('button').addEventListener('click', () => location.reload());
    bar.querySelector('.x').addEventListener('click', () => bar.remove());
    document.body.append(bar);
  });
  navigator.serviceWorker.register('../sw.js', {scope:'../'}).then(() => navigator.serviceWorker.ready).then(reg => {
    // 页面、内容和所有图片（图片在 zh/img/，和网站一起放），存好之后没有网络也能看。已经存过的不会再下载。
    // 手机开了“省流量”时，先只存文字，图片看到时才存
    const c = navigator.connection, save = !!c && (c.saveData || /(^|-)(2g|3g)$/.test(c.effectiveType || ''));
    const files = ['./', './index.html', './zh.css', './zh.js', './speak.js', './manifest.webmanifest', './data/general.js',
      ...Object.keys(COUNTRIES).map(id => `./data/${id}.js`),
      ...(save ? [] : Object.values(COUNTRIES).flatMap(c => [...c.places, ...c.food].map(x => x.img)))];
    reg.active?.postMessage({type:'precache', urls:files.map(u => new URL(u, location.href).href)});
  }).catch(() => {});
}

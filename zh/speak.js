// 朗读：用手机自带的语音（Web Speech API），不用网络。
// 中文可以选普通话或粤语；西班牙语等外语用当地的声音读。
const synth = window.speechSynthesis;
export const canSpeak = !!synth;

const prefs = {
  rate: +(localStorage.getItem('zh-rate') || 1),         // 1 = 正常，0.8 = 慢
  dialect: localStorage.getItem('zh-dialect') || 'zh-CN' // zh-CN 普通话，zh-HK 粤语
};
export const getPref = k => prefs[k];
export function setPref(k, v){ prefs[k] = v; localStorage.setItem(k === 'rate' ? 'zh-rate' : 'zh-dialect', v); }

let voices = [];
const loadVoices = () => { voices = synth ? synth.getVoices() : []; };
loadVoices();
if(synth) synth.addEventListener?.('voiceschanged', loadVoices);

const norm = l => l.replace('_', '-').toLowerCase();
// 找最合适的声音：先找完全相同的语言，再找同一种语言的其他地区（普通话不会选到粤语或台湾腔）
export function voiceFor(lang){
  if(!voices.length) loadVoices();
  const L = norm(lang), base = L.slice(0, 2);
  const exact = voices.filter(v => norm(v.lang) === L);
  if(exact.length) return exact.find(v => v.localService) || exact[0];
  if(base === 'zh'){
    const want = L === 'zh-hk' ? /yue|hk/ : /cn|cmn|hans/;
    return voices.find(v => norm(v.lang).startsWith('zh') && want.test(norm(v.lang)));
  }
  return voices.find(v => norm(v.lang).startsWith(base));
}
export const hasVoice = lang => !!voiceFor(lang);

// 长文字分成一句一句读（有的浏览器读太长的句子会中途停下来）
const split = t => (t.match(/[^。！？；!?\n]+[。！？；!?]?/g) || [t]).map(s => s.trim()).filter(Boolean)
  .flatMap(s => s.length <= 120 ? [s] : s.match(/.{1,120}(，|,|$)/g));

let queue = [], onState = () => {}, playing = null, paused = false, gen = 0;   // gen: 停止或换一段后，旧句子的回调不再继续
let current = null;   // 正在读的句子：要留住它，不然 Safari 可能把它回收掉，读完一句就不再往下读
export const onChange = fn => { onState = fn; };
const emit = () => onState({playing, paused});

function next(g = gen){
  if(g !== gen) return;
  if(!queue.length){ playing = null; paused = false; emit(); return; }
  const {text, lang} = queue.shift();
  const u = new SpeechSynthesisUtterance(text);
  const v = voiceFor(lang);
  u.lang = v ? v.lang : lang; if(v) u.voice = v;
  u.rate = lang.startsWith('zh') ? prefs.rate : Math.min(prefs.rate, .9);
  u.onend = () => next(g); u.onerror = e => { if(e.error !== 'interrupted' && e.error !== 'canceled') next(g); };
  current = u;
  if(synth.paused) synth.resume();   // iPhone 有时会卡在“暂停”状态
  synth.speak(u);
}

// parts: [{text, lang}]（lang 默认是当前选的中文）；title 显示在播放条上
export function speak(parts, title){
  if(!synth) return;
  const wasBusy = synth.speaking || synth.pending;
  stop();
  if(typeof parts === 'string') parts = [{text:parts}];
  queue = parts.flatMap(p => split(p.text).map(text => ({text, lang:p.lang || prefs.dialect})));
  playing = title || ''; paused = false; emit();
  // 第一次一定要在点击的当下开始读（iPhone 的规定）；如果刚刚停掉了别的朗读，Safari 要等一下才能接着读
  if(wasBusy){ const g = gen; setTimeout(() => next(g), 250); } else next();
}
export function stop(){
  if(!synth) return;
  gen++; queue = []; current = null;
  if(synth.speaking || synth.pending || synth.paused) synth.cancel();   // Safari：没在读的时候 cancel()，接下来的朗读可能会没有声音
  playing = null; paused = false; emit();
}
export function togglePause(){
  if(!synth || !playing) return;
  if(paused){ synth.resume(); paused = false; } else { synth.pause(); paused = true; }
  emit();
}

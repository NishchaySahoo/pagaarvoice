// Deterministic bilingual (Hindi / Hinglish / Marathi / English) intent + entity parser. No network, no keys.
const NUM = { ek:1,one:1,do:2,two:2,teen:3,three:3,char:4,chaar:4,four:4,paanch:5,panch:5,five:5,chhe:6,che:6,six:6,saat:7,seven:7,aath:8,eight:8,nau:9,nine:9,das:10,ten:10,bees:20,tees:30,chalis:40,pachas:50,dedh:1.5,dhai:2.5,adhai:2.5,
  'एक':1,'दो':2,'तीन':3,'चार':4,'पांच':5,'पाच':5,'दस':10,'बीस':20,'पचास':50,'डेढ़':1.5,'ढाई':2.5 };
const SAU = /^(sau|so|hundred|सौ|शे)$/, HAZAAR = /^(hazaar|hazar|hajar|thousand|हजार|हज़ार)$/;
const tokenize = t => t.toLowerCase().replace(/[,₹]/g, ' ').replace(/[^\p{L}\p{M}\p{N}\s.]/gu, ' ').split(/\s+/).filter(Boolean);

function parseAmount(text) {
  const toks = tokenize(String(text).replace(/(\d)[\s-](?=\d)/g, '$1 ').replace(/\b\d{10}\b/g, ' '));
  const runs = []; let total = 0, cur = 0, started = false;
  const flush = () => { if (started) runs.push(total + cur); total = 0; cur = 0; started = false; };
  for (const t of toks) {
    const n = /^\d+(\.\d+)?$/.test(t) ? parseFloat(t) : NUM[t];
    if (n !== undefined) { cur += n; started = true; }
    else if (SAU.test(t)) { cur = (cur || 1) * 100; started = true; }
    else if (HAZAAR.test(t)) { total += (cur || 1) * 1000; cur = 0; started = true; }
    else flush();
  }
  flush();
  return runs.length ? Math.max(...runs) : null;
}
const findPhone = t => { const m = t.replace(/(\d)[\s-](?=\d)/g, '$1').match(/\b[6-9]\d{9}\b/); return m ? m[0] : null; };
const ROLE_WORDS = [[/cook|rasoi|khana/, 'Cook'], [/driver|chalak/, 'Driver'], [/guard|chowkidar|watchman/, 'Guard'], [/helper|peon/, 'Helper'], [/maid|bai/, 'Maid']];
const STOP = new Set(['nayi','naya','new','employee','worker','add','jodo','jodna','karmchari','staff','home','office','ghar','salary','number','mobile','phone','ko','ek','a','an','the','please']);

function parse(raw, ctx) {
  const text = String(raw || '').trim(), low = text.toLowerCase();
  const { role, workers = [], folders = [], selectedWorkerId, selectedFolder } = ctx;
  if (!text) return { intent: 'UNKNOWN' };

  if (role === 'employee') {
    if (/\b(nahi|nahin|no|reject|galat|cancel|nakar|mat)\b|नहीं|नही|गलत|रद्द/.test(low)) return { intent: 'REJECT_PENDING' };
    if (/\b(haan|han|haa|hoy|manzoor|manjoor|manjur|accept|approve|theek|thik|sahi|yes|ok|okay)\b|हाँ|हां|मंज़ूर|मंजूर|ठीक|सही|होय/.test(low)) return { intent: 'APPROVE_PENDING' };
    return { intent: 'UNKNOWN' };
  }

  const isAdd = /\b(nayi|naya|new|add|jodo|jodna|jod)\b|जोड़|नया|नई/.test(low) && /(employee|worker|karmchari|naukar|staff|कर्मचारी)/.test(low);
  if (isAdd) {
    const toks = text.replace(/[,।.]/g, ' ').split(/\s+/);
    let idx = -1; toks.forEach((t, i) => { if (/^(jodo|jodna|jod|add|employee|worker|karmchari|staff)$/i.test(t)) idx = i; });
    let name = null; for (let i = idx + 1; i < toks.length; i++) { if (/^[\p{L}]+$/u.test(toks[i]) && !STOP.has(toks[i].toLowerCase())) { name = toks[i]; break; } }
    if (!name) return { intent: 'ADD_WORKER', error: 'Naam samajh nahi aaya. Bolein: "Nayi employee jodo Meena Office salary 6000".' };
    name = name[0].toUpperCase() + name.slice(1);
    let folder = folders.find(f => new RegExp('\\b' + f.toLowerCase() + '\\b').test(low));
    if (!folder && /\bghar\b/.test(low)) folder = folders.find(f => /home/i.test(f));
    const sal = low.match(/(?:salary|tankhwah|tankha|pagaar|pagar|पगार|वेतन)\s*(.*?)(?:\s(?:number|mobile|phone|no)\b|$)/);
    const roleLabel = (ROLE_WORDS.find(([re]) => re.test(low)) || [null, 'Helper'])[1];
    return { intent: 'ADD_WORKER', name, folder: folder || selectedFolder || folders[0] || 'Home', salary: sal ? parseAmount(sal[1]) : null, phone: findPhone(text), roleLabel };
  }

  let type = null;
  if (/chutti|chhutti|chuti|leave|absent|छुट्टी|सुट्टी/.test(low)) type = 'leave';
  else if (/bonus|extra|inaam|incentive|बोनस/.test(low)) type = 'bonus';
  else if (/advance|udhaar|udhar|udhaari|loan|uchal|took|liye|liya|एडवांस|उधार|उचल/.test(low)) type = 'advance';
  if (!type) return { intent: 'UNKNOWN' };

  let w = workers.find(x => x.name.toLowerCase().split(/\s+/).some(p => p.length > 2 && low.includes(p)));
  if (!w) w = workers.find(x => x.id === selectedWorkerId);
  if (!w) return { intent: 'CREATE_TRANSACTION', error: 'Kaunsa worker? Naam bolein ya pehle ek worker chunein.' };
  const amt = parseAmount(text);
  if (type === 'leave') return { intent: 'CREATE_TRANSACTION', type, workerId: w.id, days: amt && amt <= 31 ? amt : 1, amount: 0 };
  if (!amt) return { intent: 'CREATE_TRANSACTION', error: 'Rakam samajh nahi aayi. Jaise bolein: "' + w.name.split(' ')[0] + ' ne 2000 advance liya".' };
  return { intent: 'CREATE_TRANSACTION', type, workerId: w.id, amount: amt };
}
module.exports = { parse, parseAmount };

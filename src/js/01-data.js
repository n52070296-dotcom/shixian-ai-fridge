/* ============================================================
   拾鲜 · 数据层
   ============================================================ */
const KEY='shixian.v1';
const $=s=>document.querySelector(s);
const $$=s=>Array.from(document.querySelectorAll(s));
const pad=n=>String(n).padStart(2,'0');
const iso=(d=new Date())=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Math.random().toString(36).slice(2,9);
const money=n=>'¥'+Number(n||0).toFixed(1);
const dayDiff=str=>Math.floor((Date.now()-new Date(str+'T00:00:00').getTime())/86400000);

/* 品类基准保质期（冷藏）与常见品名词典 */
const CATS={
  '叶菜':{days:5,keys:['油菜','菠菜','生菜','上海青','白菜','芹菜','韭菜','茼蒿','空心菜','娃娃菜']},
  '果菜':{days:9,keys:['番茄','西红柿','黄瓜','青椒','茄子','西葫芦','辣椒']},
  '菌菇':{days:7,keys:['香菇','金针菇','平菇','杏鲍菇','口蘑','木耳']},
  '蛋类':{days:30,keys:['鸡蛋','鸭蛋','鹌鹑蛋']},
  '肉类':{days:4,keys:['鸡胸','鸡腿','猪肉','牛肉','羊肉','排骨','肉馅','培根','火腿']},
  '乳品':{days:10,keys:['牛奶','酸奶','芝士','黄油','奶油']},
  '豆制品':{days:4,keys:['豆腐','豆干','豆皮','腐竹','豆浆']},
  '主食':{days:180,keys:['挂面','大米','面粉','馒头','面包','米粉','年糕','水饺']},
  '水果':{days:7,keys:['苹果','香蕉','橙子','梨','葡萄','草莓','猕猴桃']},
  '调味':{days:120,keys:['葱','姜','蒜','酱油','醋','蚝油','香油']}
};
function guessCat(name){
  for(const c in CATS){ if(CATS[c].keys.some(k=>name.includes(k))) return c; }
  return '其他';
}
function guessShelf(name){
  const c=guessCat(name);
  return CATS[c]?CATS[c].days:7;
}
const STORAGE_F={ '冷藏':1, '冷冻':2.6, '常温':1.0 };
function daysLeft(it){
  const f=STORAGE_F[it.storage]||1;
  const o=it.opened?0.72:1;
  const total=Math.max(1,Math.round(it.shelfDays*f*o));
  return total-dayDiff(it.buyDate);
}

/* 菜谱库 */
const RECIPES=[
  {name:'香菇炒油菜',need:['小油菜','香菇'],use:{'小油菜':.7,'香菇':.5},time:'12 分钟',diff:'简单',meat:false,spicy:0,
   steps:['香菇切厚片，热锅冷油中火煸 3 分钟，边缘微焦再翻动。','小油菜梗切段先下锅，炒 40 秒。','叶子下锅，盐 2g、生抽 5ml，翻两下关火。'],
   tip:'叶子最后 30 秒才下，久了出水发黄，整盘就塌了。'},
  {name:'番茄炒蛋',need:['番茄','鸡蛋'],use:{'番茄':.6,'鸡蛋':.4},time:'10 分钟',diff:'简单',meat:false,spicy:0,
   steps:['番茄划十字，开水烫 20 秒去皮，切块。','3 个蛋加 10ml 牛奶打散，油热下锅，七成熟盛出。','番茄炒出汁，倒回蛋，收汁 30 秒。'],
   tip:'那 10ml 牛奶是嫩的关键，别嫌麻烦。'},
  {name:'香煎鸡胸配番茄',need:['鸡胸肉','番茄'],use:{'鸡胸肉':1,'番茄':.4},time:'15 分钟',diff:'中等',meat:true,spicy:0,
   steps:['鸡胸横刀片成两片，盐、黑胡椒、5ml 油抓匀，静置 10 分钟。','中火每面 3 分半，出锅静置 2 分钟再切。','番茄切厚片，用锅里余油两面各煎 40 秒。'],
   tip:'静置那两分钟不是仪式，是让肉汁回到肉里。'},
  {name:'豆腐香菇煲',need:['北豆腐','香菇'],use:{'北豆腐':.5,'香菇':.4},time:'18 分钟',diff:'中等',meat:false,spicy:0,
   steps:['豆腐切 2cm 方块，淡盐水泡 5 分钟后沥干。','香菇煸香，加 200ml 水与生抽 8ml 烧开。','下豆腐小火煨 8 分钟，收汁前撒白胡椒。'],
   tip:'豆腐先泡盐水，下锅才不容易散。'},
  {name:'番茄豆腐汤',need:['番茄','北豆腐'],use:{'番茄':.4,'北豆腐':.5},time:'15 分钟',diff:'简单',meat:false,spicy:0,
   steps:['番茄切块炒软，加热水 600ml 煮 5 分钟。','豆腐切块下锅，小火煮 6 分钟。','盐调味，出锅前打一个蛋花更顶饱。'],
   tip:'一个人吃，这锅汤加一把挂面就是一顿完整的饭。'},
  {name:'油菜鸡蛋面',need:['挂面','小油菜','鸡蛋'],use:{'挂面':.15,'小油菜':.3,'鸡蛋':.3},time:'12 分钟',diff:'简单',meat:false,spicy:0,
   steps:['水开下面，按包装时间少煮 30 秒。','面捞进碗，用面汤烫油菜 20 秒。','煎一个蛋盖上去，加生抽、香油各 5ml。'],
   tip:'面少煮 30 秒，是因为它还要在碗里被汤泡一分钟。'},
  {name:'牛奶蒸蛋',need:['鸡蛋','牛奶'],use:{'鸡蛋':.2,'牛奶':.25},time:'14 分钟',diff:'简单',meat:false,spicy:0,
   steps:['2 个蛋打散，加 1:1.5 的牛奶，过筛滤掉气泡。','盖保鲜膜扎孔，中小火蒸 10 分钟。','关火焖 2 分钟，淋 3ml 生抽。'],
   tip:'过筛别跳，蜂窝就是这么避免的。'},
  {name:'香菇鸡丁焖面',need:['鸡胸肉','香菇','挂面'],use:{'鸡胸肉':.6,'香菇':.4,'挂面':.15},time:'25 分钟',diff:'中等',meat:true,spicy:0,
   steps:['鸡胸切丁，生抽、淀粉抓匀腌 5 分钟。','香菇炒香，加水 300ml 烧开，铺上生面条。','盖盖中小火焖 12 分钟，中途沿锅边补一次水。'],
   tip:'水别一次加多，焖面靠的是蒸汽不是汤。'},
  {name:'番茄鸡蛋打卤面',need:['番茄','鸡蛋','挂面'],use:{'番茄':.4,'鸡蛋':.3,'挂面':.15},time:'18 分钟',diff:'简单',meat:false,spicy:0,
   steps:['番茄炒出汁，加 200ml 水烧开。','淋入蛋液划散，加盐、生抽成卤。','面另锅煮熟，浇卤即可。'],
   tip:'卤要略咸一点，拌面才够味。'},
  {name:'蒜香小油菜',need:['小油菜'],use:{'小油菜':1},time:'8 分钟',diff:'简单',meat:false,spicy:0,
   steps:['油菜洗净沥干，梗与叶分开。','蒜片小火煸香，梗先下锅 40 秒。','叶子下锅，大火 20 秒，盐调味出锅。'],
   tip:'全程大火，别盖盖，青菜一焖就黄。'},
  {name:'鸡蛋豆腐羹',need:['鸡蛋','北豆腐'],use:{'鸡蛋':.3,'北豆腐':.4},time:'12 分钟',diff:'简单',meat:false,spicy:0,
   steps:['豆腐切小丁，开水焯 30 秒去豆腥。','加 400ml 水煮开，淋蛋液。','淀粉水勾薄芡，撒葱花。'],
   tip:'焯水那一步决定这碗羹香不香。'},
  {name:'番茄牛奶炖蛋',need:['番茄','鸡蛋','牛奶'],use:{'番茄':.3,'鸡蛋':.2,'牛奶':.2},time:'16 分钟',diff:'中等',meat:false,spicy:0,
   steps:['番茄去皮切丁，铺在碗底。','蛋加牛奶打散过筛，倒在番茄上。','盖膜蒸 12 分钟，出锅撒一点糖。'],
   tip:'甜口版本，番茄的酸会被牛奶压住。'}
];

/* ============================================================
   状态与持久化
   ============================================================ */
let S=null;
let UI={q:'',cat:'全部',sort:'urgent',sel:new Set(),tab:'img',parsed:[],file:null,url:'',busy:false};

function seedState(){
  const d=n=>{const x=new Date();x.setDate(x.getDate()-n);return iso(x)};
  const items=[
    {id:uid(),name:'小油菜',cat:'叶菜',spec:'300g',qty:1,price:3.9,buyDate:d(3),shelfDays:5,storage:'冷藏',opened:false},
    {id:uid(),name:'鸡蛋',cat:'蛋类',spec:'10枚',qty:1,price:8.9,buyDate:d(18),shelfDays:30,storage:'冷藏',opened:true},
    {id:uid(),name:'鸡胸肉',cat:'肉类',spec:'400g',qty:1,price:9.8,buyDate:d(3),shelfDays:4,storage:'冷藏',opened:false},
    {id:uid(),name:'番茄',cat:'果菜',spec:'3个',qty:1,price:6.5,buyDate:d(5),shelfDays:9,storage:'冷藏',opened:false},
    {id:uid(),name:'北豆腐',cat:'豆制品',spec:'1盒',qty:1,price:4.5,buyDate:d(3),shelfDays:4,storage:'冷藏',opened:true},
    {id:uid(),name:'香菇',cat:'菌菇',spec:'200g',qty:1,price:5.6,buyDate:d(4),shelfDays:7,storage:'冷藏',opened:false},
    {id:uid(),name:'挂面',cat:'主食',spec:'500g',qty:1,price:5.9,buyDate:d(108),shelfDays:120,storage:'常温',opened:true},
    {id:uid(),name:'牛奶',cat:'乳品',spec:'1L',qty:1,price:12.9,buyDate:d(5),shelfDays:10,storage:'冷藏',opened:true}
  ];
  const mk=(type,it,off)=>{const x=new Date();x.setDate(x.getDate()-off);return {id:uid(),type,name:it.name,cat:it.cat,price:it.price,ts:iso(x),urgent:type==='eaten'&&off<0?true:false}};
  const ev=[];
  items.forEach(it=>ev.push({id:uid(),type:'purchase',name:it.name,cat:it.cat,price:it.price,ts:it.buyDate,urgent:false}));
  ev.push({id:uid(),type:'eaten',name:'菠菜',cat:'叶菜',price:4.2,ts:d(2),urgent:true});
  ev.push({id:uid(),type:'eaten',name:'酸奶',cat:'乳品',price:6.5,ts:d(4),urgent:true});
  ev.push({id:uid(),type:'eaten',name:'鸡腿',cat:'肉类',price:12.0,ts:d(6),urgent:true});
  ev.push({id:uid(),type:'waste',name:'生菜',cat:'叶菜',price:3.5,ts:d(8),urgent:false});
  ev.push({id:uid(),type:'waste',name:'香蕉',cat:'水果',price:5.0,ts:d(12),urgent:false});
  ev.push({id:uid(),type:'purchase',name:'苹果',cat:'水果',price:8.0,ts:d(9),urgent:false});
  ev.push({id:uid(),type:'eaten',name:'苹果',cat:'水果',price:8.0,ts:d(3),urgent:false});
  return {items,events:ev,prefs:{warnDays:3,spicy:1,veg:false,avoid:''},favs:[],shopping:[],seeded:true};
}
function load(){
  try{const raw=localStorage.getItem(KEY);if(!raw)return null;const s=JSON.parse(raw);
    if(!s||!Array.isArray(s.items))return null;
    s.prefs=Object.assign({warnDays:3,spicy:1,veg:false,avoid:''},s.prefs||{});
    s.favs=s.favs||[];s.shopping=s.shopping||[];s.events=s.events||[];
    return s;
  }catch(e){return null}
}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
function boot(){S=load()||seedState();save()}

/* ============================================================
   小工具
   ============================================================ */
function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('on');clearTimeout(window.__tt);window.__tt=setTimeout(()=>t.classList.remove('on'),2200)}
function addEvent(type,it){
  S.events.push({id:uid(),type,name:it.name,cat:it.cat,price:Number(it.price)||0,ts:iso(),urgent:(type==='eaten'&&daysLeft(it)<=S.prefs.warnDays)});
}
function weekStats(){
  const now=new Date(), day=now.getDay()||7;
  const monday=new Date(now); monday.setDate(now.getDate()-day+1); monday.setHours(0,0,0,0);
  const ev=S.events.filter(e=>new Date(e.ts+'T00:00:00')>=monday);
  return {eaten:ev.filter(e=>e.type==='eaten'),waste:ev.filter(e=>e.type==='waste')};
}
function monthStats(){
  const from=(()=>{const d=new Date();d.setDate(d.getDate()-29);return iso(d)})();
  const ev=S.events.filter(e=>e.ts>=from);
  const buy=ev.filter(e=>e.type==='purchase');
  const waste=ev.filter(e=>e.type==='waste');
  const eaten=ev.filter(e=>e.type==='eaten');
  const buyAmt=buy.reduce((a,b)=>a+(+b.price||0),0);
  const wasteAmt=waste.reduce((a,b)=>a+(+b.price||0),0);
  const rate=buy.length?Math.round(waste.length/buy.length*100):0;
  return {buy,waste,eaten,buyAmt,wasteAmt,rate,rescued:eaten.filter(e=>e.urgent).length};
}

/* ============================================================
   视图
   ============================================================ */
const TITLES={dashboard:['工作台','冰箱与临期状态的当日总览'],upload:['识别入库','上传小票图片或粘贴文本，转成结构化清单'],
  fridge:['我的冰箱','全部食材、剩余天数与操作'],recipes:['今晚吃什么','按临期与口味出一顿饭'],
  shopping:['采购清单','菜谱缺料与手动添加'],stats:['数据看板','采购、消耗与浪费的口径'],
  settings:['设置','口味、提醒与数据'],about:['关于项目','技术实现与能力边界']};

function daysTag(d){
  if(d<0) return `<span class="tag red">已过期 ${-d} 天</span>`;
  if(d===0) return `<span class="tag red">今天到期</span>`;
  if(d<=S.prefs.warnDays) return `<span class="tag acc">剩 ${d} 天</span>`;
  return `<span class="tag green">剩 ${d} 天</span>`;
}
function ringOf(d,life){
  const p=Math.max(3,Math.min(100,Math.round(d/life*100)));
  const c=d<=0?'var(--red)':(d<=S.prefs.warnDays?'var(--acc)':'var(--moss)');
  return `<div class="ring" style="--p:${p};--c:${c}"><i>${d<0?'!'+(-d):d}</i></div>`;
}


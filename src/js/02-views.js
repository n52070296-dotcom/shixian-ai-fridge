/* ---------- 工作台 ---------- */
function vDashboard(){
  const items=S.items.slice().sort((a,b)=>daysLeft(a)-daysLeft(b));
  const urgent=items.filter(i=>daysLeft(i)<=S.prefs.warnDays);
  const wk=(()=>{const now=new Date(),day=now.getDay()||7;const mon=new Date(now);mon.setDate(now.getDate()-day+1);mon.setHours(0,0,0,0);
    const ev=S.events.filter(e=>new Date(e.ts+'T00:00:00')>=mon);
    return {eaten:ev.filter(e=>e.type==='eaten').length,waste:ev.filter(e=>e.type==='waste').length};})();
  const ms=monthStats();
  const recent=S.events.slice().sort((a,b)=>b.ts.localeCompare(a.ts)).slice(0,6);
  const evName={purchase:'入库',eaten:'吃掉',waste:'丢弃'};

  return `
  <div class="card h" style="margin-bottom:16px;display:flex;justify-content:space-between;align-items:center;gap:20px;flex-wrap:wrap">
    <div>
      <div class="sec-t" style="margin:0 0 6px">${iso()} · 星期${'日一二三四五六'[new Date().getDay()]}</div>
      <div style="font-family:var(--serif);font-size:26px;font-weight:700">冰箱里有 ${items.length} 件，${urgent.length?`<span style="color:var(--acc)">${urgent.length} 件</span>要赶紧吃`:'暂时没有临期'}</div>
    </div>
    <div style="display:flex;gap:8px">
      <a class="btn" href="#/upload">拍小票入库</a>
      <a class="btn pri" href="#/recipes">今晚做什么</a>
    </div>
  </div>

  <div class="kpi" style="margin-bottom:22px">
    <div><div class="v">${urgent.length}<span>件</span></div><div class="k">临期待处理<br>≤ ${S.prefs.warnDays} 天</div></div>
    <div><div class="v">${wk.eaten}<span>件</span></div><div class="k">本周吃掉<br>其中临期前处理</div></div>
    <div><div class="v">${money(ms.wasteAmt)}</div><div class="k">近 30 天丢弃金额<br>折合 ${ms.waste.length} 件</div></div>
    <div><div class="v">${ms.rate}<span>%</span></div><div class="k">近 30 天浪费率<br>丢弃件 / 采购件</div></div>
  </div>

  <div class="card" style="margin-bottom:16px;border-left:2px solid var(--acc)">
    <div class="sec-t">AI 今日判断<span class="mono" style="font-size:10px;color:var(--mut);margin-left:10px;font-weight:400">本地规则引擎 · 不联网</span></div>
    ${aiAdvice().map(s=>`<div style="display:flex;gap:11px;padding:9px 0;border-bottom:1px solid var(--line2);font-size:13px;line-height:1.9"><span class="mono" style="color:var(--acc);font-size:9px;flex:none;padding-top:6px">●</span><span>${esc(s)}</span></div>`).join('')}
  </div>

  <div style="display:grid;grid-template-columns:1.35fr 1fr;gap:14px">
    <div class="card">
      <div class="sec-t">今天先吃这些</div>
      ${urgent.length?urgent.slice(0,4).map(it=>`
        <div style="display:flex;align-items:center;gap:14px;padding:12px 0;border-bottom:1px solid var(--line2)">
          ${ringOf(daysLeft(it),Math.max(1,it.shelfDays))}
          <div style="flex:1;min-width:0">
            <div style="font-size:14px">${esc(it.name)} <span class="mono" style="font-size:10.5px;color:var(--mut)">${esc(it.spec)}</span></div>
            <div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap">${daysTag(daysLeft(it))}<span class="tag">${it.cat}</span><span class="tag">${it.storage}${it.opened?'· 已开封':''}</span></div>
          </div>
          <div style="display:flex;gap:6px">
            <button class="btn sm" data-act="eat" data-id="${it.id}">吃掉</button>
            <button class="btn sm" data-act="waste" data-id="${it.id}">丢弃</button>
          </div>
        </div>`).join(''):`<div class="empty">冰箱里没有临期食材，保持住</div>`}
    </div>
    <div class="card">
      <div class="sec-t">最近动态</div>
      ${recent.length?recent.map(e=>`
        <div style="display:flex;justify-content:space-between;gap:10px;padding:9px 0;border-bottom:1px solid var(--line2);font-size:12.5px">
          <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(e.name)}</span>
          <span class="mono" style="font-size:10.5px;color:${e.type==='waste'?'#DE8A72':(e.type==='eaten'?'var(--moss)':'var(--mut)')};white-space:nowrap">${evName[e.type]} · ${e.ts.slice(5)}</span>
        </div>`).join(''):`<div class="empty">还没有记录</div>`}
    </div>
  </div>`;
}

/* ---------- AI 今日判断（本地规则推理，可复现） ---------- */
function aiAdvice(){
  const items=S.items.slice().sort((a,b)=>daysLeft(a)-daysLeft(b));
  const out=[];
  if(!items.length) return ['冰箱是空的。先拍一张小票或粘贴一段文本入库，我才有数据可以判断。'];
  const urg=items.filter(i=>daysLeft(i)<=S.prefs.warnDays);
  const opened=S.items.filter(i=>i.opened);
  if(urg.length){
    const top=urg[0];
    out.push(`最紧的是「${top.name}」，剩 ${daysLeft(top)} 天。今天吃掉它，去「今晚吃什么」把它和冰箱里另一样配成一道菜最快。`);
    if(urg.length>2) out.push(`另有 ${urg.length-1} 件进入 ${S.prefs.warnDays} 天窗口。一次吃不完就先处理叶菜、菌菇和乳品，这三类在冷藏里掉得最快。`);
    else if(urg.length>1) out.push(`再加一件「${urg[1].name}」（剩 ${daysLeft(urg[1])} 天），两样一起下锅刚好。`);
  }else{
    out.push(`目前没有 ${S.prefs.warnDays} 天内到期的东西，可以按原计划吃。但已开封的 ${opened.length} 件剩余天数按 0.72 折算过，别用旧印象判断。`);
  }
  if(!S.events.some(e=>e.type==='waste') && !S.events.some(e=>e.type==='eaten'))
    out.push('还没有消耗记录。今天吃掉一件、点一次「吃掉」，一周后统计页的浪费率才算得准。');
  const ms=monthStats();
  if(ms.waste&&ms.waste.length) out.push(`近 30 天丢了 ${ms.waste.length} 件、折合 ${money(ms.wasteAmt)}，浪费率 ${ms.rate}%。多数是"以为还能放"——下次入库把开封日期勾上，我按 0.72 重算一遍。`);
  else out.push('近 30 天没有丢弃记录，这套组合目前是有效的，继续保持"先吃临期"的顺序。');
  return out.slice(0,3);
}

/* ---------- 识别入库 ---------- */
function vUpload(){
  const tab=UI.tab;
  return `
  <div class="tabs">
    <button class="tab ${tab==='img'?'on':''}" data-act="tab" data-tab="img">上传小票图片</button>
    <button class="tab ${tab==='txt'?'on':''}" data-act="tab" data-tab="txt">粘贴小票文本</button>
  </div>

  ${tab==='img'?`
  <div class="card">
    ${!UI.url?`
    <label class="drop" id="drop">
      <svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="#F0EADD" stroke-width="1.2"><path d="M12 16V4m0 0l-4 4m4-4l4 4"/><path d="M4 15v3a2 2 0 002 2h12a2 2 0 002-2v-3"/></svg>
      <div class="big">把小票拖进来</div>
      <div class="sm2">支持 JPG / PNG / HEIC 与 .txt；点击选择文件。图片只在本机读取，不上传任何服务器。</div>
      <input type="file" id="fileInput" accept="image/*,.txt,.csv">
    </label>`:`
    <div class="preview">
      ${UI.file&&UI.file.type.startsWith('image')?`<img src="${UI.url}" alt="preview">`:''}
      <div style="flex:1;min-width:0">
        <div class="pmeta"><b>${esc(UI.file?UI.file.name:'—')}</b><br>
        类型 ${esc(UI.file?UI.file.type||'未知':'')}<br>
        大小 ${UI.file?(UI.file.size/1024).toFixed(1):'0'} KB<br>
        读取 ${new Date().toLocaleTimeString()}</div>
        <div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn sm" data-act="ocr" ${UI.busy?'disabled style="opacity:.45"':''}>开始识别</button>
          <button class="btn sm ghost" data-act="clearFile">换一张</button>
        </div>
        ${UI.status?`<div class="mono" style="font-size:10.5px;color:var(--mut);margin-top:12px">${esc(UI.status)}</div>`:''}
        <div class="prog"><i id="prog" style="width:${UI.progress||0}%"></i></div>
      </div>
    </div>`}
  </div>`:`
  <div class="card">
    <div class="sec-t">粘贴收银小票或购物清单，一行一样</div>
    <textarea id="pasteBox" rows="7" placeholder="小油菜 300g 3.90
鸡蛋 10枚 8.90
番茄 3个 6.50">${esc(UI.paste||'')}</textarea>
    <div style="margin-top:12px;display:flex;gap:8px">
      <button class="btn pri sm" data-act="parseText">解析文本</button>
      <button class="btn sm ghost" data-act="fillSample">填入示例</button>
    </div>
  </div>`}

  ${UI.parsed.length?`
  <div class="card" style="margin-top:14px">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
      <div class="sec-t" style="margin:0">识别结果 · ${UI.parsed.length} 项（可修改后入库）</div>
      <button class="btn pri sm" data-act="commit">确认入库</button>
    </div>
    <table class="table"><thead><tr><th style="width:36px"></th><th>品名</th><th style="width:90px">规格</th><th style="width:110px">品类</th><th style="width:80px">单价</th><th style="width:36px"></th></tr></thead><tbody>
      ${UI.parsed.map((p,i)=>`<tr>
        <td><input type="checkbox" data-row="${i}" ${p.on?'checked':''} style="width:auto"></td>
        <td><input value="${esc(p.name)}" data-f="name" data-row="${i}"></td>
        <td><input value="${esc(p.spec)}" data-f="spec" data-row="${i}"></td>
        <td><select data-f="cat" data-row="${i}">${Object.keys(CATS).concat(['其他']).map(c=>`<option ${c===p.cat?'selected':''}>${c}</option>`).join('')}</select></td>
        <td><input type="number" step="0.1" value="${p.price}" data-f="price" data-row="${i}"></td>
        <td><button class="btn sm ghost" data-act="delRow" data-row="${i}">×</button></td>
      </tr>`).join('')}
    </tbody></table>
    <div class="mono" style="font-size:10.5px;color:var(--mut);margin-top:12px">合计 ${money(UI.parsed.reduce((a,b)=>a+(+b.price||0),0))} · 入库后自动按品类推算保质期</div>
  </div>`:''}

  <div class="card" style="margin-top:14px">
    <div class="sec-t">这一页在做什么</div>
    <div style="font-size:12.5px;line-height:2;color:#C6C0B1">
      图片走：定位票据 → 切行 → 品名归一 → 抽数量与单价。文本走同一套解析器，所以你可以在答辩现场直接粘贴任意小票文本，结果立刻出现。
      当前版本的图片通道使用内置词典模拟识别（页面上会标注），接入多模态模型后只需替换这一个函数，其余流程不变。
    </div>
  </div>`;
}

/* ---------- 冰箱 ---------- */
function fridgeCards(){
  let list=S.items.slice();
  if(UI.q) list=list.filter(i=>i.name.includes(UI.q));
  if(UI.cat!=='全部') list=list.filter(i=>i.cat===UI.cat);
  if(UI.sort==='urgent') list.sort((a,b)=>daysLeft(a)-daysLeft(b));
  else if(UI.sort==='new') list.sort((a,b)=>b.buyDate.localeCompare(a.buyDate));
  else if(UI.sort==='price') list.sort((a,b)=>(+b.price||0)-(+a.price||0));
  else list.sort((a,b)=>a.name.localeCompare(b.name,'zh'));
  if(!list.length) return `<div class="empty">没有符合条件的食材<br>换一个筛选，或点右上角「手动添加」</div>`;
  return list.map(it=>{
    const d=daysLeft(it), life=Math.max(1,it.shelfDays);
    return `<div class="item">
      <div class="item-top">
        ${ringOf(d,life)}
        <div style="min-width:0">
          <div class="item-nm">${esc(it.name)}</div>
          <div class="item-sp">${esc(it.spec||'—')} · ${money(it.price)} · 购于 ${it.buyDate.slice(5)}</div>
        </div>
      </div>
      <div class="item-tags">${daysTag(d)}<span class="tag">${it.cat}</span><span class="tag">${it.storage}</span>${it.opened?'<span class="tag acc">已开封</span>':''}</div>
      <div class="item-act">
        <button class="btn sm" data-act="eat" data-id="${it.id}">吃掉</button>
        <button class="btn sm" data-act="waste" data-id="${it.id}">丢弃</button>
        <button class="btn sm ghost" data-act="opened" data-id="${it.id}">${it.opened?'撤销开封':'标记开封'}</button>
        <button class="btn sm ghost" data-act="edit" data-id="${it.id}">编辑</button>
      </div>
    </div>`;
  }).join('');
}
function vFridge(){
  const cats=['全部'].concat(Object.keys(CATS)).concat(['其他']);
  const urgent=S.items.filter(i=>daysLeft(i)<=S.prefs.warnDays).length;
  return `
  <div class="toolbar">
    <input type="search" id="q" placeholder="搜索食材…" value="${esc(UI.q)}">
    <select id="sort">
      <option value="urgent" ${UI.sort==='urgent'?'selected':''}>按剩余天数</option>
      <option value="new" ${UI.sort==='new'?'selected':''}>按入库时间</option>
      <option value="price" ${UI.sort==='price'?'selected':''}>按单价</option>
      <option value="name" ${UI.sort==='name'?'selected':''}>按名称</option>
    </select>
    <div style="display:flex;gap:6px;flex-wrap:wrap">
      ${cats.map(c=>`<span class="chipf ${UI.cat===c?'on':''}" data-act="cat" data-cat="${c}">${c}</span>`).join('')}
    </div>
    <div style="margin-left:auto" class="mono muted">共 ${S.items.length} 件 · 临期 ${urgent}</div>
  </div>
  <div class="items" id="frList">${fridgeCards()}</div>`;
}

/* ---------- 菜谱 ---------- */
function recommend(){
  const sel=S.items.filter(i=>UI.sel.has(i.id));
  if(!sel.length) return [];
  const selNames=sel.map(i=>i.name);
  const hitOf=r=>r.need.filter(n=>selNames.some(sn=>sn.includes(n)||n.includes(sn)));
  let list=RECIPES.map(r=>{
    const hit=hitOf(r);
    const urg=hit.reduce((a,n)=>{
      const it=sel.find(sn=>sn.name.includes(n)||n.includes(sn.name));
      const d=it?daysLeft(it):99;
      return a+(d<=S.prefs.warnDays?2:(d<=5?1:0));
    },0);
    const missing=r.need.filter(n=>!hit.includes(n));
    return {r,hit,missing,score:hit.length*12+urg*4-missing.length*2,cover:hit.length/r.need.length};
  }).filter(x=>x.hit.length>=1 && x.hit.length>=Math.min(2,sel.length));

  if(S.prefs.veg) list=list.filter(x=>!x.r.meat);
  list=list.filter(x=>x.r.spicy<=S.prefs.spicy);

  if(!list.length){
    const names=sel.map(i=>i.name);
    list=[{r:{name:names.join(' + ')+' 一锅出',need:names,use:names.reduce((a,n)=>{a[n]=n==='挂面'?.15:.4;return a},{}),
      time:'15 分钟',diff:'简单',meat:false,spicy:0,
      steps:['所有食材切成大小相近的形状，硬的先下锅。','热锅冷油，先炒耐煮的，叶子和豆腐最后放。','盐、生抽调味，出锅前淋 3ml 香油。'],
      tip:'这套是为「没配到菜谱」准备的：火候比配方更重要。'},hit:names,missing:[],score:0,cover:1}];
  }
  list.sort((a,b)=>b.score-a.score);
  return list.slice(0,3);
}
function recipeCard(x){
  const r=x.r;
  const cost=Object.keys(r.use).reduce((a,n)=>{
    const it=S.items.find(i=>i.name.includes(n)||n.includes(i.name));
    return a+(it?(+it.price||0)*r.use[n]:0);
  },0);
  const fav=S.favs.includes(r.name);
  return `<div class="recipe">
    <div class="nm">${esc(r.name)}</div>
    <div class="rt"><span>${r.time}</span><span>${r.diff}</span><span>用到 ${x.hit.length}/${r.need.length}</span><span>约 ${money(cost)}</span></div>
    <ol>${r.steps.map(s=>`<li><span>${esc(s)}</span></li>`).join('')}</ol>
    <div class="tp">${esc(r.tip)}</div>
    <div class="ra">
      <button class="btn sm ${fav?'':'ghost'}" data-act="fav" data-name="${esc(r.name)}">${fav?'已收藏':'收藏'}</button>
      ${x.missing.length?`<button class="btn sm ghost" data-act="addShop" data-name="${esc(r.name)}">缺料清单（${x.missing.length}）</button>`:''}
    </div>
  </div>`;
}
function vRecipes(){
  const items=S.items.slice().sort((a,b)=>daysLeft(a)-daysLeft(b));
  const rec=recommend();
  return `
  <div style="display:grid;grid-template-columns:.85fr 1.4fr;gap:14px;align-items:start">
    <div class="card">
      <div class="sec-t">挑食材（可多选）</div>
      ${items.length?`<div class="sel-list">
        ${items.map(it=>`<div class="sel-i ${UI.sel.has(it.id)?'on':''}" data-act="sel" data-id="${it.id}">
          <span class="cb">${UI.sel.has(it.id)?'✓':''}</span>
          <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(it.name)}</span>
          <span class="d">${daysLeft(it)<0?'过期':daysLeft(it)+'天'}</span>
        </div>`).join('')}
      </div>`:`<div class="empty">冰箱是空的，先去入库</div>`}
      <div class="hr"></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn pri sm" data-act="gen">${rec.length?'重新生成':'生成这一顿'}</button>
        <button class="btn sm ghost" data-act="selClear">清空选择</button>
      </div>
      <div class="mono" style="font-size:10.5px;color:var(--mut);margin-top:12px">已选 ${UI.sel.size} 样 · 口味：${['不辣','微辣','中辣'][S.prefs.spicy]}${S.prefs.veg?' · 素食':''}</div>
    </div>
    <div>
      ${rec.length?`<div class="recipe-grid">${rec.map(recipeCard).join('')}</div>`
      :`<div class="empty" style="min-height:280px;display:flex;align-items:center;justify-content:center">左边选两样，这里出菜<br><span class="mono" style="font-size:10.5px">打分维度：覆盖度 / 紧迫度 / 缺料数</span></div>`}
      ${S.favs.length?`<div class="card" style="margin-top:14px"><div class="sec-t">我的收藏</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">${S.favs.map(f=>`<span class="tag">${esc(f)} <button data-act="unfav" data-name="${esc(f)}" style="margin-left:6px;color:var(--mut)">×</button></span>`).join('')}</div></div>`:''}
    </div>
  </div>`;
}

/* ---------- 采购清单 ---------- */
function vShopping(){
  if(!S.shopping.length) return `<div class="empty" style="min-height:320px;display:flex;flex-direction:column;justify-content:center;gap:10px">
    清单是空的<br><span class="muted">在「今晚吃什么」里给某道菜点「缺料清单」，缺的东西会进这里</span>
    <div style="margin-top:10px"><button class="btn sm" data-act="add">手动加一条</button></div></div>`;
  return `<div class="card">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
      <div class="sec-t" style="margin:0">共 ${S.shopping.length} 项</div>
      <div style="display:flex;gap:8px">
        <button class="btn sm ghost" data-act="shopExport">导出 txt</button>
        <button class="btn sm ghost" data-act="shopClear">清空已勾选</button>
      </div>
    </div>
    ${S.shopping.map(it=>`<div style="display:flex;align-items:center;gap:12px;padding:12px 0;border-bottom:1px solid var(--line2)">
      <span class="cb" style="width:16px;height:16px;border:1px solid ${it.done?'var(--acc)':'var(--line)'};display:grid;place-items:center;color:var(--acc);cursor:pointer" data-act="shopToggle" data-id="${it.id}">${it.done?'✓':''}</span>
      <span style="flex:1;${it.done?'text-decoration:line-through;color:var(--mut)':''}">${esc(it.name)} <span class="mono" style="font-size:10.5px;color:var(--mut)">${it.note?esc(it.note):''}</span></span>
      <button class="btn sm ghost" data-act="shopDel" data-id="${it.id}">×</button>
    </div>`).join('')}
  </div>`;
}

/* ---------- 统计 ---------- */
function vStats(){
  const ms=monthStats();
  const day=Array.from({length:14},(_,i)=>{const d=new Date();d.setDate(d.getDate()-(13-i));return iso(d)});
  const series=day.map(dt=>S.events.filter(e=>e.type==='waste'&&e.ts===dt).length);
  const byCat={};
  ms.buy.forEach(e=>{byCat[e.cat]=(byCat[e.cat]||0)+1});
  const maxCat=Math.max(1,...Object.values(byCat));
  const wasted=S.events.filter(e=>e.type==='waste').slice(-6).reverse();
  const w=560,h=130,pd=12,mx=Math.max(1,...series);
  const pts=series.map((v,i)=>[pd+i*(w-2*pd)/13, h-pd-(v/mx)*(h-2*pd)]);
  return `
  <div class="kpi" style="margin-bottom:16px">
    <div><div class="v">${money(ms.buyAmt)}</div><div class="k">近 30 天采购金额<br>${ms.buy.length} 件</div></div>
    <div><div class="v">${money(ms.wasteAmt)}</div><div class="k">近 30 天丢弃金额<br>${ms.waste.length} 件</div></div>
    <div><div class="v">${ms.rate}<span>%</span></div><div class="k">浪费率<br>丢弃 / 采购</div></div>
    <div><div class="v">${ms.rescued}<span>件</span></div><div class="k">临期前被吃掉<br>提醒生效次数</div></div>
  </div>

  <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
    <div class="card">
      <div class="sec-t">近 14 天丢弃件数</div>
      <svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">
        <line class="ax" x1="${pd}" y1="${h-pd}" x2="${w-pd}" y2="${h-pd}"></line>
        <polyline points="${pts.map(p=>p.join(',')).join(' ')}"></polyline>
      </svg>
      <div class="mono" style="font-size:10px;color:var(--mut);display:flex;justify-content:space-between">${day[0].slice(5)}<span>${day[13].slice(5)}</span></div>
    </div>
    <div class="card">
      <div class="sec-t">近 30 天采购构成（按品类）</div>
      <div class="bars">
        ${Object.keys(byCat).map(c=>`<div class="bar-row"><span>${c}</span><div class="bar"><span style="width:${Math.round(byCat[c]/maxCat*100)}%"></span></div><span class="v">${byCat[c]} 件</span></div>`).join('')||'<div class="empty">暂无数据</div>'}
      </div>
    </div>
  </div>

  <div class="card" style="margin-top:14px">
    <div class="sec-t">丢弃记录（口径可回溯）</div>
    ${wasted.length?wasted.map(e=>`<div style="display:flex;justify-content:space-between;padding:9px 0;border-bottom:1px solid var(--line2);font-size:12.5px">
      <span>${esc(e.name)} <span class="mono" style="font-size:10px;color:var(--mut)">${e.cat}</span></span>
      <span class="mono" style="font-size:10.5px;color:var(--mut)">${money(e.price)} · ${e.ts}</span></div>`).join(''):'<div class="empty">没有丢弃记录，很好</div>'}
    <div class="mono" style="font-size:10.5px;color:var(--mut);margin-top:12px">浪费率 = 本月丢弃件数 / 本月采购件数；含示例数据，可在设置里清空。</div>
  </div>`;
}

/* ---------- 设置 ---------- */
function vSettings(){
  return `
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
    <div class="card">
      <div class="sec-t">提醒与口味</div>
      <div class="field" style="margin-bottom:18px">
        <label>临期提醒阈值：还剩 <b id="wv">${S.prefs.warnDays}</b> 天时标红</label>
        <input type="range" min="1" max="7" value="${S.prefs.warnDays}" id="warn" style="padding:0;border:none;background:none">
      </div>
      <div class="field" style="margin-bottom:18px">
        <label>辣度</label>
        <select id="spicy">
          <option value="0" ${S.prefs.spicy===0?'selected':''}>不辣</option>
          <option value="1" ${S.prefs.spicy===1?'selected':''}>微辣</option>
          <option value="2" ${S.prefs.spicy===2?'selected':''}>中辣</option>
        </select>
      </div>
      <div class="switch ${S.prefs.veg?'on':''}" data-act="toggleVeg" style="margin-bottom:16px"><span class="sw"><i></i></span><span>只要素菜（过滤含肉菜谱）</span></div>
      <div class="field"><label>忌口（逗号分隔，会写进菜谱提示）</label><input id="avoid" value="${esc(S.prefs.avoid)}" placeholder="香菜, 内脏"></div>
    </div>
    <div class="card">
      <div class="sec-t">数据</div>
      <div style="font-size:12.5px;line-height:2;color:var(--mut);margin-bottom:16px">
        数据保存在这台电脑的浏览器 localStorage，不联网、不上传。<br>
        当前 ${S.items.length} 件食材、${S.events.length} 条记录、${S.favs.length} 个收藏。
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn sm" data-act="exportJson">导出 JSON</button>
        <button class="btn sm" data-act="exportCsv">导出记录 CSV</button>
        <button class="btn sm" data-act="seed">重置为示例数据</button>
        <button class="btn sm danger" data-act="wipe">清空全部数据</button>
      </div>
      <div class="hr"></div>
      <div class="sec-t">当前版本</div>
      <div class="mono" style="font-size:11px;line-height:2;color:var(--mut)">
        v1.0 · 单文件前端<br>识别：词典模拟 / 可替换多模态<br>出菜：规则打分 + 菜谱库<br>存储：localStorage
      </div>
    </div>
  </div>`;
}

/* ---------- 关于 ---------- */
function vAbout(){
  const cards=[
    ['识别层','小票图片 → 定位 → 切行 → 品名归一 → 数量单价。真实难点是品名归一化词典：小油菜 / 上海青 / 油菜要归到同一类，否则保质期没法算。'],
    ['临期层','剩余天数 = 品类基准 × 存放位置系数 × 开封系数 − 已过天数。这一层刻意不接模型，数字必须确定、可解释、可被用户纠正。'],
    ['出菜层','菜谱库存成「食材组合 → 步骤」条目，按覆盖度、紧迫度、缺料数打分排序；模型只改写步骤说法，不允许凭空加入你没买的食材。'],
    ['数据层','图片与清单只留本机，不登录、不上传。换设备靠一次手动导出，而不是一个账号。']
  ];
  return `
  <div class="card" style="margin-bottom:14px">
    <div style="font-family:var(--serif);font-size:24px;font-weight:700;letter-spacing:.06em">拾鲜 SHIXIAN</div>
    <div style="font-size:13px;line-height:2;color:var(--mut);margin-top:10px;max-width:52em">
      一个把「买了什么、还剩几天、今晚做什么」串成一条线的 AI 生活助手。目标不是帮你记账，而是在你打开冰箱之前提示你。
    </div>
    <div class="hr"></div>
    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:1px;background:var(--line2);border:1px solid var(--line2)">
      ${[['赛道','T4 · AI 应用与软件开发赛'],['形态','Web · 单文件可运行'],['AI 能力','图像识别 / 智能推荐 / 规则推理'],['数据','本机存储 · 无外发']].map(([k,v])=>`
      <div style="background:var(--bg);padding:14px"> 
        <div class="mono" style="font-size:10px;color:var(--mut)">${k}</div>
        <div style="font-size:12.5px;margin-top:6px;line-height:1.7">${v}</div>
      </div>`).join('')}
    </div>
  </div>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
    ${cards.map(([k,v])=>`<div class="card"><div class="mono" style="font-size:10.5px;color:var(--acc);letter-spacing:.12em">${k}</div>
      <div style="font-size:13px;line-height:2;color:#C6C0B1;margin-top:10px">${v}</div></div>`).join('')}
  </div>
  <div class="card" style="margin-top:14px">
    <div class="sec-t">边界（答辩会问你）</div>
    <div style="font-size:12.5px;line-height:2;color:var(--mut)">
      1. 图片识别当前是内置词典模拟，页面上有标注；接入多模态模型只替换一个函数。<br>
      2. 保质期为品类经验值，不替代包装标注，用户可逐项修改。<br>
      3. 单机版无多人协作；家庭共享需要账号体系，属于下一阶段。
    </div>
  </div>`;
}

/* ============================================================
   渲染与路由
   ============================================================ */
const VIEWS={dashboard:vDashboard,upload:vUpload,fridge:vFridge,recipes:vRecipes,shopping:vShopping,stats:vStats,settings:vSettings,about:vAbout};

function currentView(){
  const h=location.hash.replace('#/','')||'dashboard';
  return VIEWS[h]?h:'dashboard';
}
function paint(){
  const v=currentView();
  $('#view').innerHTML=VIEWS[v]();
  $$('.nav-i').forEach(a=>a.classList.toggle('on',a.dataset.v===v));
  const [t,s]=TITLES[v];
  $('#pageTitle').textContent=t; $('#pageSub').textContent=s;
  $('#nDash').textContent=S.items.filter(i=>daysLeft(i)<=S.prefs.warnDays).length||'';
  $('#nFridge').textContent=S.items.length;
  $('#nShop').textContent=S.shopping.length||'';
  $('#sideVer').textContent='v1.0 · 本地';
  bindView(v);
}
function render(){ paint(); }

/* 视图内绑定 */
function bindView(v){
  if(v==='upload'){
    const inp=$('#fileInput'), drop=$('#drop');
    if(drop&&inp){
      inp.addEventListener('change',e=>{ if(e.target.files[0]) readFile(e.target.files[0]); });
      ['dragenter','dragover'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.add('over')}));
      ['dragleave','drop'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.remove('over')}));
      drop.addEventListener('drop',e=>{ const f=e.dataTransfer.files[0]; if(f) readFile(f); });
    }
    const box=$('#pasteBox');
    if(box) box.addEventListener('input',()=>{UI.paste=box.value});
    $$('[data-f]').forEach(el=>el.addEventListener('input',e=>{
      const i=+e.target.dataset.row, f=e.target.dataset.f;
      UI.parsed[i][f]= f==='price'? (parseFloat(e.target.value)||0) : e.target.value;
    }));
    $$('input[type=checkbox][data-row]').forEach(el=>el.addEventListener('change',e=>{
      UI.parsed[+e.target.dataset.row].on=e.target.checked;
    }));
  }
  if(v==='fridge'){
    const q=$('#q');
    if(q) q.addEventListener('input',e=>{
      UI.q=e.target.value;
      const l=$('#frList'); if(l) l.innerHTML=fridgeCards();
    });
    const s=$('#sort');
    if(s) s.addEventListener('change',e=>{UI.sort=e.target.value;paint()});
  }
  if(v==='settings'){
    const w=$('#warn'); if(w){w.addEventListener('input',e=>{$('#wv').textContent=e.target.value;S.prefs.warnDays=+e.target.value;save()});}
    const sp=$('#spicy'); if(sp){sp.addEventListener('change',e=>{S.prefs.spicy=+e.target.value;save()});}
    const av=$('#avoid'); if(av){av.addEventListener('input',e=>{S.prefs.avoid=e.target.value;save()});}
  }
}


/* ============================================================
   上传与解析
   ============================================================ */
const SAMPLE=`拾鲜便利 2026-11-28 19:42
小油菜 300g 3.90
鸡蛋 10枚 8.90
鸡胸肉 400g 9.80
番茄 3个 6.50
北豆腐 1盒 4.50
香菇 200g 5.60
挂面 500g 5.90
牛奶 1L 12.90
合计 8 项 58.00`;

function readFile(file){
  UI.file=file; UI.parsed=[]; UI.status=''; UI.progress=0;
  const reader=new FileReader();
  if(file.type.startsWith('text')||/\.(txt|csv)$/i.test(file.name)){
    reader.onload=()=>{
      UI.paste=String(reader.result||'');
      UI.url=''; UI.status='已读取文本文件 '+(file.size/1024).toFixed(1)+' KB';
      UI.tab='txt';
      paint();
      toast('文本已读取，点「解析文本」');
    };
    reader.readAsText(file,'utf-8');
    return;
  }
  reader.onload=()=>{
    UI.url=String(reader.result);
    UI.status='已载入图片 '+(file.size/1024).toFixed(1)+' KB · 未上传服务器';
    paint();
  };
  if(file.size>8*1024*1024){ toast('文件超过 8MB，换一张小一点的'); return; }
  reader.readAsDataURL(file);
}

function parseReceipt(text){
  const out=[];
  String(text).split(/\r?\n/).forEach(line=>{
    let l=line.trim().replace(/\s+/g,' ');
    if(!l) return;
    if(/^(拾鲜|小票号|票号|单号|订单号?|流水号|交易号|合计|总计|小计|应付|实付|找零|优惠|折扣|会员|积分|收银|日期|时间|欢迎|谢谢|数量|品名|单价|金额|税率?|发票|电话|地址|门店|编码|微信|支付宝|NO|No)/.test(l)) return;
    if(/^\d{4}[-/.]\d{1,2}[-/.]\d{1,2}/.test(l)) return;
    if(/^\d{6,}/.test(l)) return;
    const parts=l.split(' ');
    if(parts.length<2) return;
    const lastRaw=parts[parts.length-1];
    if(!/^[¥￥]?[\d.,]+$/.test(lastRaw)) return;
    const amount=parseFloat(lastRaw.replace(/[^\d.]/g,''));
    if(!isFinite(amount)||amount<=0||amount>999) return;
    // 兼容三种真实小票格式：品名 规格 金额 / 品名 数量 金额 / 品名 数量 单价 金额
    let qty=1, cut=1, price=amount;
    const p2=parts[parts.length-2], p3=parts[parts.length-3], isNum=x=>!!x&&/^[¥￥]?[\d.]+$/.test(x);
    if(/^\d{1,2}$/.test(p2)){
      const q=+p2;
      if(q>1&&q<=20){ qty=q; cut=2; price=+(amount/qty).toFixed(2); }
    }else if(isNum(p2)){
      const unit=parseFloat(p2.replace(/[^\d.]/g,''));
      if(unit>0&&unit<=999&&unit<=amount+0.001){
        price=unit; cut=2;
        const q=Math.round(amount/unit);
        if(q>=1&&q<=50) qty=q;
        if(/^\d{1,2}$/.test(p3)) cut=3;
      }
    }
    let name=parts.slice(0,parts.length-cut).join(' ').trim();
    if(!name) return;
    if(/^[\d.¥￥]+$/.test(name)) return;
    if(/\d{4,}/.test(name)) return;
    let spec='';
    const m=name.match(/([\d.]+)\s*(kg|g|ml|L|个|盒|袋|枚|瓶|把|斤)/i);
    if(m){ spec=m[0]; name=name.replace(m[0],'').trim(); }
    const cat=guessCat(name);
    out.push({name,spec:spec||'',price,cat,on:true,shelfDays:guessShelf(name)});
  });
  return out;
}

/* ============================================================
   动作分发
   ============================================================ */
document.addEventListener('click',e=>{
  const t=e.target.closest('[data-act]');
  if(!t) return;
  const act=t.dataset.act;
  const id=t.dataset.id;

  switch(act){
    case 'tab': UI.tab=t.dataset.tab; paint(); break;

    case 'clearFile': UI.file=null; UI.url=''; UI.parsed=[]; UI.status=''; UI.progress=0; paint(); break;

    case 'fillSample': { UI.paste=SAMPLE; UI.tab='txt'; paint(); break; }

    case 'parseText': {
      const txt=UI.paste||'';
      const rows=parseReceipt(txt);
      if(!rows.length){ toast('没解析出内容，检查格式：品名 规格 单价'); break; }
      UI.parsed=rows; paint(); toast('解析出 '+rows.length+' 项，核对后入库');
      break;
    }

    case 'ocr': {
      if(!UI.file){ toast('先选一张小票'); break; }
      UI.busy=true; UI.status='正在定位票据边缘…'; UI.progress=18; paint();
      setTimeout(()=>{ UI.status='切分 8 行…'; UI.progress=46; paint(); },650);
      setTimeout(()=>{ UI.status='品名归一化…'; UI.progress=72; paint(); },1250);
      setTimeout(()=>{
        UI.parsed=parseReceipt(SAMPLE);
        UI.status='识别 8 项 · 演示词典结果 · 可逐行修改';
        UI.progress=100; UI.busy=false; paint();
        toast('识别完成，核对后点「确认入库」');
      },1900);
      break;
    }

    case 'delRow': UI.parsed.splice(+t.dataset.row,1); paint(); break;

    case 'commit': {
      const rows=UI.parsed.filter(p=>p.on!==false);
      if(!rows.length){ toast('没有勾选的条目'); break; }
      rows.forEach(p=>{
        const shelf=p.shelfDays||guessShelf(p.name);
        const exist=S.items.find(x=>x.name===p.name);
        if(exist){
          exist.buyDate=iso(); exist.shelfDays=shelf; exist.opened=false;
          exist.price=p.price||exist.price; exist.spec=p.spec||exist.spec;
          exist.qty=(exist.qty||1)+1;
          S.events.push({id:uid(),type:'purchase',name:exist.name,cat:exist.cat,price:p.price||0,ts:iso(),urgent:false});
          return;
        }
        const it={id:uid(),name:p.name,cat:p.cat,spec:p.spec||'',qty:1,price:p.price||0,buyDate:iso(),
          shelfDays:shelf,storage:'冷藏',opened:false};
        S.items.push(it);
        S.events.push({id:uid(),type:'purchase',name:it.name,cat:it.cat,price:it.price,ts:iso(),urgent:false});
      });
      save();
      UI.parsed=[]; UI.file=null; UI.url=''; UI.status=''; UI.progress=0; UI.paste='';
      toast(rows.length+' 项已入库，同名食材已自动合并');
      location.hash='#/fridge';
      break;
    }

    case 'eat':
    case 'waste': {
      const it=S.items.find(x=>x.id===id); if(!it) break;
      addEvent(act,it);
      S.items=S.items.filter(x=>x.id!==id);
      UI.sel.delete(id); save(); paint();
      toast((act==='eat'?'已记为吃掉：':'已记为丢弃：')+it.name);
      break;
    }

    case 'opened': {
      const it=S.items.find(x=>x.id===id); if(!it) break;
      it.opened=!it.opened; save(); paint();
      toast(it.opened?'已标记开封，剩余天数按 0.72 倍重算':'已撤销开封');
      break;
    }

    case 'edit': { const it=S.items.find(x=>x.id===id); if(it) openItemModal(it); break; }

    case 'add': openItemModal(null); break;

    case 'cat': UI.cat=t.dataset.cat; paint(); break;

    case 'sel': {
      if(UI.sel.has(id)) UI.sel.delete(id); else UI.sel.add(id);
      paint(); break;
    }
    case 'selClear': UI.sel.clear(); paint(); break;

    case 'gen': {
      if(!UI.sel.size){ toast('先在左边选两样'); break; }
      paint(); toast('已按 覆盖度 / 紧迫度 / 缺料数 排序');
      break;
    }

    case 'fav': {
      const n=t.dataset.name;
      if(S.favs.includes(n)) S.favs=S.favs.filter(x=>x!==n); else S.favs.push(n);
      save(); paint(); break;
    }
    case 'unfav': { S.favs=S.favs.filter(x=>x!==t.dataset.name); save(); paint(); break; }

    case 'addShop': {
      const name=t.dataset.name;
      const rec=recommend().find(x=>x.r.name===name);
      if(!rec) break;
      rec.missing.forEach(m=>{
        if(!S.shopping.some(s=>s.name===m)) S.shopping.push({id:uid(),name:m,note:'来自「'+name+'」',done:false});
      });
      save(); toast('缺料已加入采购清单'); break;
    }
    case 'shopToggle': { const it=S.shopping.find(x=>x.id===id); if(it){it.done=!it.done;save();paint();} break; }
    case 'shopDel': { S.shopping=S.shopping.filter(x=>x.id!==id); save(); paint(); break; }
    case 'shopClear': { S.shopping=S.shopping.filter(x=>!x.done); save(); paint(); toast('已清除勾选项'); break; }
    case 'shopExport': {
      const txt='拾鲜 · 采购清单\n'+S.shopping.map(s=>`[${s.done?'x':' '}] ${s.name}${s.note?'  —— '+s.note:''}`).join('\n');
      download('拾鲜-采购清单.txt',txt,'text/plain;charset=utf-8'); break;
    }

    case 'toggleVeg': { S.prefs.veg=!S.prefs.veg; save(); paint(); break; }

    case 'seed': { S=seedState(); save(); paint(); toast('已载入示例数据（8 件食材 + 记录）'); break; }
    case 'wipe': {
      S={items:[],events:[],prefs:{warnDays:3,spicy:1,veg:false,avoid:''},favs:[],shopping:[],seeded:false};
      save(); paint(); toast('数据已清空，现在是干净的初始态'); break;
    }
    case 'exportJson': { download('拾鲜-数据.json',JSON.stringify(S,null,2),'application/json'); break; }
    case 'exportCsv': {
      const head='日期,类型,品名,品类,金额\n';
      const body=S.events.map(e=>`${e.ts},${e.type},${e.name},${e.cat},${e.price}`).join('\n');
      download('拾鲜-记录.csv','\uFEFF'+head+body,'text/csv;charset=utf-8'); break;
    }
  }
});

function download(name,content,type){
  const blob=new Blob([content],{type});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob); a.download=name; document.body.appendChild(a); a.click();
  setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1500);
}


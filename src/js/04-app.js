
/* ============================================================
   食材表单弹窗
   ============================================================ */
function openItemModal(it){
  const edit=!!it;
  const cats=Object.keys(CATS).concat(['其他']);
  $('#modalBox').innerHTML=`
    <div class="modal-h"><b>${edit?'编辑食材':'添加食材'}</b><button class="btn sm ghost" data-act="closeModal">×</button></div>
    <form id="itemForm">
      <div class="modal-b">
        <div class="form-grid">
          <div class="field"><label>名称</label><input name="name" value="${it?esc(it.name):''}" placeholder="例如 小油菜" required></div>
          <div class="field"><label>规格</label><input name="spec" value="${it?esc(it.spec||''):''}" placeholder="300g / 1盒"></div>
          <div class="field"><label>品类</label><select name="cat">${cats.map(c=>`<option ${it&&it.cat===c?'selected':''}>${c}</option>`).join('')}</select></div>
          <div class="field"><label>单价（元）</label><input name="price" type="number" step="0.1" value="${it?it.price:''}" placeholder="3.9"></div>
          <div class="field"><label>购买日期</label><input name="buyDate" type="date" value="${it?it.buyDate:iso()}"></div>
          <div class="field"><label>保质天数（冷藏基准）</label><input name="shelfDays" type="number" value="${it?it.shelfDays:''}" placeholder="留空自动"></div>
          <div class="field"><label>存放位置</label><select name="storage">${['冷藏','冷冻','常温'].map(s=>`<option ${it&&it.storage===s?'selected':''}>${s}</option>`).join('')}</select></div>
          <div class="field"><label>状态</label><select name="opened"><option value="0" ${it&&it.opened?'':'selected'}>未开封</option><option value="1" ${it&&it.opened?'selected':''}>已开封</option></select></div>
        </div>
      </div>
      <div class="modal-f"><button type="button" class="btn ghost" data-act="closeModal">取消</button><button class="btn pri" type="submit">${edit?'保存':'添加'}</button></div>
    </form>`;
  $('#modal').classList.add('on');
  $('#itemForm').addEventListener('submit',ev=>{
    ev.preventDefault();
    const f=new FormData(ev.target);
    const name=(f.get('name')||'').trim(); if(!name) return;
    const cat=f.get('cat');
    const shelf=+f.get('shelfDays') || (CATS[cat]?CATS[cat].days:guessShelf(name));
    const data={name,cat,spec:(f.get('spec')||'').trim(),price:parseFloat(f.get('price'))||0,
      buyDate:f.get('buyDate')||iso(),shelfDays:shelf,storage:f.get('storage')||'冷藏',opened:f.get('opened')==='1'};
    if(edit){ Object.assign(it,data); }
    else{
      const nw=Object.assign({id:uid()},data);
      S.items.push(nw);
      S.events.push({id:uid(),type:'purchase',name:nw.name,cat:nw.cat,price:nw.price,ts:iso(),urgent:false});
    }
    save(); closeModal(); paint(); toast(edit?'已保存':'已添加 '+name);
  });
  setTimeout(()=>{const n=$('#itemForm [name=name]'); n&&n.focus()},50);
}
document.addEventListener('click',e=>{ if(e.target.id==='modal'||e.target.closest('[data-act="closeModal"]')) closeModal(); });
function closeModal(){ $('#modal').classList.remove('on'); }
document.addEventListener('keydown',e=>{ if(e.key==='Escape') closeModal(); });

/* ============================================================
   启动
   ============================================================ */
window.addEventListener('hashchange',paint);
boot(); paint();

/* ---------- 背景粒子（低饱和、慢速，不抢内容） ---------- */
(function(){
  var c=document.getElementById('bg'); if(!c) return;
  var g=c.getContext('2d'), W=0,H=0, ps=[], N=52, LINK=132;
  function fit(){
    var d=window.devicePixelRatio||1;
    W=c.clientWidth||window.innerWidth; H=c.clientHeight||window.innerHeight;
    c.width=Math.floor(W*d); c.height=Math.floor(H*d);
    g.setTransform(d,0,0,d,0,0);
  }
  fit(); window.addEventListener('resize',fit);
  for(var i=0;i<N;i++) ps.push({x:Math.random()*W,y:Math.random()*H,vx:(Math.random()-.5)*.16,vy:(Math.random()-.5)*.16,r:Math.random()*1.5+.4});
  function tick(){
    g.clearRect(0,0,W,H);
    for(var i=0;i<ps.length;i++){
      var p=ps[i]; p.x+=p.vx; p.y+=p.vy;
      if(p.x<-8)p.x=W+8; if(p.x>W+8)p.x=-8;
      if(p.y<-8)p.y=H+8; if(p.y>H+8)p.y=-8;
      g.beginPath(); g.arc(p.x,p.y,p.r,0,6.2832);
      g.fillStyle='rgba(208,108,60,.34)'; g.fill();
    }
    for(var a=0;a<ps.length;a++)for(var b=a+1;b<ps.length;b++){
      var dx=ps[a].x-ps[b].x, dy=ps[a].y-ps[b].y, d2=dx*dx+dy*dy;
      if(d2<LINK*LINK){
        g.strokeStyle='rgba(126,154,104,'+((1-Math.sqrt(d2)/LINK)*.17)+')';
        g.lineWidth=1; g.beginPath(); g.moveTo(ps[a].x,ps[a].y); g.lineTo(ps[b].x,ps[b].y); g.stroke();
      }
    }
    requestAnimationFrame(tick);
  }
  tick();
})();

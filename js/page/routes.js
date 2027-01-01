// ---- 供給経路のボトルネック (routes): from feedstock through separation to Japan ----
// The tab's heading is in index.html. Which project separates where is in data/routes.json:
//   routes      forecast source -> project, origin, separation (keys of js/page/names.js; null = not known) and kind
//               (site = facility identified, plan = planned or proposed, gap = separation site unconfirmed).
//               These describe the separation stage only; they are not judgements on contractual certainty.
//   separation  project -> what is published about where its product would be separated, with sources;
//               brief is shown on the route while the site is undecided
(() => {
  if (document.documentElement.classList.contains('yf-embed')) return; // the report's figure windows show other tabs
  const { num, tons, pct, add, button, choose, metrics, elementTab } = window.yfUI;
  const flags=e=>window.yfElFlag(e,e,'');
  const statusName={site:yfT('施設を特定'),plan:yfT('計画・構想'),gap:yfT('分離先未確認'),imports:yfT('輸入集計')};

  elementTab('routes',{
    state:{e:'Y',scenario:'基本',year:2026,spec:true,cn:true,omit:new Set()},
    picked(s){s.omit.clear()},
    period:(controls,s,refresh)=>choose(controls,yfT('対象年'),yfFCYears.map(y=>[y,String(y)]),s.year,v=>{s.year=v;refresh()}),
    draw(el,{state:s,demand,rows,refresh}){
      const info=dash.data('routes');
      if(info.status!=='ok'){add(el,'p','yf-muted',yfT('予測データと年間需要を確認してください。'));return}
      const {separation}=info.data,items=routeItems(rows,s,info.data.routes);
      const sum=filter=>d3.sum(items.filter(filter),v=>v.volume);
      // total: the routes that are ticked; base: all of them; top: the largest one ticked
      const flow={items,demand,total:sum(v=>v.on),base:sum(()=>true),exposed:sum(v=>v.on&&v.kind==='gap'),top:items.find(v=>v.on&&v.volume>0)};
      summaryCards(el,s,flow);
      flowChart(el,s,flow,separation,refresh);
      basis(el,s,items,separation);
    }
  });

  function routeItems(rows,s,routes){
    return rows.filter(a=>(s.spec||!a.spec)&&(s.cn||!yfFCIsCN(a.source))).map(a=>{
      const name=a.source.replace('（日本向け）','');
      const {project:id=null,origin=null,separation:facility=null,kind='imports'}=routes[name]||{};
      return {a,id,name,origin,facility,kind,volume:yfFCVolume(a,s.year),on:!s.omit.has(name)};
    }).sort((a,b)=>b.volume-a.volume);
  }
  function summaryCards(el,s,{demand:d,total,base,exposed}){
    metrics(el,[
      [yfT('日本向け供給'),tons(total),yfT('需要')+' '+tons(d),'key'],
      [yfT('需要充足率'),pct(total,d),yfT('全経路を含む場合')+' '+pct(base,d),total<d?'warn':''],
      [yfT('不足量'),tons(Math.max(0,d-total)),s.year+' · '+yfT(s.scenario),total<d?'warn':''],
      [yfT('分離先未確認の案件分'),tons(exposed),yfT('輸入集計を除く'),exposed?'warn':'']
    ]);
  }

  function flowChart(el,s,flow,separation,refresh){
    const {items,demand:d,total,top}=flow;
    const heading=add(el,'h2','an-elhead');heading.append(flags(s.e),yfTf('{y}年：原料から日本向け供給まで',{y:s.year}));
    const chart=add(el,'div','yf-panel');
    legendBar(chart,s,items,refresh);
    add(chart,'p','yf-muted',yfT('帯の色は元素、太さは日本向け試算量、枠の色は分離先の区分を表します。チェックを外すとその経路の供給が止まった場合を試算します。'));
    if(items.some(v=>v.id==='longonjo'))add(chart,'p','yf-muted',yfT('LongonjoはインドのTREIで分離する構想を仮定しています。'));
    lossNote(chart,s,flow);
    const head=add(chart,'div','route-row route-head');
    for(const t of [yfT('原料・案件'),yfT('分離・精製','routes'),yfT('日本向け（t/年）')])add(head,'span','',t);
    const box=add(chart,'div','route-flow');
    box.style.setProperty('--flow',yfElColor(s.e)); // the ribbons have the element's colour; the boxes, that of the separation stage
    const lines=items.map((v,i)=>routeLine(box,s,v,total,separation[v.id],()=>{
      refresh();el.querySelectorAll('[data-route]')[i]?.focus({preventScroll:true});
    }));
    ribbons(box,lines,total,top);
    if(top){
      const note=add(chart,'div','route-impact');
      add(note,'b','',yfTf('{name} が停止した場合',{name:top.origin?yfSiteText(top.origin):yfT(top.name)}));
      add(note,'span','',yfT('充足率')+'  '+pct(total,d)+' → '+pct(total-top.volume,d));
      add(note,'span','',yfT('不足')+'  '+tons(Math.max(0,d-total+top.volume)));
    }
    add(chart,'p','yf-muted',yfT('数値は四捨五入した整数のため、合計が合わないことがあります。分離先の区分は収録資料に基づく概略です。帯は設備の実流量や確定契約量ではありません。同じ設備の能力制約、代替調達、工程間の損失は未反映です。'));
  }
  function legendBar(chart,s,items,refresh){
    const bar=add(chart,'div','an-row');
    const legend=add(bar,'div','yf-legend');
    const reset=button(bar,'yf-linkbtn',yfT('全経路を復旧'));
    reset.disabled=!s.omit.size;
    reset.onclick=()=>{s.omit.clear();refresh()};
    for(const [k,label] of Object.entries(statusName))if(items.some(v=>v.kind===k)){
      const entry=add(legend,'span','route-'+k);
      add(entry,'i','sw route-key');entry.append(label);
    }
  }
  // what the routes left out change
  function lossNote(chart,s,{demand:d,total,base}){
    const impact=add(chart,'div','route-impact');
    impact.setAttribute('aria-live','polite');
    impact.hidden=!s.omit.size;
    add(impact,'b','',yfT('供給減少量')+'  '+tons(base-total));
    add(impact,'span','',yfT('充足率')+'  '+pct(base,d)+' → '+pct(total,d));
    add(impact,'span','',yfT('不足量')+'  '+tons(Math.max(0,d-base))+' → '+tons(Math.max(0,d-total)));
  }
  // One route: its check box and origin, the separation stage and the amount for Japan
  function routeLine(box,s,v,total,separator,changed){
    const line=add(box,'div','route-row route-'+v.kind+(v.on?'':' off'));
    const left=add(line,'label');
    const cb=add(left,'input');cb.type='checkbox';cb.checked=v.on;
    cb.dataset.route=v.name;cb.onchange=()=>{
      cb.checked?s.omit.delete(v.name):s.omit.add(v.name);
      changed();
    };
    const source=add(left,'div');
    if(v.origin)source.append(yfSiteNode(v.origin,[s.e]));
    else{add(source,'b','',yfT(v.name));source.append(flags(s.e))}
    const stage=add(line,'div','stage');
    if(v.facility)stage.append(yfSiteNode(v.facility,[s.e]));
    else add(stage,'b','',v.kind==='gap'?statusName.gap:yfT('個別経路不明'));
    if(v.kind==='gap'&&separator?.brief)add(stage,'small','',separator.brief);
    if(v.kind!=='gap')add(stage,'small','',statusName[v.kind]);
    const right=add(line,'div','dest');
    add(right,'b','',num(v.on?v.volume:0));
    add(right,'small','',v.on?pct(v.volume,total):yfT('除外'));
    return {line,left,stage,right,v};
  }
  // Join the columns with ribbons using measured row boundaries, even after label wrapping.
  function ribbons(box,lines,total,top){
    const svg=d3.select(box).append('svg').attr('aria-hidden',true);
    const rect=box.getBoundingClientRect();
    const scale=top?Math.min(44/top.volume,Math.max(0,rect.height-8)/total):0;
    let destY=(rect.height-total*scale)/2;
    for(const {line,left,stage,right,v} of lines){
      if(!v.on||v.volume<=0)continue;
      const y=line.offsetTop+line.offsetHeight/2, thick=v.volume*scale;
      const g=svg.append('g');
      const ribbon=(x0,x1,end)=>{
        const m=(x0+x1)/2,h=thick/2;
        g.append('path').attr('d',`M${x0} ${y-h} C${m} ${y-h} ${m} ${end-h} ${x1} ${end-h} v${thick} C${m} ${end+h} ${m} ${y+h} ${x0} ${y+h}Z`).attr('fill','var(--flow)').attr('opacity',.32);
        g.append('path').attr('d',`M${x0} ${y} C${m} ${y} ${m} ${end} ${x1} ${end}`).attr('fill','none').attr('stroke','var(--flow)').attr('stroke-dasharray',v.kind==='gap'?'4 3':null);
      };
      ribbon(left.offsetLeft+left.offsetWidth,stage.offsetLeft,y);
      ribbon(stage.offsetLeft+stage.offsetWidth,right.offsetLeft-4,y);
      ribbon(right.offsetLeft+right.offsetWidth,rect.width-4,destY+thick/2);
      g.append('rect').attr('x',rect.width-5).attr('width',5).attr('y',destY).attr('height',thick).attr('fill','var(--flow)').attr('stroke',thick>4?'var(--color-bg)':null);
      destY+=thick;
    }
  }

  function basis(el,s,items,separation){
    add(el,'h2','',yfT('案件別の根拠と前提'));
    const details=add(el,'div','yf-panel an-basis');
    const projects=dash.data('jp_projects').data||[];
    items.forEach(v=>{
      const p=projects.find(p=>p.id===v.id);
      const row=add(details,'details');
      const sum=add(row,'summary');
      if(v.id)sum.append(yfSiteNode(v.id,[s.e]));else add(sum,'span','',yfT(v.name));
      add(sum,'span','route-sum',tons(v.volume)+(v.a.spec?'　'+yfT('未確定'):''));
      if(p)add(row,'p','',p.summary+' '+p.detail);
      const separator=separation[v.id];
      if(separator){
        const text=add(row,'p','route-sep');
        add(text,'b','',yfT('分離・精製先（2026年12月29日調査）'));
        text.append(separator.text);
        const refs=add(row,'div','an-row route-refs');
        separator.refs.forEach((url,i)=>{const a=add(refs,'a','',yfTf('出典 {n} ↗',{n:i+1}));a.href=url;a.target='_blank';a.rel='noopener noreferrer'});
      }
      add(row,'p','yf-muted',v.a.basis);
      if(p){
        const link=add(row,'button','yf-linkbtn',yfT('世界地図で確認'));
        link.onclick=()=>{yfShowTab('map');window.scrollTo(0,0);yfMapPick(v.id)};
      }
    });
  }
})();

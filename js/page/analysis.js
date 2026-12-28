// ---- 必要在庫分析 (inventory), 供給経路のボトルネック (routes), 開発案件の計画と実績 (progress; its main view is in progress.js) ----
// The tabs' headings are in index.html. The controls are made once, so a redraw keeps the keyboard focus.
// The words made here carry their translations with them: T(日本語, English, 中文).
(() => {
  if (document.documentElement.classList.contains('yf-embed')) return; // the report's figure windows show other tabs
  const T = (ja,en,zh) => ({ja,en,zh})[window.yfLang] || ja;
  const num1 = v => v > 0 && v < .05 ? '<0.05' : v.toLocaleString('en-US',{maximumFractionDigits:1});
  // Stock and routes show whole numbers. A small amount reads '<1' so that it is not taken for zero.
  const num = v => v > 1e-6 && v < .5 ? '<1' : Math.round(v).toLocaleString('en-US');
  const tons = v => num(v)+' t';
  const yfElFlags = e => window.yfElFlag(e,e,'');
  // Demand that is not met never reads 100%.
  const pct = (v,d) => d ? (window.yfMet(v,d) ? Math.round(v/d*100) : Math.min(99,Math.round(v/d*100)))+'%' : '—';
  const add = (node,tag,cls='',text) => {
    const n = document.createElement(tag);
    if(cls)n.className=cls;
    if(text!=null)n.textContent=text;
    node.append(n);
    return n;
  };
  // the page's own controls: one of several (solid) and on/off (a ticked chip); see css/app.css .yf-seg
  function group(bar,title){
    const box=add(bar,'div');add(box,'span','lbl',title);
    const seg=add(box,'span','yf-seg');seg.setAttribute('role','group');seg.setAttribute('aria-label',title);
    return seg;
  }
  const button=(seg,cls,text)=>{const b=add(seg,'button',cls,text);b.type='button';return b};
  function choose(bar,title,items,value,onchange){
    const seg=group(bar,title);
    for(const [v,text,el] of items){
      const b=button(seg,'',el?null:text);
      if(el){b.dataset.el=el;add(b,'i','yf-eldot');b.append(text)}
      b.dataset.value=v;b.setAttribute('aria-pressed',String(v===value));
      b.onclick=()=>{for(const x of seg.children)x.setAttribute('aria-pressed',String(x===b));onchange(v)};
    }
    return seg;
  }
  for(const id of ['inventory','routes']){
    const inv=id==='inventory',controls=document.getElementById(id+'-controls');
    dash.draw(id,{mount(){
      const state={e:inv?'Y':'NdPr',scenario:'基本',year:inv?2027:2032,spec:true,cn:inv,step:12,months:8,cut:0,rate:100,omit:new Set()};
      const refresh=()=>dash.draw(id);
      const set=key=>v=>{state[key]=v;refresh()};
      choose(controls,T('元素','Element','元素'),yfShEls.map(([e])=>[e,e,e]),state.e,v=>{state.omit.clear();set('e')(v)});
      choose(controls,yfT('シナリオ'),['楽観','基本','悲観'].map(v=>[v,yfT(v)]),state.scenario,set('scenario'));
      choose(controls,inv?T('起点（年初）','Start (beginning of year)','起点（年初）'):T('対象年','Year','年份'),yfFCYears.map(y=>[y,String(y)]),state.year,set('year'));
      const include=group(controls,T('計算に含める','Include','计入'));
      const toggle=(key,text)=>{
        const b=button(include,'yf-chip',text);b.setAttribute('aria-pressed',String(state[key]));
        b.onclick=()=>{state[key]=!state[key];b.setAttribute('aria-pressed',String(state[key]));refresh()};
        return b;
      };
      toggle('spec',T('見通し未確定の案件','Projects with an uncertain outlook','前景未定的项目'));
      const cn=toggle('cn',yfT('中国産迂回輸入分（Y）'));
      let rate;
      if(inv){
        choose(controls,T('集計単位','Interval','统计周期'),[[12,T('年度','Year','年度')],[3,T('四半期','Quarter','季度')],[1,T('月次','Month','月度')]],state.step,set('step'));
        const more=document.getElementById('inventory-sliders');
        const slider=(key,title,max,unit)=>{
          const label=add(more,'label'),cap=add(label,'span','',title),out=add(cap,'b','',state[key]+unit),input=add(label,'input');
          input.type='range';input.min=0;input.max=max;input.step=1;input.value=state[key];
          input.oninput=()=>{state[key]=+input.value;out.textContent=input.value+unit;refresh()};
          return label;
        };
        slider('months',T('仮の初期在庫','Assumed starting stock','假设的期初库存'),84,T('か月',' months','个月'));
        slider('cut',T('需要削減率','Demand reduction','需求削减率'),80,'%');
        rate=slider('rate',T('中国産迂回輸入の維持率','Re-routed imports of Chinese origin retained','中国产迂回进口保留率'),100,'%');
      }
      return {state,refresh,cn,rate};
    },update(el,{state:s,refresh,cn,rate}){
      cn.hidden=s.e!=='Y';
      if(rate)rate.hidden=cn.hidden||!s.cn;
      el.replaceChildren();
      const raw=dash.data('forecast_assumptions'),d=yfShDemand(s.e);
      if(raw.status!=='ok'||!d){add(el,'p','yf-muted',T('予測データと年間需要を確認してください。','Check forecast data and annual demand.','请检查预测数据和年度需求。'));return}
      const rows=yfFCAssump(raw.data).filter(a=>a.element===s.e&&a.scenario===s.scenario);
      if(inv)inventory(el,s,d,rows);
      else routes(el,s,d,rows,refresh);
    }});
  }
  projectProgress(document.getElementById('progress'));
  function metrics(el,items){
    const cards=add(el,'div','an-cards');cards.setAttribute('aria-live','polite');
    for(const [title,value,note,tone] of items){
      const c=add(cards,'div','yf-panel '+(tone||''));
      add(c,'div','',title);add(c,'strong','',value);add(c,'small','',note);
    }
    return cards;
  }
  function table(el,heads,body){
    const table=add(add(el,'div','yf-tablewrap an-table'),'table','yf-table');
    const header=table.createTHead().insertRow();
    heads.forEach(v=>add(header,'th','',v).scope='col');
    const tb=table.createTBody();
    for(const values of body){
      const tr=tb.insertRow();
      values.forEach((v,i)=>add(tr,i?'td':'th','',v));
    }
  }
  // The smallest cut in demand that keeps stock from running out from s.year to the last year, for one element under the
  // chosen conditions. Supply is even within a year, so stock is tightest at a year-end: demand may not exceed
  // (starting stock + supply so far) / years elapsed at any of them. The rate is rounded up to a whole % so that it is enough.
  function cutNeeded(e,s){
    const d=yfShDemand(e);
    if(!d)return null;
    const rows=yfFCAssump(dash.data('forecast_assumptions').data).filter(a=>a.element===e&&a.scenario===s.scenario&&(s.spec||!a.spec));
    let have=d*s.months/12,most=Infinity,year=null;
    yfFCYears.filter(y=>y>=s.year).forEach((y,i)=>{
      have+=rows.reduce((v,a)=>v+yfFCVolume(a,y)*(yfFCIsCN(a.source)?(s.cn?s.rate/100:0):1),0);
      if(have/(i+1)<most-1e-9){most=have/(i+1);year=y}
    });
    const rate=Math.min(100,Math.max(0,Math.ceil((1-most/d)*100-1e-9)));
    return {d,rate,left:d*(1-rate/100),year};
  }
  function inventory(el,s,d,rows){
    const years=yfFCYears.filter(y=>y>=s.year), demand=d*(1-s.cut/100), initial=d*s.months/12;
    const months=v=>num(v/d*12)+T('か月分',' months','个月');
    // Carry surplus forward. Unmet demand is recorded once and is not back-ordered.
    function run(spec,cn){
      let net=0,required=0,stock=initial,totalLoss=0,first=null,peak=null;
      const monthly=[];
      const annual=years.map(year=>{
        const supply=rows.reduce((v,a)=>v+(!spec&&a.spec?0:yfFCVolume(a,year)*(yfFCIsCN(a.source)?cn:1)),0);
        const before=required,opening=net;
        net+=demand-supply;
        if(net>required+1e-8){required=net;peak=year}
        let loss=0;
        for(let m=1;m<=12;m++){
          stock+=(supply-demand)/12;
          if(stock< -1e-8){loss-=stock;if(!first)first=year+'/'+String(m).padStart(2,'0')}
          monthly.push({year,m,required:Math.max(before,opening+(demand-supply)*m/12),stock:Math.max(0,stock),loss:stock< -1e-8?-stock:0});
          stock=Math.max(0,stock);
        }
        totalLoss+=loss;
        return {year,supply,stock,loss,required};
      });
      return {monthly,annual,required,first,peak,totalLoss};
    }
    const current=run(s.spec,s.cn?s.rate/100:0);
    const {annual,required,first,totalLoss,peak}=current;
    metrics(el,[
      [T('最低必要在庫','Minimum stock required','最低必要库存'),tons(required),months(required)+(peak?' · '+peak+T('年末に最大',' (peak at year-end)','年末达到峰值'):''),'key'],
      [T('仮の初期在庫','Assumed starting stock','假设的期初库存'),tons(initial),months(initial)],
      [T('最初の供給不足','First shortfall','首次短缺'),first||T('期間内なし','None','期间内无'),(s.cut?T('削減後の年間需要','Annual demand after the reduction','削减后的年需求'):T('年間需要','Annual demand','年需求'))+' '+tons(demand),first?'warn':''],
      [T('累積未充足量','Cumulative unmet demand','累计未满足需求'),tons(totalLoss),s.year+' – '+years.at(-1),totalLoss?'warn':'']
    ]);
    const c=cutNeeded(s.e,s);
    metrics(el,[
      [T('必要な削減率','Reduction needed','所需削减率'),c.rate?c.rate+'%':T('削減不要','None needed','无需削减'),T('期間内に供給不足を出さない最小の率','Smallest cut that avoids a shortage in the period','期间内不出现供应短缺的最小削减率'),c.rate?'warn':''],
      [T('年間実需','Actual annual demand','年实际需求'),tons(c.d),T('削減前','Before the reduction','削减前')],
      [T('削減後の年間需要','Annual demand after the reduction','削减后的年需求'),tons(c.left),c.rate?T('必要な削減率を当てはめた場合','With the reduction needed applied','按所需削减率计算'):T('削減なし','No reduction','不削减')],
      [T('最も厳しい時点','Tightest point','最紧张的时点'),c.rate?T(c.year+'年末','End of '+c.year,c.year+'年末'):'—',c.rate?T('必要な削減率を決める年末','The year-end that sets the reduction','决定所需削减率的年末'):T('期間内に不足なし','No shortage in the period','期间内无短缺')]
    ]).classList.add('an-cuts');
    const step=s.step, count=years.length*12;
    const label=i=>step===12?String(s.year+i/12):Math.floor(s.year+i/12)+(step===3?' Q'+(i%12/3+1):'/'+String(i%12+1).padStart(2,'0'));
    const periods=d3.range(0,count,step);
    // The lines take the colour of the chosen element: the selected conditions in the colour itself, the two
    // comparisons in a darker and a greyer shade of it, each with its own dash. Figures use a shade dark enough to read.
    const el0=yfElColor(s.e), shade=(p,c)=>`color-mix(in srgb, ${el0} ${p}%, var(${c}))`;
    const series=[
      [T('選択条件','Selected conditions','所选条件'),current,el0,''],
      [T('未確定案件・中国産なし','No uncertain projects or Chinese-origin supply','不含前景未定项目及中国产'),run(false,0),shade(45,'--color-fg'),'6 4'],
      [T('未確定案件あり・中国産なし','With uncertain projects, no Chinese-origin supply','含前景未定项目、不含中国产'),run(true,0),shade(50,'--color-fg-muted'),'2 4']
    ].filter(([,a],i,all)=>!all.slice(0,i).some(([,b])=>b.monthly.every((v,j)=>Math.abs(v.required-a.monthly[j].required)<1e-7)));
    const gaps=[];
    current.monthly.forEach((v,i)=>{
      if(!v.loss)return;
      if(gaps.at(-1)?.end===i)gaps.at(-1).end++;
      else gaps.push({start:i,end:i+1});
    });
    const date=i=>Math.floor(s.year+i/12)+'/'+String(i%12+1).padStart(2,'0');
    const ranges=gaps.map(({start,end})=>date(start)+(end>start+1?' – '+date(end-1):'')).join(' / ');
    const panes=[];
    for(const balance of [true,false]){ // the stock forecast first, then the stock needed
      add(el,'h2','',balance?T('在庫推移予測','Stock forecast','库存走势预测'):T('必要在庫逆算（不足を起こさないための最低在庫値）','Required stock, worked backward (minimum stock needed to avoid a shortage)','必要库存倒推（避免短缺所需的最低库存）'));
      const chart=add(el,'div','yf-panel');
      const legend=add(chart,'div','yf-legend');
      if(!balance)for(const [name,,color,dash] of [...series,[T('仮の初期在庫','Assumed starting stock','假设的期初库存')+' '+tons(initial),null,'var(--color-fg-muted)','4 4']]){
        const entry=add(legend,'span');add(entry,'i','sw ln').style.borderTop='2px '+(dash?'dashed':'solid')+' '+color;entry.append(name);
      }
      const gap=add(legend,'span');add(gap,'i','sw gap');gap.append(T('選択条件の不足期間','Shortage period under the selected conditions','所选条件下的短缺期')+'  '+(ranges||T('なし','None','无')));
      const plot=add(chart,'div','an-scroll');
      panes.push(plot);
      plot.onscroll=()=>{for(const other of panes)if(other.scrollLeft!==plot.scrollLeft)other.scrollLeft=plot.scrollLeft};
      const w=Math.max(plot.clientWidth,85+periods.length*(step===12?64:step===3?64:48)),h=236;
      const axis=d3.select(plot).append('svg').attr('class','stock-axis').attr('width',63).attr('height',h+40);
      const svg=d3.select(plot).append('svg').attr('width',w).attr('height',h+40);
      const x=d3.scaleLinear().domain([0,count]).range([64,w-30]);
      const max=balance?d3.max(current.monthly,v=>v.stock):d3.max(series,v=>v[1].required);
      const y=d3.scaleLinear().domain([0,Math.max(1,initial,max)*1.05]).nice(4).range([h,36]);
      for(const {start,end} of gaps)svg.append('rect').attr('class','stock-gap').attr('x',x(start)).attr('width',x(end)-x(start)).attr('y',12).attr('height',h-12).attr('fill','var(--color-bad)').attr('opacity',.14);
      axis.append('g').attr('transform','translate(61,0)').call(d3.axisLeft(y).ticks(4).tickFormat(t=>num1(t)+' t').tickSize(0)).call(g=>g.select('.domain').remove());
      svg.append('g').attr('transform','translate(64,0)').call(d3.axisLeft(y).ticks(4).tickFormat(()=>'').tickSize(94-w)).call(g=>g.select('.domain').remove());
      for(const i of periods){
        const g=svg.append('g').attr('class','tick');
        g.append('line').attr('x1',x(i)).attr('x2',x(i)).attr('y1',12).attr('y2',h).attr('opacity',i%12?.35:1);
        const cx=x(i+step/2);
        g.append('text').attr('x',cx).attr('y',h+16).attr('text-anchor','middle').text(step===12?label(i):label(i).slice(5));
        if(step!==12&&i%(step===1?3:6)===0)g.append('text').attr('x',cx).attr('y',h+32).attr('text-anchor','middle').attr('font-weight',700).text(label(i).slice(0,4));
      }
      if(!balance)svg.append('line').attr('x1',64).attr('x2',w-30).attr('y1',y(initial)).attr('y2',y(initial)).attr('stroke','var(--color-fg-muted)').attr('stroke-dasharray','4 4');
      const labels=[];
      for(const [name,data,color,dash] of (balance?series.slice(0,1):series.slice().reverse())){
        const values=[balance?initial:0,...data.monthly.map(v=>balance?v.stock:v.required)];
        const trace=d3.area().x((v,i)=>x(i)).y0(y(0)).y1(v=>y(v));
        if(balance)svg.append('path').attr('d',trace(values)).attr('fill',color).attr('opacity',.18);
        svg.append('path').attr('d',trace.lineY1()(values)).attr('stroke',color).attr('fill','none').attr('stroke-width',dash?2:2.7).attr('stroke-dasharray',dash);
        for(const i of periods)svg.append('circle').attr('cx',x(i+step)).attr('cy',y(values[i+step])).attr('r',dash?3:4).attr('fill',color).append('title').text(name+' '+label(i)+' · '+tons(values[i+step]));
        if(balance)labels.push({at:0,value:initial,color:shade(60,'--color-fg'),top:y(values[step])-21});
        for(const i of periods)labels.push({at:i+step,value:values[i+step],color:dash?color:shade(60,'--color-fg'),main:!dash});
      }
      // Figures at each period end. Equal figures share one label; the rest are kept 13px apart.
      for(const group of d3.group(labels,v=>v.at).values()){
        const shown=[];
        for(const v of group.reverse().sort((a,b)=>!!b.main-!!a.main)){
          v.text=tons(v.value);
          if(!shown.some(o=>o.text===v.text))shown.push(v);
        }
        shown.sort((a,b)=>a.value-b.value);
        let limit=h-5;
        shown.forEach((v,i)=>{
          // With several lines, a figure goes under its point when it is the lowest or the line above is too close.
          const at=y(v.value),above=shown[i+1],below=shown[i-1];
          const under=shown.length>1&&at+17<h&&(!below||(above&&at-y(above.value)<26&&y(below.value)-at>34));
          v.y=under?at+16:Math.min(limit,at-8,Math.abs((v.top??-99)+13-at)<16?v.top:h);
          limit=v.y-13;
        });
        for(const v of shown){
          const empty=balance&&v.value<1e-8;
          svg.append('text').attr('class','stock-value'+(empty?' empty':'')).attr('x',x(v.at)+(v.at?0:3)).attr('y',v.y).attr('text-anchor',v.at?'middle':'start').attr('fill',empty?null:v.color).text(empty?'0 t':v.text);
        }
      }
      add(chart,'p','yf-muted',(balance?T('赤い帯は在庫を使い切り、需要を満たせない月です。','Red bands mark months when stock has run out and demand is not met.','红色区域表示库存已耗尽、需求无法满足的月份。'):T('必要在庫は起点から各月末までの累積不足の最大値。同じ推移の線はまとめています。','Required stock is the largest cumulative shortfall from the start to the end of each month. Lines that follow the same path are merged.','必要库存为从起点至各月末累计缺口的最大值。走势相同的曲线已合并。'))+(w>plot.clientWidth?T(' 横スクロールで両図が連動します。',' Scroll horizontally to pan both charts.',' 横向滚动可同步查看两图。'):''));
    }
    add(el,'h2','',T('期間別の内訳','Breakdown by period','各期间明细'));
    table(el,[T('期間','Period','期间'),T('需要','Demand','需求'),T('供給','Supply','供应'),T('必要初期在庫','Starting stock required','必要期初库存'),T('期末在庫','Closing stock','期末库存'),T('未充足','Unmet demand','未满足')],periods.map(i=>{
      const end=current.monthly[i+step-1];
      return [label(i),...[demand*step/12,annual[Math.floor(i/12)].supply*step/12,end.required,end.stock,d3.sum(current.monthly.slice(i,i+step),v=>v.loss)].map(tons)];
    }));
    add(el,'p','yf-muted',T('数値は四捨五入した整数のため、合計が合わないことがあります。在庫月数の基準は削減前の需要。毎月の供給・消費は年計の1/12とし、余剰を繰り越します。初期在庫は実測値ではなく仮定です。','Figures are rounded to whole numbers, so totals may not add up. Months of stock are based on demand before the reduction. Supply and consumption in each month are 1/12 of the annual figure, and any surplus is carried forward. The starting stock is an assumption, not a measured value.','数值四舍五入取整，合计可能略有出入。库存月数以削减前的需求为基准。每月供应与消费按全年的1/12计算，盈余结转至下月。期初库存为假设值，并非实测值。'));
  }
  // Separation-stage annotations only. These are not judgements on contractual certainty.
  const unknown=T('分離先未確認','Separation site unconfirmed','分离地点待确认');
  // Where the product of a project would be separated, as far as published by 29 Dec 2026.
  // brief: shown on the route while the site is undecided.
  const separators={
    aclara:{
      text:T('自社の分離工場（Project Dynamo）を米ルイジアナ州Vinton港に計画しています。Carinaの混合炭酸塩を分離する前提は、Carinaの事業化調査（2026年4月）と同工場の基本設計（2026年10月）の両方に示されています。年産能力の目安はDy約200 t、Tb約35 t、Y約1,350 t、Gd約180 t、Sm約190 t、NdPr約1,300 tで、チリのPenco分も含みます。敷地造成は2027年1〜3月の開始、建設完了は2028年後半が目標ですが、資金調達は終わっていません。','Aclara plans its own separation plant (Project Dynamo) at the Port of Vinton, Louisiana. Both the Carina feasibility study (April 2026) and the plant\'s basic engineering (October 2026) assume that it will process Carina\'s mixed carbonate. Approximate annual capacity is 200 t of Dy, 35 t of Tb, 1,350 t of Y, 180 t of Gd, 190 t of Sm and 1,300 t of NdPr, including feed from Penco in Chile. The targets are to start site preparation in Q1 2027 and complete construction in H2 2028, but financing is not yet complete.','Aclara计划在美国路易斯安那州Vinton港自建分离厂（Project Dynamo）。Carina可行性研究（2026年4月）和该厂的基本设计（2026年10月）均以在此处理Carina的混合碳酸盐为前提。年产能约为Dy 200吨、Tb 35吨、Y 1,350吨、Gd 180吨、Sm 190吨、NdPr 1,300吨，其中包括智利Penco的原料。目标是2027年第一季度开始场地平整，2028年下半年完工，但融资尚未完成。'),
      refs:['https://www.prnewswire.com/news-releases/aclara-completes-basic-engineering-for-its-us-heavy-rare-earths-separation-facility-in-louisiana-302906840.html','https://cdn.prod.website-files.com/67b9c5dc15db73b34fcf2bf3/69dcb58ddcd7ecec5db628e7_Aclara%20Carina%20Module%20FS.pdf#page=7']
    },
    lofdal:{
      brief:T('候補：豊田通商のインド工場（未決定）','Candidate: Toyota Tsusho\'s India plant (undecided)','候选：丰田通商的印度工厂（未定）'),
      text:T('元素ごとに分離する場所は決まっていません。現地で作るのは炭酸塩までで、軽希土類と重希土類に分けた炭酸塩をナミビアで生産する案を事業化調査（DFS）で評価しています。候補として最も具体的なのは、2026年3月に参画した豊田通商がインドに持つ分離・精製工場（Toyotsu Rare Earths India）です。Namibia Critical Metalsは2026年8月の説明資料で、豊田通商が加わる利点に「インドでの分離」を挙げています。ただし、Lofdalの製品を同工場で処理するという決定や契約の発表は確認できません。同工場の現在の製品は軽希土類です。','The site for separation into individual elements has not been decided. On-site processing goes only as far as carbonate, and the definitive feasibility study (DFS) is evaluating production of separate light and heavy rare earth carbonates in Namibia. The most concrete candidate is the separation and refining plant in India (Toyotsu Rare Earths India) owned by Toyota Tsusho, which joined the project in March 2026. In its August 2026 presentation, Namibia Critical Metals lists separation in India among the benefits of having Toyota Tsusho on board. However, we found no announcement of a decision or contract to process Lofdal material at that plant, whose current products are light rare earths.','各元素的分离地点尚未确定。当地加工只到碳酸盐为止，最终可行性研究（DFS）正在评估在纳米比亚分别生产轻稀土和重稀土碳酸盐的方案。最具体的候选是丰田通商（2026年3月加入该项目）在印度拥有的分离精炼厂（Toyotsu Rare Earths India）。Namibia Critical Metals在2026年8月的说明资料中，将“在印度分离”列为丰田通商加入带来的优势之一。但未查到由该厂处理Lofdal产品的决定或合同公告。该厂目前的产品为轻稀土。'),
      refs:['https://www.namibiacriticalmetals.com/wp-content/uploads/2026/09/Namibia-Critical-Metals-Aug-2026-condensed-OTC-Conference.pdf#page=9','https://www.namibiacriticalmetals.com/wp-content/uploads/2026/03/260317NMI-Press-Release-Toyota-Tsusho-FINAL-SEDAR.pdf','https://trei.co.in/']
    },
    northstanmore:{
      brief:T('候補名の公表は見つからず','No named candidate found','未查到候选企业名称'),
      text:T('分離先の会社名や場所の公表は見つかりませんでした。2026年8月のPFSは、精鉱を中国以外の第三者の精製会社に販売する計画で、拘束力のある引き取り・精製契約はないとしています。2026年11月からはカーティン大学（西オーストラリア州）の試験設備で精鉱を混合炭酸塩にし、海外の精製会社などの評価に使う予定です。これは試験で、元素の分離ではありません。住友商事の意向書（拘束力なし）も混合炭酸塩の引き取りが対象で、分離先は示されていません。','We found no published company name or location for separation. The August 2026 pre-feasibility study (PFS) plans to sell concentrate to third-party refiners outside China and states that there is no binding offtake or refining agreement. Under an agreement of November 2026, a pilot plant at Curtin University (Western Australia) will turn concentrate into mixed carbonate for evaluation by overseas refiners and others. This is test work, not separation into elements. Sumitomo Corporation\'s non-binding letter of intent also covers offtake of mixed carbonate and does not name a separation site.','未查到公布的分离企业名称或地点。2026年8月的预可行性研究（PFS）计划将精矿出售给中国以外的第三方精炼企业，并说明尚无具有约束力的承购或精炼协议。根据2026年11月的协议，科廷大学（西澳大利亚州）的中试设施将把精矿制成混合碳酸盐，供海外精炼企业等评估。这属于试验，并非元素分离。住友商事的意向书（无约束力）同样以承购混合碳酸盐为对象，未注明分离地点。'),
      refs:['https://minedocs.com/33/North-Stanmore-PFS-08182026.pdf#page=77','https://minedocs.com/33/North-Stanmore-PFS-08182026.pdf#page=104','https://investors.victorymetalsaustralia.com/announcements/odLYdV-vtm-secures-access-to-world-class-hre-mrec-production','https://australianminingreview.com.au/news/victory-and-sumitomo-advance-rare-earth-partnership/']
    }
  };
  const routesByName={
    // project, origin, separation site (keys of js/page/names.js; null = not known), kind
    Lynas:['kuantan','mtweld','kuantan','site'],
    'MP Materials':['mountainpass','mountainpass','mountainpass','site'],
    Caremag:['caremag','caremag_feed','caremag','plan'],
    TREI:['trei','irel','trei','site'],
    Lofdal:['lofdal','lofdal',null,'gap'],
    Carina:['aclara','aclara','vinton','plan'],
    'North Stanmore':['northstanmore','northstanmore',null,'gap'],
    'Energy Fuels':['whitemesa','whitemesa_feed','whitemesa','plan'],
    Rockingham:['rockingham','rockingham','mississippi','plan'],
    Longonjo:['longonjo','longonjo','trei','plan'],
    Goschen:['goschen','goschen','eneabba','plan'],
    SRC:['src','src','src','plan']
  };
  function routes(el,s,d,rows,refresh){
    const status={
      site:T('施設を特定','Facility identified','设施已确定'),
      plan:T('計画・構想','Planned or proposed','计划或构想'),
      gap:unknown,
      imports:T('輸入集計','Aggregated imports','进口汇总')
    };
    const items=rows.filter(a=>(s.spec||!a.spec)&&(s.cn||!yfFCIsCN(a.source))).map(a=>{
      const name=a.source.replace('（日本向け）','');
      const desc=routesByName[name] || [null,null,null,'imports'];
      const [id,origin,facility,kind]=desc;
      const volume=yfFCVolume(a,s.year);
      return {a,id,name,origin,facility,kind,volume,on:!s.omit.has(name)};
    }).sort((a,b)=>b.volume-a.volume);
    const sum=(filter)=>d3.sum(items.filter(filter),v=>v.volume);
    const total=sum(v=>v.on),base=sum(()=>true),exposed=sum(v=>v.on&&v.kind==='gap');
    const top=items.find(v=>v.on&&v.volume>0);
    metrics(el,[
      [T('日本向け供給','Supply to Japan','对日供应'),tons(total),T('需要','Demand','需求')+' '+tons(d),'key'],
      [T('需要充足率','Share of demand met','需求满足率'),pct(total,d),T('全経路を含む場合','With all routes','包含全部路径时')+' '+pct(base,d),total<d?'warn':''],
      [T('不足量','Shortfall','短缺量'),tons(Math.max(0,d-total)),s.year+' · '+yfT(s.scenario),total<d?'warn':''],
      [T('分離先未確認の案件分','Projects with separation site unconfirmed','分离地点待确认的项目'),tons(exposed),T('輸入集計を除く','Excluding aggregated imports','不含进口汇总'),exposed?'warn':'']
    ]);
    const heading=add(el,'h2','an-elhead');heading.append(yfElFlags(s.e),s.year+T('年：原料から日本向け供給まで',': from feedstock to Japan','年：从原料到对日供应'));
    const chart=add(el,'div','yf-panel');
    const bar=add(chart,'div','an-row');
    const legend=add(bar,'div','yf-legend');
    const reset=button(bar,'yf-linkbtn',T('全経路を復旧','Restore all routes','恢复所有路径'));
    reset.disabled=!s.omit.size;
    reset.onclick=()=>{s.omit.clear();refresh()};
    for(const [k,label] of Object.entries(status))if(items.some(v=>v.kind===k)){
      const entry=add(legend,'span','route-'+k);
      add(entry,'i','sw ln').style.borderTop='2px '+(k==='gap'?'dashed':'solid')+' var(--route)';entry.append(label);
    }
    add(chart,'p','yf-muted',T('帯の太さは日本向け試算量に比例。チェックを外すとその経路の供給が止まった場合を試算します。','Band width is proportional to estimated supply to Japan. Clear a check box to see the effect of losing that route.','带宽与对日供应估算量成正比。取消勾选即可估算该路径中断时的影响。'));
    if(items.some(v=>v.id==='longonjo'))add(chart,'p','yf-muted',T('LongonjoはインドのTREIで分離する構想を仮定しています。','Assumes that Longonjo material is separated at TREI in India, as proposed.','假设Longonjo的原料按构想在印度TREI分离。'));
    const impact=add(chart,'div','route-impact');
    impact.setAttribute('aria-live','polite');
    impact.hidden=!s.omit.size;
    add(impact,'b','',T('供給減少量','Supply lost','供应减少量')+'  '+tons(base-total));
    add(impact,'span','',T('充足率','Share of demand met','需求满足率')+'  '+pct(base,d)+' → '+pct(total,d));
    add(impact,'span','',T('不足量','Shortfall','短缺量')+'  '+tons(Math.max(0,d-base))+' → '+tons(Math.max(0,d-total)));
    const head=add(chart,'div','route-row route-head');
    for(const t of [T('原料・案件','Feedstock or project','原料或项目'),T('分離・精製','Separation and refining','分离・精炼'),T('日本向け（t/年）','To Japan (t/yr)','对日供应（t/年）')])add(head,'span','',t);
    const flow=add(chart,'div','route-flow');
    const blocks=[];
    items.forEach((v,i)=>{
      const line=add(flow,'div','route-row route-'+v.kind+(v.on?'':' off'));
      const left=add(line,'label');
      const cb=add(left,'input');cb.type='checkbox';cb.checked=!s.omit.has(v.name);
      cb.dataset.route=v.name;cb.onchange=()=>{
        cb.checked?s.omit.delete(v.name):s.omit.add(v.name);
        refresh();el.querySelectorAll('[data-route]')[i]?.focus({preventScroll:true});
      };
      const source=add(left,'div');
      if(v.origin)source.append(yfSiteNode(v.origin,[s.e]));
      else{add(source,'b','',yfT(v.name));source.append(yfElFlags(s.e))}
      const stage=add(line,'div','stage');
      if(v.facility)stage.append(yfSiteNode(v.facility,[s.e]));
      else add(stage,'b','',v.kind==='gap'?unknown:T('個別経路不明','Individual routes unknown','具体路径不明'));
      if(v.kind==='gap'&&separators[v.id]?.brief)add(stage,'small','',separators[v.id].brief);
      if(v.kind!=='gap')add(stage,'small','',status[v.kind]);
      const right=add(line,'div','dest');
      add(right,'b','',num(v.on?v.volume:0));
      add(right,'small','',v.on?pct(v.volume,total):T('除外','Excluded','已排除'));
      blocks.push({line,left,stage,right,v});
    });
    // Join the columns with ribbons using measured row boundaries, even after label wrapping.
    const svg=d3.select(flow).append('svg').attr('aria-hidden',true);
    const rect=flow.getBoundingClientRect();
    const scale=top?Math.min(44/top.volume,Math.max(0,rect.height-8)/total):0;
    let destY=(rect.height-total*scale)/2;
    for(const {line,left,stage,right,v} of blocks){
      if(!v.on||v.volume<=0)continue;
      const y=line.offsetTop+line.offsetHeight/2, thick=v.volume*scale;
      const g=svg.append('g').attr('class','route-'+v.kind);
      const ribbon=(x0,x1,end)=>{
        const m=(x0+x1)/2,h=thick/2;
        g.append('path').attr('d',`M${x0} ${y-h} C${m} ${y-h} ${m} ${end-h} ${x1} ${end-h} v${thick} C${m} ${end+h} ${m} ${y+h} ${x0} ${y+h}Z`).attr('fill','var(--route)').attr('opacity',.36);
        g.append('path').attr('d',`M${x0} ${y} C${m} ${y} ${m} ${end} ${x1} ${end}`).attr('fill','none').attr('stroke','var(--route)').attr('stroke-dasharray',v.kind==='gap'?'4 3':null);
      };
      ribbon(left.offsetLeft+left.offsetWidth,stage.offsetLeft,y);
      ribbon(stage.offsetLeft+stage.offsetWidth,right.offsetLeft-4,y);
      ribbon(right.offsetLeft+right.offsetWidth,rect.width-4,destY+thick/2);
      g.append('rect').attr('x',rect.width-5).attr('width',5).attr('y',destY).attr('height',thick).attr('fill','var(--route)');
      destY+=thick;
    }
    if(top){
      const note=add(chart,'div','route-impact');
      add(note,'b','',(top.origin?yfSiteText(top.origin):yfT(top.name))+T(' が停止した場合',' – if supply stops',' 停供时'));
      add(note,'span','',T('充足率','Share of demand met','需求满足率')+'  '+pct(total,d)+' → '+pct(total-top.volume,d));
      add(note,'span','',T('不足','Shortfall','短缺')+'  '+tons(Math.max(0,d-total+top.volume)));
    }
    add(chart,'p','yf-muted',T('数値は四捨五入した整数のため、合計が合わないことがあります。分離先の区分は収録資料に基づく概略です。帯は設備の実流量や確定契約量ではありません。同じ設備の能力制約、代替調達、工程間の損失は未反映です。','Figures are rounded to whole numbers, so totals may not add up. The classification of separation sites is a simplified view based on the sources collected here. Bands do not show actual plant throughput or contracted volumes. Capacity limits at shared plants, alternative sourcing and losses between steps are not reflected.','数值四舍五入取整，合计可能略有出入。分离地点的分类是根据所收录资料作出的概略划分。带宽不代表设施的实际流量或合同确定量。未反映同一设施的产能限制、替代采购及各工序间的损耗。'));
    add(el,'h2','',T('案件別の根拠と前提','Basis and assumptions by project','各项目的依据与假设'));
    const details=add(el,'div','yf-panel an-basis');
    const projects=dash.data('jp_projects').data||[];
    items.forEach(v=>{
      const p=projects.find(p=>p.id===v.id);
      const row=add(details,'details');
      const sum=add(row,'summary');
      if(v.id)sum.append(yfSiteNode(v.id,[s.e]));else add(sum,'span','',yfT(v.name));
      add(sum,'span','route-sum',tons(v.volume)+(v.a.spec?'　'+T('未確定','Uncertain outlook','前景未定'):''));
      if(p)add(row,'p','',p.summary+' '+p.detail);
      const separator=separators[v.id];
      if(separator){
        add(add(row,'p','route-sep'),'b','',T('分離・精製先（2026年12月29日調査）','Separation and refining site (as of December 29, 2026)','分离精炼地点（2026年12月29日调查）'));
        row.lastChild.append(separator.text);
        const refs=add(row,'div','an-row route-refs');
        separator.refs.forEach((url,i)=>{const a=add(refs,'a','',T('出典 ','Source ','来源 ')+(i+1)+' ↗');a.href=url;a.target='_blank';a.rel='noopener noreferrer'});
      }
      add(row,'p','yf-muted',v.a.basis);
      if(p){
        const link=add(row,'button','yf-linkbtn',T('世界地図で確認','Show on the world map','在世界地图上查看'));
        link.onclick=()=>{yfShowTab('map');window.scrollTo(0,0);yfMapPick(v.id)};
      }
    });
  }
  function projectProgress(panel){
    window.yfProgressDash(panel,{T,add,choose,num:num1});
    const appendix=add(panel,'details','perf-appendix');
    add(appendix,'summary','',T('関連する計画変更・比較事例（9件）','Related plan changes and comparisons (9 cases)','相关的计划变更与对比案例（9项）'));
    panel=appendix;
    add(panel,'p','yf-muted',T('収録資料から比較できる事例を抽出。銘板能力は設備の設計上の目安で、期ごとの生産予算とは異なります。','Cases that can be compared, drawn from the sources collected here. Nameplate capacity is a design guide for the equipment and differs from a production budget for a given period.','从所收录资料中选取可比较的案例。铭牌产能是设备设计上的参考值，不同于各期的生产预算。'));
    const controls=add(panel,'div','yf-bar');
    const area=add(panel,'div');area.dataset.draw='cases';
    const kinds=[T('すべて','All','全部'),T('能力と実績','Capacity vs output','产能与实际产量'),T('計画変更','Plan changes','计划变更'),T('実績の確認待ち','Awaiting confirmation','实绩待确认')];
    let selected=0;
    choose(controls,T('分類','Category','分类'),kinds.map((name,i)=>[i,name]),0,i=>{selected=i;dash.draw('cases')});
    dash.draw('cases',el=>{
      el.replaceChildren();
      const datasets=['jp_events','lynas_events','capacity'].map(key=>dash.data(key));
      if(datasets.some(v=>v.status!=='ok')){add(el,'p','',T('案件・能力資料を確認してください。','Check the project and capacity data.','请检查项目及产能数据。'));return}
      const [events,lynas,caps]=datasets.map(v=>v.data);
      const jp=(id,date)=>events.find(v=>v.project===id&&v.date===date);
      const ly=id=>lynas.find(v=>v.id===id);
      const cap=caps.find(v=>v.key==='kuantan|NdPr');
      const q=cap?.capacity/4;
      const groups=[];
      // Reported values and date precision follow the linked records. Do not infer dates from plotting anchors.
      function entry(kind,id,els,topic,baseline,outcome,delta,notes,refs,ratio){
        if(refs.some(v=>!v))return;
        groups.push({kind,id,els,topic,baseline,outcome,delta,notes,refs,ratio});
      }
      entry(1,'kuantan',['NdPr'],'2026 Q3',tons(q),tons(2082),num1(2082/q*100)+'%',
        T('年10,800 tの銘板目標を四半期換算。7〜9月の生産は換算値を','Compared with one quarter of the 10,800 t annual nameplate target. July–September output was ','以年10,800吨铭牌目标的四分之一为基准。7–9月产量低于基准 ')+tons(q-2082)+T('下回りました。',' below it.','。'),[cap,ly('L29')],2082/q);
      entry(1,'mtweld',undefined,T('浮選回路 · 2025年12月期','Flotation circuit · Q4 2025','浮选回路 · 2025年第四季度'),T('銘板 100%','Nameplate 100%','铭牌 100%'),'70%', '70%',
        T('試運転完了時の到達水準。銘板まで残り30ポイント。四半期平均の稼働率は不明です。','Level reached when commissioning was completed, 30 points short of nameplate. The average utilization for the quarter is unknown.','为调试完成时达到的水平，距铭牌产能还差30个百分点。该季度的平均开工率不明。'),[ly('L20')],.7);
      entry(2,'whitemesa',['Dy','Tb'],T('設備完成','Plant completion','设施完工'),T('2027年末','End of 2027','2027年底'),T('2028年初め','Early 2028','2028年初'),T('翌年へ延期','Moved to the next year','推迟至次年'),
        T('2026年7月の着工時の目標を同年11月に改定。完成月は未公表です。','The target set when construction began in July 2026 was revised in November. The completion month has not been published.','2026年7月开工时的目标于同年11月调整。具体完工月份未公布。'),[jp('whitemesa','2026-07-29'),jp('whitemesa','2026-11-04')]);
      entry(2,'caremag',undefined,T('生産開始','Production start','投产'),T('2026年末','End of 2026','2026年底'),T('2027年初め','Early 2027','2027年初'),T('翌年の見込み','Expected the next year','预计推至次年'),
        T('2026年11月時点の見通し。対日出荷日は未確認です。','Outlook as of November 2026. The date of shipments to Japan is unconfirmed.','截至2026年11月的预期。对日发货日期待确认。'),[jp('caremag','2027-01')]);
      entry(2,'src',undefined,T('施設の全面稼働','Full operations','全面运行'),T('2027年初め','Early 2027','2027年初'),T('2027年内','Within 2027','2027年内'),T('時期に幅','Wider time frame','时间范围放宽'),
        T('分離設備の増強資金を翌年に先送り。年内の具体的な稼働月は未確認です。','Funding to expand the separation equipment was deferred to the following year. The month of full operation within 2027 is unconfirmed.','分离设备的扩建资金推迟至次年。年内全面运行的具体月份待确认。'),[jp('src','2025-12-08'),jp('src','2026-11-13'),jp('src','2027-12')]);
      entry(2,'kuantan',['HRE'],T('重希土類設備の投資見積もり','Estimated investment in heavy rare earth facilities','重稀土设施投资估算'),'A$180M','A$294M','+63.3%',
        T('2025年10月から2026年7月までに見積額が1.14億豪ドル増加。最終支出は未確定です。','The estimate rose by A$114 million between October 2025 and July 2026. Final spending is not yet settled.','2025年10月至2026年7月，估算额增加了1.14亿澳元。最终支出尚未确定。'),[ly('L18'),ly('L27')]);
      const pending=T('比較保留','Not compared','暂不比较');
      entry(3,'sareco',undefined,T('対日輸出開始','First exports to Japan','首次对日出口'),'2013/01',T('2014/06 試験生産','2014/06 pilot production','2014/06 试产'),pending,
        T('確認できるのは少量の試験生産まで。初出荷までの遅延月数は算出できません。','Only small-scale pilot production can be confirmed, so the delay to the first shipment cannot be calculated.','仅能确认少量试产，因此无法计算首次发货延迟的月数。'),[jp('sareco','2012-11'),jp('sareco','2014-06')]);
      entry(3,'trei',undefined,T('年産と対日出荷','Annual output and shipments to Japan','年产量与对日发货'),T('年産3,000〜4,000 t','3,000–4,000 t/yr','年产3,000–4,000吨'),T('対日1,000 t超','Over 1,000 t to Japan','对日超过1,000吨'),pending,
        T('2010年の全体計画と2024年の対日出荷は対象範囲が異なるため、達成率は算出できません。','The 2010 plan covers total output and the 2024 figure covers shipments to Japan, so an achievement rate cannot be calculated.','2010年的整体计划与2024年的对日发货量统计范围不同，无法计算达成率。'),[jp('trei','2010-12'),jp('trei','2024-06')]);
      entry(3,'mountainpass',['Dy','Tb'],T('分離生産','Separated output','分离生产'),T('2026年後半','H2 2026','2026年下半年'),T('試運転','Commissioning','调试'),pending,
        T('2026年12月時点の収録資料では、生産開始の確認に至っていません。','The sources collected as of December 2026 do not confirm that production has started.','截至2026年12月收录的资料尚未确认投产。'),[jp('mountainpass','2026-10')]);
      for(const kind of [1,2,3]){
        const subset=groups.filter(v=>v.kind===kind);
        if(selected&&selected!==kind||!subset.length)continue;
        add(el,'h2','',kinds[kind]+T('（'+subset.length+'件）',' ('+subset.length+')','（'+subset.length+'项）'));
        const box=add(el,'div','yf-panel');
        const headings=[T('案件・指標','Project / measure','项目与指标'),kind===1?T('能力基準','Capacity benchmark','产能基准'):T('当初計画','Original plan','原计划'),kind===2?T('変更後の見通し','Revised outlook','调整后的预期'):T('確認済みの実績・状況','Confirmed result or status','已确认的实绩与状况'),kind===1?T('銘板比','% of nameplate','占铭牌产能比例'):T('判定・変化','Assessment / change','判断与变化')];
        const head=add(box,'div','perf-grid perf-head');
        headings.forEach(h=>add(head,'span','',h));
        for(const v of subset){
          const item=add(box,'div','perf-item');
          const line=add(item,'div','perf-grid');
          const title=add(line,'div');title.append(yfSiteNode(v.id,v.els));add(title,'small','',v.topic);
          for(const [idx,value] of [v.baseline,v.outcome,v.delta].entries()){
            const cell=add(line,'div');add(cell,'small','',headings[idx+1]);add(cell,'b','',value);
          }
          if(v.ratio){
            const track=add(item,'div','hub-track');
            add(track,'i','route-site').style.width=v.ratio*100+'%';
          }
          add(item,'p','yf-muted',v.notes);
          const details=add(item,'details');
          add(details,'summary','',T('根拠を確認','View the basis','查看依据'));
          for(const ref of v.refs){
            add(details,'p','',[ref.date_label,ref.title,ref.detail||ref.basis].filter(Boolean).join(' · '));
            if(/^https?:/.test(ref.url)){
              const link=add(details,'a','',ref.source);link.href=ref.url;link.target='_blank';link.rel='noopener noreferrer';
            }
          }
        }
      }
    });
  }
})();

// ---- 必要在庫分析 (inventory), 供給経路のボトルネック (routes), 開発案件の計画と実績 (progress; its main view is in progress.js) ----
// The tabs' headings are in index.html. The controls are made once, so a redraw keeps the keyboard focus.
// The words made here carry their translations with them: T(日本語, English, 中文).
(() => {
  if (document.documentElement.classList.contains('yf-embed')) return; // the report's figure windows show other tabs
  const T = (ja,en,zh) => ({ja,en,zh})[window.yfLang] || ja;
  const num1 = v => v > 0 && v < .05 ? '<0.05' : v.toLocaleString('en-US',{maximumFractionDigits:1});
  // Stock and routes show whole numbers. A small amount reads '<1' so that it is not taken for zero.
  const num = v => v > 1e-6 && v < .5 ? '<1' : Math.round(v+1e-7).toLocaleString('en-US');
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
  // The start of the period as two number boxes, YYYY and MM. A complete figure in range takes effect as it is typed;
  // on leaving the box, one out of range goes to the nearest end and an empty one returns to the figure in use.
  function startFields(bar,state,refresh){
    const box=add(bar,'div');add(box,'span','lbl',T('起点（月初）','Start (beginning of month)','起点（月初）'));
    const seg=add(box,'span','an-start');seg.setAttribute('role','group');seg.setAttribute('aria-label',T('起点（月初）','Start (beginning of month)','起点（月初）'));
    const field=(key,min,max,hint,name,unit)=>{
      const input=add(seg,'input','yf-dem'),show=()=>{input.value=String(state[key]).padStart(hint.length,'0')};
      Object.assign(input,{type:'number',min,max,step:1,placeholder:hint,inputMode:'numeric',title:min+' – '+max});
      input.dataset.start=key;input.setAttribute('aria-label',name+' ('+hint+')');
      const use=v=>{if(v!==state[key]){state[key]=v;refresh()}};
      input.oninput=()=>{const v=Number(input.value);if(input.value!==''&&Number.isInteger(v)&&v>=min&&v<=max)use(v)};
      input.onchange=()=>{if(input.value!=='')use(Math.max(min,Math.min(max,Math.round(Number(input.value)))));show()};
      show();
      add(seg,'span','',unit);
    };
    field('year',yfFCYears[0],yfFCYears.at(-1),'YYYY',T('年','Year','年'),T('年','/','年'));
    field('month',1,12,'MM',T('月','Month','月'),T('月',' ','月'));
  }
  for(const id of ['inventory','routes']){
    const inv=id==='inventory',controls=document.getElementById(id+'-controls');
    dash.draw(id,{mount(){
      const state={e:inv?'Y':'NdPr',scenario:'基本',year:inv?2027:2032,month:1,spec:true,cn:inv,step:12,months:8,cut:0,rate:100,omit:new Set()};
      const refresh=()=>dash.draw(id);
      const set=key=>v=>{state[key]=v;refresh()};
      choose(controls,T('元素','Element','元素'),yfShEls.map(([e])=>[e,e,e]),state.e,v=>{state.omit.clear();set('e')(v)});
      choose(controls,yfT('シナリオ'),['楽観','基本','悲観'].map(v=>[v,yfT(v)]),state.scenario,set('scenario'));
      if(inv)startFields(controls,state,refresh);
      else choose(controls,T('対象年','Year','年份'),yfFCYears.map(y=>[y,String(y)]),state.year,set('year'));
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
          const show=(note='')=>{out.textContent=state[key]+unit+note};
          input.oninput=()=>{state[key]=+input.value;show();refresh()};
          return {label,show};
        };
        slider('months',T('仮の初期在庫','Assumed starting stock','假设的期初库存'),84,T('か月',' months','个月'));
        slider('cut',T('需要削減率','Demand reduction','需求削减率'),80,'%');
        // 100% is today's level. Five times it is about the whole demand for Y, so the rate needed is within reach in most cases.
        rate=slider('rate',T('中国産迂回輸入の維持率','Re-routed imports of Chinese origin, vs today','中国产迂回进口保留率'),500,'%');
      }
      return {state,refresh,cn,rate};
    },update(el,{state:s,refresh,cn,rate}){
      cn.hidden=s.e!=='Y';
      if(rate)rate.label.hidden=cn.hidden||!s.cn;
      el.replaceChildren();
      const raw=dash.data('forecast_assumptions'),d=yfShDemand(s.e);
      if(raw.status!=='ok'||!d){add(el,'p','yf-muted',T('予測データと年間需要を確認してください。','Check forecast data and annual demand.','请检查预测数据和年度需求。'));return}
      const rows=yfFCAssump(raw.data).filter(a=>a.element===s.e&&a.scenario===s.scenario);
      if(inv){
        const level=d3.max(yfFCYears,y=>cnVolume(rows,y))||0;
        rate.show(level?T('（',' (','（')+perYear(level*s.rate/100)+T('）',')','）'):'');
        inventory(el,s,d,rows,level);
      }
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
  const cnVolume=(rows,y)=>d3.sum(rows.filter(a=>yfFCIsCN(a.source)),a=>yfFCVolume(a,y)); // re-routed imports of Chinese origin at 100%
  const perYear=v=>num(v)+T(' t/年',' t/yr',' t/年');
  // What keeps stock from running out from the start month to the end of the last year, changing one setting and leaving the others:
  // cut, the smallest cut in demand, and rate, the smallest level of re-routed imports (null when the element has none or they are left out).
  // Supply is even within a year, so stock is tightest at a year-end and only those are checked. Both are rounded up to a whole %
  // so that they are enough. The third, the starting stock, is worked out month by month in inventory().
  function needed(s,d,rows){
    let time=0,other=d*s.months/12,cn=0,cut=0,rate=0;
    for(const y of yfFCYears.filter(y=>y>=s.year)){
      const part=y===s.year?(13-s.month)/12:1; // the first year counts from the start month
      time+=part;
      if(s.cn)cn+=part*cnVolume(rows,y);
      other+=part*d3.sum(rows.filter(a=>!yfFCIsCN(a.source)&&(s.spec||!a.spec)),a=>yfFCVolume(a,y));
      cut=Math.max(cut,1-(other+cn*s.rate/100)/(d*time));
      const short=d*(1-s.cut/100)*time-other;
      if(short>1e-8)rate=Math.max(rate,cn?short/cn:Infinity);
    }
    const up=v=>Math.ceil(v*100-1e-9);
    return {cut:Math.min(100,up(cut)),rate:cn?up(rate):null};
  }
  function inventory(el,s,d,rows,level){
    const last=yfFCYears.at(-1), offset=s.month-1, count=(last-s.year+1)*12-offset; // months from the start to the end of the last year
    const demand=d*(1-s.cut/100), initial=d*s.months/12;
    const months=v=>num(v/d*12)+T('か月分',' months','个月');
    const enough=v=>months(Math.ceil(v/d*12-1e-9)*d/12); // whole months rounded up, as the slider takes them, so that they are enough
    const at=i=>({year:s.year+Math.floor((offset+i)/12),m:(offset+i)%12+1}); // calendar month of the i-th month
    const mm=m=>String(m).padStart(2,'0'), date=i=>at(i).year+'/'+mm(at(i).m);
    // Supply and demand are even within a year. Surplus is carried forward; unmet demand is recorded once and is not back-ordered.
    const supplyOf=new Map(yfFCYears.map(y=>[y,rows.reduce((v,a)=>v+(!s.spec&&a.spec?0:yfFCVolume(a,y)*(yfFCIsCN(a.source)?(s.cn?s.rate/100:0):1)),0)]));
    const use=demand/12;
    let net=0,required=0,stock=initial,totalLoss=0,first=null,peak=null;
    const monthly=d3.range(count).map(i=>{
      const {year}=at(i),supply=supplyOf.get(year)/12;
      net+=use-supply;
      if(net>required+1e-8){required=net;peak=year}
      stock+=supply-use;
      const loss=stock< -1e-8?-stock:0;
      if(loss&&!first)first=date(i);
      totalLoss+=loss;stock=Math.max(0,stock);
      return {supply,required,stock,loss};
    });
    metrics(el,[
      [T('仮の初期在庫','Assumed starting stock','假设的期初库存'),tons(initial),months(initial)],
      [T('最初の供給不足','First shortfall','首次短缺'),first||T('期間内なし','None','期间内无'),(s.cut?T('削減後の年間需要','Annual demand after the reduction','削减后的年需求'):T('年間需要','Annual demand','年需求'))+' '+tons(demand),first?'warn':''],
      [T('累積未充足量','Cumulative unmet demand','累计未满足需求'),tons(totalLoss),(offset?date(0):s.year)+' – '+last,totalLoss?'warn':'']
    ]).classList.add('an-three');
    const c=needed(s,d,rows);
    metrics(el,[
      [T('必要な削減率','Reduction needed','所需削减率'),c.cut?c.cut+'%':T('削減不要','None needed','无需削减'),T('期間内に供給不足を出さない最小の率','Smallest cut that avoids a shortage in the period','期间内不出现供应短缺的最小削减率'),c.cut?'warn':''],
      [T('必要な初期在庫','Starting stock needed','所需期初库存'),required?tons(required)+' / '+enough(required):T('在庫不要','None needed','无需库存'),T('期間内に供給不足を出さない最小の在庫','Smallest stock that avoids a shortage in the period','期间内不出现供应短缺的最小库存')+(peak?T('（'+peak+'年末に最大）',' (peak at the end of '+peak+')','（'+peak+'年末达到峰值）'):''),required>initial+1e-6?'warn':''],
      [T('迂回輸入維持率','Re-routed imports needed','迂回进口保留率'),
        c.rate===null?'—':c.rate?c.rate+'% / '+perYear(level*c.rate/100):T('維持不要','None needed','无需保留'),
        s.e!=='Y'?T('中国産迂回輸入を見込むのはYだけ','Only Y counts re-routed imports of Chinese origin','仅Y计入中国产迂回进口')
          :c.rate===null?T('中国産迂回輸入分を計算に含めていません','Re-routed imports are left out of the calculation','未计入中国产迂回进口')
          :T('期間内に供給不足を出さない最低の率（100%＝現状の'+perYear(level)+'）','Lowest level that avoids a shortage in the period (100% = '+perYear(level)+' today)','期间内不出现供应短缺的最低比率（100%＝现状'+perYear(level)+'）'),
        c.rate>s.rate?'warn':'']
    ]).classList.add('an-three','an-cuts');
    // Periods follow the calendar, so the first one is shorter when the start is not the beginning of a year or quarter;
    // it is then named by its months (2027/07–12). The charts run evenly by month, so that period is narrower too:
    // at the same width as the others, the stock line would bend where nothing changes.
    const step=s.step, periods=[];
    for(let i=0;i<count;){
      const end=Math.min(count,(Math.floor((offset+i)/step)+1)*step-offset),{year,m}=at(i),m2=at(end-1).m;
      const span=mm(m)+(m2>m?'–'+mm(m2):''),whole=end-i===step;
      const part=step===1||!whole?span:step===3?'Q'+(m2/3):'';
      periods.push({i,end,year,m,part,name:year+(part?(part[0]==='Q'?' ':'/')+part:''),
        supply:d3.sum(monthly.slice(i,end),v=>v.supply),use:use*(end-i),loss:d3.sum(monthly.slice(i,end),v=>v.loss)});
      i=end;
    }
    const gaps=[];
    monthly.forEach((v,i)=>{
      if(!v.loss)return;
      if(gaps.at(-1)?.end===i)gaps.at(-1).end++;
      else gaps.push({start:i,end:i+1});
    });
    const ranges=gaps.map(({start,end})=>date(start)+(end>start+1?' – '+date(end-1):'')).join(' / ');
    // the colour of the chosen element, and a shade of it dark enough to read as a figure
    const el0=yfElColor(s.e), ink=`color-mix(in srgb, ${el0} 60%, var(--color-fg))`;
    const sign=v=>v>0?'+':'−', signed=v=>Math.abs(v)<1e-6?'0 t':Math.abs(v)<.5?'±0 t':sign(v)+tons(Math.abs(v));
    const panes=[];
    // One chart: its panel, the axis that stays in place, and the plot that scrolls together with the other chart's
    function frame(title,domain,h){
      add(el,'h2','',title);
      const chart=add(el,'div','yf-panel'),legend=add(chart,'div','yf-legend'),plot=add(chart,'div','an-scroll');
      panes.push(plot);
      plot.onscroll=()=>{for(const other of panes)if(other.scrollLeft!==plot.scrollLeft)other.scrollLeft=plot.scrollLeft};
      // room for the figures: a little more per period when a short first one stands beside the next
      const short=periods.length>1&&periods[0].end<step,least=step===1?48:!short?64:step===3?80:104;
      const w=Math.max(plot.clientWidth,Math.ceil(94+count*least/step));
      const axis=d3.select(plot).append('svg').attr('class','stock-axis').attr('width',63).attr('height',h+40);
      const svg=d3.select(plot).append('svg').attr('width',w).attr('height',h+40);
      const x=d3.scaleLinear().domain([0,count]).range([64,w-30]);
      const y=d3.scaleLinear().domain(domain).nice(4).range([h,36]);
      const back=svg.append('g');
      // a centred text of a narrow first period moves right, clear of the axis
      const inside=t=>t.attr('x',Math.max(+t.attr('x'),66+t.node().getComputedTextLength()/2));
      axis.append('g').attr('transform','translate(61,0)').call(d3.axisLeft(y).ticks(5).tickFormat(t=>(t<0?'−':'')+num1(Math.abs(t))+' t').tickSize(0)).call(g=>g.select('.domain').remove());
      svg.append('g').attr('transform','translate(64,0)').call(d3.axisLeft(y).ticks(5).tickFormat(()=>'').tickSize(94-w)).call(g=>g.select('.domain').remove());
      periods.forEach((p,k)=>{
        const g=svg.append('g').attr('class','tick'),cx=(x(p.i)+x(p.end))/2,yearly=step===12&&!p.part;
        g.append('line').attr('x1',x(p.i)).attr('x2',x(p.i)).attr('y1',12).attr('y2',h).attr('opacity',p.m===1?1:.35);
        inside(g.append('text').attr('x',cx).attr('y',h+16).attr('text-anchor','middle').text(yearly?p.year:p.part));
        if(!yearly&&(!k||p.m%(step===1?3:6)===1))inside(g.append('text').attr('x',cx).attr('y',h+32).attr('text-anchor','middle').attr('font-weight',700).text(p.year));
      });
      const figure=(px,py,text,fill,anchor='middle',cls='')=>svg.append('text').attr('class','stock-value'+cls).attr('x',px).attr('y',py).attr('text-anchor',anchor).attr('fill',fill).text(text);
      const pan=w>plot.clientWidth?T(' 横スクロールで両図が連動します。',' Scroll horizontally to pan both charts.',' 横向滚动可同步查看两图。'):'';
      return {chart,legend,svg,back,x,y,h,w,inside,figure,pan};
    }
    {
      const {chart,legend,svg,back,x,y,h,figure,pan}=frame(T('在庫推移予測','Stock forecast','库存走势预测'),[0,Math.max(1,initial,d3.max(monthly,v=>v.stock))*1.05],236);
      const gap=add(legend,'span');add(gap,'i','sw gap');gap.append(T('選択条件の不足期間','Shortage period under the selected conditions','所选条件下的短缺期')+'  '+(ranges||T('なし','None','无')));
      for(const {start,end} of gaps)back.append('rect').attr('class','stock-gap').attr('x',x(start)).attr('width',x(end)-x(start)).attr('y',12).attr('height',h-12).attr('fill','var(--color-bad)').attr('opacity',.14);
      const values=[initial,...monthly.map(v=>v.stock)],trace=d3.area().x(v=>x(v[0])).y0(y(0)).y1(v=>y(v[1]));
      // stock that runs out within a month reaches zero there, not at the month's end: the line keeps its slope down to zero
      const points=values.flatMap((v,i)=>i&&monthly[i-1].loss&&values[i-1]>1e-8?[[i-1+values[i-1]/(values[i-1]+monthly[i-1].loss),0],[i,v]]:[[i,v]]);
      svg.append('path').attr('d',trace(points)).attr('fill',el0).attr('opacity',.18);
      svg.append('path').attr('d',trace.lineY1()(points)).attr('stroke',el0).attr('fill','none').attr('stroke-width',2.7);
      for(const p of periods)svg.append('circle').attr('cx',x(p.end)).attr('cy',y(values[p.end])).attr('r',4).attr('fill',el0).append('title').text(p.name+' · '+tons(values[p.end]));
      // the figure of the starting stock moves above the first period's when the two are at about the same height
      const y0=y(initial),y1=y(values[periods[0].end]);
      const zero=v=>v<1e-8,write=(i,py,anchor)=>figure(x(i)+(i?0:3),py,tons(values[i]),zero(values[i])?null:ink,anchor,zero(values[i])?' empty':'');
      write(0,Math.min(h-5,y0-8,Math.abs(y1-8-y0)<16||Math.abs(y1-y0)<14?y1-21:h),'start');
      for(const p of periods)write(p.end,Math.min(h-5,y(values[p.end])-8));
      add(chart,'p','yf-muted',T('赤い帯は在庫を使い切り、需要を満たせない月です。','Red bands mark months when stock has run out and demand is not met.','红色区域表示库存已耗尽、需求无法满足的月份。')+pan);
    }
    {
      // supply up, demand down, and the balance of the two as a line. Demand is what is wanted, not what is used up:
      // a shortfall comes out of stock first, and what stock cannot cover is unmet
      const {chart,legend,svg,x,y,h,w,inside,figure,pan}=frame(T('需要と供給量の推移（収支）','Demand, supply and balance','需求与供应量走势（收支）'),[-d3.max(periods,p=>p.use)*1.12,Math.max(d3.max(periods,p=>p.supply),d3.max(periods,p=>p.use)*.1)*1.12],300);
      const key=(text,cls,style)=>{const e=add(legend,'span');Object.assign(add(e,'i','sw'+cls).style,style);e.append(text)};
      const down='color-mix(in srgb, var(--color-fg-muted) 55%, var(--color-bg))',line='var(--color-fg)';
      const names=[T('供給量','Supply','供应量'),T('需要','Demand','需求'),T('収支（供給量−需要）','Balance (supply minus demand)','收支（供应量−需求）')];
      key(names[0],'',{background:el0});key(names[1],'',{background:down});key(names[2],' ln',{borderTop:'2px solid '+line});
      const width=p=>Math.min(56,(x(p.end)-x(p.i))*.62),mid=p=>(x(p.i)+x(p.end))/2;
      for(const p of periods)for(const [v,fill,cls,name] of [[p.supply,el0,'flow-in',names[0]],[-p.use,down,'flow-out',names[1]]]){
        svg.append('rect').attr('class',cls).attr('x',mid(p)-width(p)/2).attr('width',width(p)).attr('y',Math.min(y(0),y(v))).attr('height',Math.abs(y(v)-y(0))).attr('fill',fill).attr('opacity',.8).append('title').text(name+' '+p.name+' · '+tons(Math.abs(v))+(v<0&&p.loss?T('（うち未充足 ',' (unmet: ','（其中未满足 ')+tons(p.loss)+T('）',')','）'):''));
      }
      svg.append('line').attr('x1',64).attr('x2',w-30).attr('y1',y(0)).attr('y2',y(0)).attr('stroke','var(--color-fg-muted)');
      const bal=p=>p.supply-p.use;
      svg.append('path').attr('class','flow-net').attr('d',d3.line().x(mid).y(p=>y(bal(p)))(periods)).attr('stroke',line).attr('fill','none').attr('stroke-width',2.2);
      for(const p of periods){
        const b=bal(p),cy=y(b),top=y(p.supply)-6,low=y(-p.use)+14;
        svg.append('circle').attr('cx',mid(p)).attr('cy',cy).attr('r',4).attr('fill',line).attr('stroke','var(--color-bg)').attr('stroke-width',1.5).append('title').text(names[2]+' '+p.name+' · '+(Math.abs(b)<1e-6?'0':sign(b)+num1(Math.abs(b)))+' t');
        inside(figure(mid(p),top,tons(p.supply),ink));
        inside(figure(mid(p),low,tons(p.use),'var(--color-fg-2)'));
        // the balance: on the far side of zero from the point, else on the near side; where the bars are too short for either,
        // outside the bar's own figure
        const free=v=>Math.abs(v-low)>=15&&Math.abs(v-top)>=15;
        const by=[b<0?cy+17:cy-9,b<0?cy-9:cy+17].find(free)??(b<0?low+14:top-14);
        inside(figure(mid(p),by,signed(b),b<= -.5?'var(--color-bad)':line)).classed('flow-balance',true);
      }
      const short=d3.sum(monthly,v=>Math.max(0,use-v.supply)),drawn=Math.max(0,short-totalLoss);
      add(chart,'p','yf-muted',T('棒は各期間の合計で、供給量を上、需要を下に示します。収支のマイナス分は在庫を取り崩して補い、在庫が尽きた後の分は未充足（供給できない量）になります。','Bars are totals for each period: supply upward, demand downward. A negative balance is covered from stock; once stock has run out, the rest is unmet demand that cannot be supplied.','柱形为各期间合计，供应量向上、需求向下。收支为负的部分先动用库存弥补，库存耗尽后的部分即为未满足需求（无法供应的量）。')+pan);
      if(short>1e-6)add(chart,'p','yf-muted flow-split',T(`この条件の不足 ${tons(short)} の内訳：在庫の取り崩し ${tons(drawn)}、未充足 ${tons(totalLoss)}。`,`Shortfall under these conditions: ${tons(short)}, of which ${tons(drawn)} is drawn from stock and ${tons(totalLoss)} is unmet.`,`当前条件下的缺口为${tons(short)}，其中动用库存${tons(drawn)}，未满足${tons(totalLoss)}。`));
    }
    add(el,'h2','',T('期間別の内訳','Breakdown by period','各期间明细'));
    table(el,[T('期間','Period','期间'),T('需要','Demand','需求'),T('供給','Supply','供应'),T('必要初期在庫','Starting stock required','必要期初库存'),T('期末在庫','Closing stock','期末库存'),T('未充足','Unmet demand','未满足')],periods.map(p=>{
      const end=monthly[p.end-1];
      return [p.name,...[p.use,p.supply,end.required,end.stock,p.loss].map(tons)];
    }));
    add(el,'p','yf-muted',T('数値は四捨五入した整数のため、合計が合わないことがあります。在庫月数の基準は削減前の需要。毎月の供給・需要は年計の1/12とし、余剰を繰り越します。初期在庫は実測値ではなく仮定です。','Figures are rounded to whole numbers, so totals may not add up. Months of stock are based on demand before the reduction. Supply and demand in each month are 1/12 of the annual figure, and any surplus is carried forward. The starting stock is an assumption, not a measured value.','数值四舍五入取整，合计可能略有出入。库存月数以削减前的需求为基准。每月供应与需求按全年的1/12计算，盈余结转至下月。期初库存为假设值，并非实测值。'));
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

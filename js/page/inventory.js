// ---- 必要在庫分析 (inventory): the controls and the drawing; the figures come from stock-model.js ----
// The tab's heading is in index.html.
(() => {
  if (document.documentElement.classList.contains('yf-embed')) return; // the report's figure windows show other tabs
  const { num1, num, tons, add, choose, metrics, table, elementTab } = window.yfUI;
  const perYear=v=>yfTf('{v} t/年',{v:num(v)});

  // The start of the period as two number boxes, YYYY and MM. A complete figure in range takes effect as it is typed;
  // on leaving the box, one out of range goes to the nearest end and an empty one returns to the figure in use.
  function startFields(bar,state,refresh){
    const title=yfT('起点（月初）');
    const box=add(bar,'div');add(box,'span','lbl',title);
    const seg=add(box,'span','an-start');seg.setAttribute('role','group');seg.setAttribute('aria-label',title);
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
    field('year',yfFCYears[0],yfFCYears.at(-1),'YYYY',yfT('年','start'),yfT('年','start-unit'));
    field('month',1,12,'MM',yfT('月','start'),yfT('月','start-unit'));
  }
  // The interval and the three sliders; returns the slider of the re-routed imports, whose note shows tonnes
  function moreControls(controls,state,refresh){
    choose(controls,yfT('集計単位'),[[12,yfT('年度')],[3,yfT('四半期')],[1,yfT('月次')]],state.step,v=>{state.step=v;refresh()});
    const more=document.getElementById('inventory-sliders');
    const slider=(key,title,max,text)=>{
      const label=add(more,'label'),cap=add(label,'span','',title),out=add(cap,'b','',text(state[key])),input=add(label,'input');
      input.type='range';input.min=0;input.max=max;input.step=1;input.value=state[key];
      const show=(note='')=>{out.textContent=text(state[key])+note};
      input.oninput=()=>{state[key]=+input.value;show();refresh()};
      return {label,show};
    };
    const percent=v=>v+'%';
    slider('months',yfT('仮の初期在庫'),84,n=>yfTf('{n}か月',{n}));
    slider('cut',yfT('需要削減率'),80,percent);
    // 100% is today's level. Five times it is about the whole demand for Y, so the rate needed is within reach in most cases.
    return slider('rate',yfT('中国産迂回輸入の維持率'),500,percent);
  }
  elementTab('inventory',{
    state:{e:'Y',scenario:'基本',year:2027,month:1,spec:true,cn:true,step:12,months:8,cut:0,rate:100},
    period:startFields,
    more:moreControls,
    sync(s,rate,cnShown){rate.label.hidden=!cnShown||!s.cn},
    draw(el,{state:s,demand,rows,more:rate}){
      const m=window.yfStock.run({demand,rows,state:s,years:yfFCYears,volume:yfFCVolume,isCN:yfFCIsCN});
      rate.show(m.level?yfTf('（{v}）',{v:perYear(m.level*s.rate/100)}):'');
      outcomeCards(el,s,m,demand);
      neededCards(el,s,m,demand);
      const frame=chartFrames(el,s,m);
      stockChart(frame,s,m);
      balanceChart(frame,s,m);
      periodTable(el,m);
    }
  });

  const monthsOf=(v,demand)=>yfTf('{n}か月分',{n:num(v/demand*12)}); // an amount as months of demand before the reduction
  function outcomeCards(el,s,m,demand){
    metrics(el,[
      [yfT('仮の初期在庫'),tons(m.initial),monthsOf(m.initial,demand)],
      [yfT('最初の供給不足'),m.first===null?yfT('期間内なし'):m.date(m.first),yfT(s.cut?'削減後の年間需要':'年間需要')+' '+tons(m.demand),m.first===null?'':'warn'],
      [yfT('累積未充足量'),tons(m.unmet),(m.offset?m.date(0):s.year)+' – '+yfFCYears.at(-1),m.unmet?'warn':'']
    ]).classList.add('an-three');
  }
  // what would be enough, changing one setting at a time
  function neededCards(el,s,m,demand){
    const {cut,rate}=m.needed;
    const enough=v=>monthsOf(Math.ceil(v/demand*12-1e-9)*demand/12,demand); // whole months rounded up, as the slider takes them, so that they are enough
    metrics(el,[
      [yfT('必要な削減率'),cut?cut+'%':yfT('削減不要'),yfT('期間内に供給不足を出さない最小の率'),cut?'warn':''],
      [yfT('必要な初期在庫'),m.required?tons(m.required)+' / '+enough(m.required):yfT('在庫不要'),
        yfT('期間内に供給不足を出さない最小の在庫')+(m.peak?yfTf('（{y}年末に最大）',{y:m.peak}):''),m.required>m.initial+1e-6?'warn':''],
      [yfT('迂回輸入維持率'),
        rate===null?'—':rate?rate+'% / '+perYear(m.level*rate/100):yfT('維持不要'),
        s.e!=='Y'?yfT('中国産迂回輸入を見込むのはYだけ')
          :rate===null?yfT('中国産迂回輸入分を計算に含めていません')
          :yfTf('期間内に供給不足を出さない最低の率（100%＝現状の{v}）',{v:perYear(m.level)}),
        rate>s.rate?'warn':'']
    ]).classList.add('an-three','an-cuts');
  }

  // the colour of the chosen element, and a shade of it dark enough to read as a figure
  const shades=s=>{const own=yfElColor(s.e);return {own,ink:`color-mix(in srgb, ${own} 60%, var(--color-fg))`}};
  // Returns frame(title, domain, height), which makes one chart: its panel, the axis that stays in place, and the plot that scrolls
  // together with the other chart's. The charts run evenly by month, so a short first period is narrower too:
  // at the same width as the others, the stock line would bend where nothing changes.
  function chartFrames(el,{step},{periods,count}){
    const panes=[];
    // room for the figures: a little more per period when a short first one stands beside the next
    const short=periods.length>1&&periods[0].end<step,least=step===1?48:!short?64:step===3?80:104;
    return (title,domain,h)=>{
      add(el,'h2','',title);
      const chart=add(el,'div','yf-panel'),legend=add(chart,'div','yf-legend'),plot=add(chart,'div','an-scroll');
      panes.push(plot);
      plot.onscroll=()=>{for(const other of panes)if(other.scrollLeft!==plot.scrollLeft)other.scrollLeft=plot.scrollLeft};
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
      periodTicks({svg,x,h,inside},periods,step);
      const figure=(px,py,text,fill,anchor='middle',cls='')=>svg.append('text').attr('class','stock-value'+cls).attr('x',px).attr('y',py).attr('text-anchor',anchor).attr('fill',fill).text(text);
      const pan=w>plot.clientWidth?' '+yfT('横スクロールで両図が連動します。'):'';
      return {chart,legend,svg,back,x,y,h,w,inside,figure,pan};
    };
  }
  function periodTicks({svg,x,h,inside},periods,step){
    periods.forEach((p,k)=>{
      const g=svg.append('g').attr('class','tick'),cx=(x(p.i)+x(p.end))/2,yearly=step===12&&!p.part;
      g.append('line').attr('x1',x(p.i)).attr('x2',x(p.i)).attr('y1',12).attr('y2',h).attr('opacity',p.m===1?1:.35);
      inside(g.append('text').attr('x',cx).attr('y',h+16).attr('text-anchor','middle').text(yearly?p.year:p.part));
      if(!yearly&&(!k||p.m%(step===1?3:6)===1))inside(g.append('text').attr('x',cx).attr('y',h+32).attr('text-anchor','middle').attr('font-weight',700).text(p.year));
    });
  }

  function stockChart(frame,s,{monthly,initial,periods,gaps,date}){
    const {own,ink}=shades(s);
    const {chart,legend,svg,back,x,y,h,figure,pan}=frame(yfT('在庫推移予測'),[0,Math.max(1,initial,d3.max(monthly,v=>v.stock))*1.05],236);
    const ranges=gaps.map(({start,end})=>date(start)+(end>start+1?' – '+date(end-1):'')).join(' / ');
    const gap=add(legend,'span');add(gap,'i','sw gap');gap.append(yfT('選択条件の不足期間')+'  '+(ranges||yfT('なし','inventory')));
    for(const {start,end} of gaps)back.append('rect').attr('class','stock-gap').attr('x',x(start)).attr('width',x(end)-x(start)).attr('y',12).attr('height',h-12).attr('fill','var(--color-bad)').attr('opacity',.14);
    const values=[initial,...monthly.map(v=>v.stock)],trace=d3.area().x(v=>x(v[0])).y0(y(0)).y1(v=>y(v[1]));
    // stock that runs out within a month reaches zero there, not at the month's end: the line keeps its slope down to zero
    const points=values.flatMap((v,i)=>i&&monthly[i-1].loss&&values[i-1]>1e-8?[[i-1+values[i-1]/(values[i-1]+monthly[i-1].loss),0],[i,v]]:[[i,v]]);
    svg.append('path').attr('d',trace(points)).attr('fill',own).attr('opacity',.18);
    svg.append('path').attr('d',trace.lineY1()(points)).attr('stroke',own).attr('fill','none').attr('stroke-width',2.7);
    for(const p of periods)svg.append('circle').attr('cx',x(p.end)).attr('cy',y(values[p.end])).attr('r',4).attr('fill',own).append('title').text(p.name+' · '+tons(values[p.end]));
    // the figure of the starting stock moves above the first period's when the two are at about the same height
    const y0=y(initial),y1=y(values[periods[0].end]);
    const zero=v=>v<1e-8,write=(i,py,anchor)=>figure(x(i)+(i?0:3),py,tons(values[i]),zero(values[i])?null:ink,anchor,zero(values[i])?' empty':'');
    write(0,Math.min(h-5,y0-8,Math.abs(y1-8-y0)<16||Math.abs(y1-y0)<14?y1-21:h),'start');
    for(const p of periods)write(p.end,Math.min(h-5,y(values[p.end])-8));
    add(chart,'p','yf-muted',yfT('赤い帯は在庫を使い切り、需要を満たせない月です。')+pan);
  }

  // supply up, demand down, and the balance of the two as a line. Demand is what is wanted, not what is used up:
  // a shortfall comes out of stock first, and what stock cannot cover is unmet
  function balanceChart(frame,s,{periods,short,drawn,unmet}){
    const {own,ink}=shades(s);
    const f=frame(yfT('需要と供給量の推移（収支）'),[-d3.max(periods,p=>p.use)*1.12,Math.max(d3.max(periods,p=>p.supply),d3.max(periods,p=>p.use)*.1)*1.12],300);
    const {chart,legend,svg,x,y,w,pan}=f;
    const key=(text,cls,style)=>{const e=add(legend,'span');Object.assign(add(e,'i','sw'+cls).style,style);e.append(text)};
    const down='color-mix(in srgb, var(--color-fg-muted) 55%, var(--color-bg))',line='var(--color-fg)';
    const names=[yfT('供給量'),yfT('需要'),yfT('収支（供給量−需要）')];
    key(names[0],'',{background:own});key(names[1],'',{background:down});key(names[2],' ln',{borderTop:'2px solid '+line});
    const width=p=>Math.min(56,(x(p.end)-x(p.i))*.62),mid=p=>(x(p.i)+x(p.end))/2;
    for(const p of periods)for(const [v,fill,cls,name] of [[p.supply,own,'flow-in',names[0]],[-p.use,down,'flow-out',names[1]]]){
      svg.append('rect').attr('class',cls).attr('x',mid(p)-width(p)/2).attr('width',width(p)).attr('y',Math.min(y(0),y(v))).attr('height',Math.abs(y(v)-y(0))).attr('fill',fill).attr('opacity',.8).append('title').text(name+' '+p.name+' · '+tons(Math.abs(v))+(v<0&&p.loss?yfTf('（うち未充足 {v}）',{v:tons(p.loss)}):''));
    }
    svg.append('line').attr('x1',64).attr('x2',w-30).attr('y1',y(0)).attr('y2',y(0)).attr('stroke','var(--color-fg-muted)');
    svg.append('path').attr('class','flow-net').attr('d',d3.line().x(mid).y(p=>y(p.supply-p.use))(periods)).attr('stroke',line).attr('fill','none').attr('stroke-width',2.2);
    for(const p of periods)balanceFigures(f,p,mid(p),{ink,line,name:names[2]});
    add(chart,'p','yf-muted',yfT('棒は各期間の合計で、供給量を上、需要を下に示します。収支のマイナス分は在庫を取り崩して補い、在庫が尽きた後の分は未充足（供給できない量）になります。')+pan);
    if(short>1e-6)add(chart,'p','yf-muted flow-split',yfTf('この条件の不足 {short} の内訳：在庫の取り崩し {drawn}、未充足 {unmet}。',{short:tons(short),drawn:tons(drawn),unmet:tons(unmet)}));
  }
  // the point of the balance line and the three figures of one period
  function balanceFigures({svg,y,inside,figure},p,cx,{ink,line,name}){
    const sign=v=>v>0?'+':'−', signed=v=>Math.abs(v)<1e-6?'0 t':Math.abs(v)<.5?'±0 t':sign(v)+tons(Math.abs(v));
    const b=p.supply-p.use,cy=y(b),top=y(p.supply)-6,low=y(-p.use)+14;
    svg.append('circle').attr('cx',cx).attr('cy',cy).attr('r',4).attr('fill',line).attr('stroke','var(--color-bg)').attr('stroke-width',1.5).append('title').text(name+' '+p.name+' · '+(Math.abs(b)<1e-6?'0':sign(b)+num1(Math.abs(b)))+' t');
    inside(figure(cx,top,tons(p.supply),ink));
    inside(figure(cx,low,tons(p.use),'var(--color-fg-2)'));
    // the balance: on the far side of zero from the point, else on the near side; where the bars are too short for either,
    // outside the bar's own figure
    const free=v=>Math.abs(v-low)>=15&&Math.abs(v-top)>=15;
    const by=[b<0?cy+17:cy-9,b<0?cy-9:cy+17].find(free)??(b<0?low+14:top-14);
    inside(figure(cx,by,signed(b),b<= -.5?'var(--color-bad)':line)).classed('flow-balance',true);
  }

  function periodTable(el,{periods,monthly}){
    add(el,'h2','',yfT('期間別の内訳'));
    table(el,['期間','需要','供給','必要初期在庫','期末在庫','未充足'].map(v=>yfT(v)),periods.map(p=>{
      const end=monthly[p.end-1];
      return [p.name,...[p.use,p.supply,end.required,end.stock,p.loss].map(tons)];
    }));
    add(el,'p','yf-muted',yfT('数値は四捨五入した整数のため、合計が合わないことがあります。在庫月数の基準は削減前の需要。毎月の供給・需要は年計の1/12とし、余剰を繰り越します。初期在庫は実測値ではなく仮定です。'));
  }
})();

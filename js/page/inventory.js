// ---- 必要在庫分析 (inventory): the controls and the drawing; the figures come from stock-model.js ----
// The tab's heading is in index.html.
(() => {
  if (document.documentElement.classList.contains('yf-embed')) return; // the report's figure windows show other tabs
  const { num1, num, tons, add, choose, metrics, table, elementTab } = window.yfUI;
  const perYear=v=>yfTf('{v} t/年',{v:num(v)});
  // The re-routed imports as set are written as the calculation takes them (297.15 t), not in whole tonnes as the rest of the tab: near a boundary
  // the rounded amount would need another cut than the one given. What is needed is another kind of figure: see least().
  // Two decimals, and more only where those would need another cut too (171.9225 t and 171.92 t): see decimals().
  const asSet=(v,digits=2)=>yfTf('{v} t/年',{v:v>0&&v<.5*10**-digits?'<'+10**-digits:window.yfStock.written(v,digits).toLocaleString('en-US',{maximumFractionDigits:digits})});
  const wholeCut=v=>Math.ceil(v-1e-7)+0; // a cut that must be enough: whole %, rounded up
  const decimals=(t,stock,factor)=>[2,3,4,5,6].find(n=>wholeCut(t.cutWritten(stock,factor,n))===wholeCut(t.cutNow(stock,factor)))??6;
  const least=v=>Math.ceil(v-1e-6)+0; // an amount that must be enough: whole tonnes, always rounded up
  // The re-routed imports at 100%. They are today's amount as long as the forecast's assumptions are; the user can change those on 供給予測,
  // by year too, and then the amount shown is that of the year with the most. Years before the start do not count.
  function importsKind(s,rows){
    const course=list=>yfFCYears.filter(y=>y>=s.year).map(y=>d3.sum(list.filter(a=>yfFCIsCN(a.source)),a=>yfFCVolume(a,y)));
    const now=course(rows),given=course(dash.data('forecast_assumptions').data.filter(a=>a.element===s.e&&a.scenario===s.scenario));
    const uneven=now.some(v=>Math.abs(v-now[0])>1e-6),same=now.every((v,i)=>Math.abs(v-given[i])<1e-6);
    return {uneven,same,suffix:uneven?yfT('（最大の年）'):same?'':yfT('（設定値）')};
  }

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
  // A wide landscape screen (a monitor, a tablet on its side): the two linked charts stand side by side, and the shortage chart is a square
  // with its controls beside it. The class is set at each drawing, so that the layout and the sizes drawn always belong together.
  const wide=matchMedia('(min-width: 1000px) and (orientation: landscape)');
  wide.addEventListener('change',()=>dash.draw('inventory'));
  // The square follows the height of the window too. 100svh is the height with a tablet's address bar showing: it stays the same when the
  // bar slides away while the page is scrolled, so that the chart does not change under the finger.
  const ruler=add(document.body,'div','window-height');
  const windowHeight=()=>ruler.offsetHeight||innerHeight;
  let drawnFor=windowHeight(),timer;
  addEventListener('resize',()=>{clearTimeout(timer);timer=setTimeout(()=>{if(wide.matches&&windowHeight()!==drawnFor)dash.draw('inventory')},150)});
  elementTab('inventory',{
    state:{e:'Y',scenario:'基本',year:2027,month:1,spec:true,cn:true,step:12,months:8,cut:0,rate:100},
    period:startFields,
    more:moreControls,
    sync(s,rate,cnShown){rate.label.hidden=!cnShown||!s.cn},
    draw(el,{state:s,demand,rows,rowsOf,more:rate}){
      el.classList.toggle('wide',wide.matches);drawnFor=windowHeight();
      const given=scenario=>({demand,rows:scenario?rowsOf(scenario):rows,state:s,years:yfFCYears,volume:yfFCVolume,isCN:yfFCIsCN});
      const m=window.yfStock.run(given());
      const kind=importsKind(s,rows);
      const own=window.yfStock.tradeoff(given()),precise=factor=>decimals(own,demand*s.months/12,factor);
      const factor=s.rate/100;
      rate.show(m.level?yfTf('（{v}）',{v:asSet(m.level*factor,precise(factor))})+(kind.uneven?kind.suffix:''):'');
      outcomeCards(el,s,m,demand);
      neededCards(el,s,m,demand,kind,asSet(m.level,precise(1)));
      const runs=['楽観','基本','悲観'].map(name=>name===s.scenario?{name,...m}:{name,...window.yfStock.run(given(name))});
      const frame=chartFrames(el,s,m,runs);
      stockChart(frame,s,m,runs);
      balanceChart(frame,s,m);
      const trade=(scenario,start)=>window.yfStock.tradeoff({...given(scenario),state:{...s,...start}});
      shortageChart(el,s,demand,trade,kind);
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
  function neededCards(el,s,m,demand,kind,full){
    const {cut,rate}=m.needed;
    const enough=v=>monthsOf(Math.ceil(v/demand*12-1e-9)*demand/12,demand); // whole months rounded up, as the slider takes them, so that they are enough
    metrics(el,[
      [yfT('必要な削減率'),cut?cut+'%':yfT('削減不要'),yfT('期間内に供給不足を出さない最小の率'),cut?'warn':''],
      [yfT('必要な初期在庫'),m.required?tons(least(m.required))+' / '+enough(m.required):yfT('在庫不要'),
        yfT('期間内に供給不足を出さない最小の在庫')+(m.peak?yfTf('（{y}年末に最大）',{y:m.peak}):''),m.required>m.initial+1e-6?'warn':''],
      [yfT('迂回輸入維持率'),
        rate===null||rate===Infinity?'—':rate?rate+'% / '+perYear(least(m.level*rate/100))+(kind.uneven?kind.suffix:''):yfT('維持不要'),
        s.e!=='Y'?yfT('中国産迂回輸入を見込むのはYだけ')
          :rate===null?yfT(s.cn?'供給予測の前提で、迂回輸入が0になっています':'中国産迂回輸入分を計算に含めていません')
          :rate===Infinity?yfT('迂回輸入が0の年に不足するため、維持率を上げても防げません')
          :yfTf(kind.same?'期間内に供給不足を出さない最低の率（100%＝現状の{v}、1%単位で切り上げ）':'期間内に供給不足を出さない最低の率（100%＝{v}、1%単位で切り上げ）',{v:full+kind.suffix}),
        rate>s.rate?'warn':'']
    ]).classList.add('an-three','an-cuts');
  }

  // the colour of the chosen element, and a shade of it dark enough to read as a figure
  const shades=s=>{const own=yfElColor(s.e);return {own,ink:`color-mix(in srgb, ${own} 60%, var(--color-fg))`}};
  // Returns frame(title, domain, height), which makes one chart: its panel, the axis that stays in place, and the plot that scrolls
  // together with the other chart's. The charts run evenly by month, so a short first period is narrower too:
  // at the same width as the others, the stock line would bend where nothing changes.
  function chartFrames(el,{step},{periods,count},runs){
    const pair=add(el,'div','stock-pair'),panes=[],given=new Map(); // given: where a chart was put to follow the other one
    // room for the figures: a little more per period when a short first one stands beside the next
    const short=periods.length>1&&periods[0].end<step,longest=Math.max(...runs.flatMap(r=>[r.initial,...r.monthly.map(v=>v.balance)]).map(v=>signed(v).length));
    const least=step===1?Math.max(48,longest*6.5+6):!short?(step===12&&wide.matches?54:64):step===3?80:104; // by month, the stock of one must not touch the next
    return (title,domain,h)=>{
      const cell=add(pair,'div','stock-cell');add(cell,'h2','',title);
      const chart=add(cell,'div','yf-panel'),legend=add(chart,'div','yf-legend'),plot=add(chart,'div','an-scroll'),notes=add(chart,'div','stock-notes');
      panes.push(plot);
      // a chart that only followed must not send its position back: the one being scrolled has moved on and would be pulled back
      plot.onscroll=()=>{
        const followed=given.has(plot)&&Math.abs(plot.scrollLeft-given.get(plot))<1;
        given.delete(plot);
        if(followed)return;
        for(const other of panes)if(Math.abs(other.scrollLeft-plot.scrollLeft)>=.5){other.scrollLeft=plot.scrollLeft;given.set(other,other.scrollLeft)}
      };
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
      return {notes,legend,svg,back,x,y,h,w,inside,figure,pan};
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

  // The stock in the three scenarios: the chosen one as a full line with its area filled, the other two dashed.
  // It is not stopped at zero: it is the running balance with the starting stock, not the stock itself, and below zero is the shortfall added
  // up so far. That stays below zero after the shortage is over, so the months with a new shortage have a bar of their own on the axis.
  function stockChart(frame,s,m,runs){
    const {own,ink}=shades(s),bad='var(--color-bad)',zero=-1e-6;
    const look={楽観:{color:`color-mix(in srgb, ${own} 70%, var(--color-bg))`,dash:'2 4'},基本:{color:own,dash:'6 4'},悲観:{color:`color-mix(in srgb, ${own} 45%, var(--color-fg))`,dash:'12 5'}};
    const lines=runs.map(r=>{
      const values=[r.initial,...r.monthly.map(v=>v.balance)],low=Math.min(...values);
      return {name:r.name,values,low,months:r.monthly,...look[r.name],...(r.name===s.scenario&&{on:true,color:own,dash:null})};
    });
    const on=lines.find(l=>l.on),min=Math.min(0,...lines.map(l=>l.low)),max=Math.max(1,...lines.flatMap(l=>l.values)),room=(max-min)*.08;
    const {notes,legend,svg,back,x,y,h,w,figure,pan}=frame(yfT('在庫推移予測（初期在庫込みの累積収支）'),[min<zero?min-room:0,max+room],320);
    const key=(cls,text,style={})=>{const e=add(legend,'span');Object.assign(add(e,'i','sw'+cls).style,style);e.append(text);return e};
    key('',yfT('累積収支がプラス'),{background:own,opacity:.3});key(' gap',yfT('累積収支がマイナス'));
    if(m.unmet)key('',yfT('新たな供給不足が出る期間'),{background:bad,height:'5px'});
    for(const l of lines){
      const e=key(' ln',yfT(l.name)+'  '+(l.low<zero?yfTf('累積収支の最低 {v}（{d}末）',{v:signed(l.low),d:m.date(l.values.indexOf(l.low)-1)}):yfT('不足なし')));
      e.classList.toggle('on',!!l.on);e.firstChild.remove();
      const mark=d3.create('svg').attr('width',30).attr('height',8).attr('aria-hidden','true').style('margin-right','6px');
      mark.append('line').attr('x1',1).attr('x2',29).attr('y1',4).attr('y2',4).attr('stroke',l.color).attr('stroke-width',l.on?3:2).attr('stroke-dasharray',l.dash);
      e.prepend(mark.node());
    }
    // between the line and zero, with the points where the line crosses zero, so that the two colours meet there
    const points=on.values.flatMap((v,i)=>{const a=on.values[i-1];return i&&a*v<0?[[i-1+a/(a-v),0],[i,v]]:[[i,v]]});
    const fill=(cls,part,color,opacity)=>back.append('path').attr('class',cls).attr('d',d3.area().x(p=>x(p[0])).y0(y(0)).y1(p=>y(part(p[1],0)))(points)).attr('fill',color).attr('opacity',opacity);
    fill('stock-plus',Math.max,own,.2);
    if(on.low<zero)fill('stock-minus',Math.min,bad,.14);
    m.monthly.forEach((v,i)=>{ // the months with a new shortage, each run of them as one bar
      if(!v.loss||m.monthly[i-1]?.loss)return;
      let end=i+1;while(m.monthly[end]?.loss)end++;
      svg.append('rect').attr('class','stock-loss').attr('x',x(i)).attr('width',x(end)-x(i)).attr('y',h+1).attr('height',4).attr('fill',bad).append('title').text(yfT('新たな供給不足が出る期間')+' · '+m.date(i)+' – '+m.date(end-1));
    });
    svg.append('line').attr('x1',64).attr('x2',w-30).attr('y1',y(0)).attr('y2',y(0)).attr('stroke','var(--color-fg-muted)');
    const path=d3.line().x((_,i)=>x(i)).y(v=>y(v)),order=[...lines.filter(l=>!l.on),on]; // the chosen one on top
    for(const l of order)svg.append('path').attr('class',l.on?'stock-line':'stock-other').attr('data-scenario',l.name).attr('d',path(l.values)).attr('stroke',l.color).attr('fill','none').attr('stroke-width',l.on?2.8:1.6).attr('stroke-dasharray',l.dash).attr('stroke-linecap',l.on?'round':null);
    for(const l of order)for(const {end:i} of m.periods)svg.append('circle').attr('data-scenario',l.name).attr('cx',x(i)).attr('cy',y(l.values[i])).attr('r',l.on?3.5:2.5).attr('fill',l.color).append('title').text(yfT(l.name)+' '+m.date(i-1)+' · '+signed(l.values[i])+' · '+yfTf('期末在庫 {v}',{v:tons(l.months[i-1].stock)}));
    // a figure at the end of each period, as in the chart of supply and demand. Those of one period always stand in the order of their
    // values, the highest above its point and the lowest below; the same figure is written once, for the chosen scenario if it is its
    let start=y(m.initial)-9;
    for(const {end:i} of m.periods){
      const row=[];
      for(const l of [on,...order])if(!row.some(q=>q.text===signed(l.values[i])))row.push({l,v:l.values[i],cy:y(l.values[i]),text:signed(l.values[i])});
      row.sort((a,b)=>b.v-a.v);
      const top=row[0],low=row.at(-1),mid=row.length>2&&row[1];
      top.at=top.cy-9;
      if(low!==top||low.v<zero)low.at=low.cy+17;
      if(mid){
        const above=mid.cy-top.cy,below=low.cy-mid.cy;
        // beside its own point where there is room, else next to the figure of the nearer one
        mid.at=above>=22&&above>=below?mid.cy-8:below>=22?mid.cy+16:above>=22?mid.cy-8:above<below?top.at:low.at;
        if(mid.at===low.at)low.at+=13;
      }
      if(low.at>h-4)low.at=low.cy-9; // no room above the axis
      for(let k=row.length-2;k>=0;k--)row[k].at=Math.min(row[k].at,row[k+1].at-13);
      for(const {l,v,text,at} of row)figure(x(i),at,text,v<zero?bad:l.on?ink:`color-mix(in srgb, ${l.color} 60%, var(--color-fg))`,'middle',l.on?'':' other').attr('data-scenario',l.name);
      // the figure of the starting stock moves up, clear of the first period's
      if(x(i)-x(0)<80&&row.some(q=>Math.abs(q.at-start)<14))start=top.at-14;
    }
    figure(x(0)+3,start,tons(m.initial),ink,'start');
    add(notes,'p','yf-muted',yfT('線は、初期在庫に毎月の供給量と需要の差を足していった累積収支で、実際の在庫残高ではありません（在庫残高は「期間別の内訳」の期末在庫）。最も低い時点のマイナスの大きさが、初期在庫に足りない量です。過ぎた期間の不足は後から埋められないため、供給が需要を上回って在庫が戻った後も、線はマイナスのまま残ることがあります。')+pan);
  }

  // supply up, demand down, and the balance of the two as a line. Demand is what is wanted, not what is used up:
  // a shortfall comes out of stock first, and what stock cannot cover is unmet
  function balanceChart(frame,s,{periods,short,drawn,unmet}){
    const {own,ink}=shades(s);
    const f=frame(yfT('需要と供給量の推移（収支）'),[-d3.max(periods,p=>p.use)*1.12,Math.max(d3.max(periods,p=>p.supply),d3.max(periods,p=>p.use)*.1)*1.12],wide.matches?320:300);
    const {notes,legend,svg,x,y,w,pan}=f;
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
    add(notes,'p','yf-muted',yfT('棒は各期間の合計で、供給量を上、需要を下に示します。収支のマイナス分は在庫を取り崩して補い、在庫が尽きた後の分は未充足（供給できない量）になります。')+pan);
    if(short>1e-6)add(notes,'p','yf-muted flow-split',yfTf('この条件の不足 {short} の内訳：在庫の取り崩し {drawn}、未充足 {unmet}。',{short:tons(short),drawn:tons(drawn),unmet:tons(unmet)}));
  }
  // the point of the balance line and the three figures of one period
  function balanceFigures({svg,y,inside,figure},p,cx,{ink,line,name}){
    const sign=v=>v>0?'+':'−', signed=v=>Math.abs(v)<1e-6?'0 t':sign(v)+tons(Math.abs(v));
    const b=p.supply-p.use,cy=y(b),top=y(p.supply)-6,low=y(-p.use)+14;
    svg.append('circle').attr('cx',cx).attr('cy',cy).attr('r',4).attr('fill',line).attr('stroke','var(--color-bg)').attr('stroke-width',1.5).append('title').text(name+' '+p.name+' · '+(Math.abs(b)<1e-6?'0':sign(b)+num1(Math.abs(b)))+' t');
    inside(figure(cx,top,tons(p.supply),ink));
    inside(figure(cx,low,tons(p.use),'var(--color-fg-2)'));
    // the balance: on the far side of zero from the point, else on the near side; where the bars are too short for either,
    // outside the bar's own figure
    const free=v=>Math.abs(v-low)>=15&&Math.abs(v-top)>=15;
    const by=[b<0?cy+17:cy-9,b<0?cy-9:cy+17].find(free)??(b<0?low+14:top-14);
    inside(figure(cx,by,signed(b),b< -1e-6?'var(--color-bad)':line)).classed('flow-balance',true);
  }

  const signed=v=>(v< -1e-6?'−':'')+tons(Math.abs(v)); // a shortage below half a tonne reads −<1 t, never 0 t

  // Which re-routed imports (up) and cuts in demand (across) leave a shortage, for the starting stock and the start month of the two
  // sliders above the chart. They move this chart only. When the same setting of the tab changes, the slider follows it;
  // the button sets both to the tab's settings as they are at that moment.
  // Only for Y is today's amount of imports known: the others have no line for it, and the axis reads what would be needed.
  // The axis is one amount imported every year. When the imports set on 供給予測 differ by year, no single level is today's: there is no line
  // and no diamond then, the amounts are written below the chart instead.
  const shortSet={},followed={}; // the chart's settings, and the tab's when last seen
  function shortageChart(el,s,demand,trade,kind){
    const {own,ink}=shades(s),known=s.e==='Y',first=yfFCYears[0],title=yfT('供給不足が起きる範囲（追加輸入量と削減率）');
    if(s.months!==followed.months)shortSet.months=followed.months=s.months;
    if(s.year!==followed.year||s.month!==followed.month)for(const o of [shortSet,followed])Object.assign(o,{year:s.year,month:s.month});
    add(el,'h2','',title);
    const chart=add(el,'div','yf-panel shortage'),square=wide.matches,left=square&&add(chart,'div','an-scroll'),side=square?add(chart,'div','short-side'):chart;
    const sliders=add(side,'div','an-sliders'),legend=add(side,'div','yf-legend'),plot=left||add(chart,'div','an-scroll'),byYear=add(side,'p','yf-muted short-years'),cards=add(side,'div','short-points'),rest=add(side,'p','yf-muted short-rest');
    // While a slider is dragged it takes any value, so that the thumb and the area move evenly and not by whole months (7 px each);
    // the figures are those of the nearest step, where it settles on release
    const at={};
    const slider=(key,name,max,step,value,take,text)=>{
      const label=add(sliders,'label'),cap=add(label,'span','',name),out=add(cap,'b'),input=add(label,'input');
      Object.assign(input,{type:'range',min:0,max,step,value});input.dataset.short=key;
      const use=()=>{at[key]=+input.value;take(Math.round(at[key]/step)*step);out.textContent=text();input.setAttribute('aria-valuetext',text())};
      const settle=()=>{if(input.step==='any'){input.step=step;use();paint()}same()};
      input.onpointerdown=()=>{input.step='any'};
      input.oninput=()=>{use();paint();same()};
      input.onchange=input.onkeydown=input.onblur=input.onpointercancel=settle;
      input.onpointerup=()=>setTimeout(settle);
      use();
      return v=>{input.step=step;input.value=v;use()};
    };
    const month=v=>({year:first+Math.floor(v/12),month:v%12+1}); // also part of the way through a month
    const months=({year,month:m})=>(year-first)*12+m-1;
    const setStock=slider('stock',yfT('初期在庫'),84,.5,shortSet.months,v=>{shortSet.months=v},()=>tons(demand*shortSet.months/12)+yfTf('（{n}か月分）',{n:shortSet.months}));
    const setStart=slider('start',yfT('起点（年/月）'),yfFCYears.length*12-1,1,months(shortSet),v=>Object.assign(shortSet,month(v)),()=>shortSet.year+'/'+String(shortSet.month).padStart(2,'0'));
    const match=add(sliders,'button','yf-reset',yfT('全体の設定に合わせる'));match.type='button';
    match.title=yfT('初期在庫と起点を、タブ上部の今の設定に合わせます');
    function same(){match.disabled=shortSet.months===s.months&&months(shortSet)===months(s)}
    match.onclick=()=>{setStock(s.months);setStart(months(s));paint();same()};
    same();
    const key=(cls,text,style={})=>{const e=add(legend,'span');Object.assign(add(e,'i','sw '+cls).style,style);e.append(text);return e};
    key('gap',yfT('2032年末までに供給不足が起きる範囲'));
    key('ln',yfT('境界線（ちょうど不足が出ない）'),{borderTop:'2.5px solid var(--color-bad)'});
    key('ln',yfT('初期在庫ごとの境界線（0〜24か月分）'),{borderTop:'1.5px solid '+own});
    const now=known&&key('diamond',yfT('上で設定した削減率と追加輸入量'),{background:'var(--color-fg)'});
    // the square is as tall as the window below the bar at the top, so that all of it can be seen at once, and leaves 300 px for the controls
    const bar=document.querySelector('.yf-appbar')?.offsetHeight||0,size=Math.max(560,Math.min(windowHeight()-bar-56,chart.clientWidth-42-300));
    if(square)plot.style.width=size+'px';
    const w=square?size:Math.max(plot.clientWidth,680),H=square?w-48:w<900?560:420,svg=d3.select(plot).append('svg').attr('width',w).attr('height',H+46).attr('role','img').attr('aria-label',title);
    const factor=known&&s.cn?s.rate/100:0;
    // the axes depend on the element only, not on the sliders or the scenario, so that what moves is the area
    const worst=['楽観','基本','悲観'].flatMap(name=>d3.range(yfFCYears.length*12).map(i=>trade(name,month(i)).alone));
    const right=Math.max(Math.min(100,Math.ceil(d3.max(worst,v=>v.cut)*1.08/5)*5)||100,known?s.cut:0);
    const top=Math.max(d3.max(worst,v=>v.imports)*1.08||demand,trade(s.scenario,month(0)).level*factor*1.04);
    const x=d3.scaleLinear().domain([0,right]).range([56,w-22]),y=d3.scaleLinear().domain([0,top]).range([H,30]);
    svg.append('g').attr('transform','translate(56,0)').call(d3.axisLeft(y).ticks(7).tickFormat(num1).tickSize(78-w)).call(g=>g.select('.domain').remove());
    svg.append('g').attr('transform',`translate(0,${H})`).call(d3.axisBottom(x).ticks(w<500?5:10).tickFormat(v=>v+'%').tickSize(-(H-30))).call(g=>g.select('.domain').remove()).selectAll('text').attr('dy','1.1em');
    const note=(g,px,py,text,anchor,fill)=>g.append('text').attr('class','stock-value').attr('x',px).attr('y',py).attr('text-anchor',anchor).attr('fill',fill).text(text);
    note(svg,8,16,yfT(known?'追加輸入量（t/年、現状の迂回輸入を含む総量）':'追加輸入量（t/年）'),'start','var(--color-fg-2)');note(svg,w-22,H+40,yfT('需要の削減率（%）'),'end','var(--color-fg-2)');
    // the three points of the boundary, A, B and C, each with a card. B needs an amount of imports set, which only Y has
    const card={};
    for(const name of known?['A','B','C']:['A','C']){const e=add(cards,'div','short-point');e.dataset.point=name;add(e,'i','',name);const text=add(e,'div');card[name]={text:add(text,'span'),value:add(text,'strong')}}
    const area=svg.append('g'),seats=new Map();
    function paint(){
      area.selectAll('*').remove();
      const t=trade(s.scenario,month(at.start)),stock=demand*at.stock/12,line=d3.line().x(p=>x(p[0])).y(p=>y(p[1]));
      const exact=trade(s.scenario,shortSet),held=demand*shortSet.months/12; // the nearest step: the figures written out
      const flat=!factor||exact.flat,imports=flat?exact.level*factor:0,marked=known&&flat; // marked: the imports set have a line
      const end=t.cutFor(stock,0),need=t.cutFor(stock,imports),lowest=t.importsFor(stock,0); // the boundary's two ends, and where it meets the imports set
      const edgeOf=(v,to)=>[...d3.range(0,to,to/160),to].map(c=>[c,t.importsFor(v,c)]),edge=edgeOf(stock,end);
      if(end>1e-6){
        area.append('path').attr('class','short-area').attr('d',line([[0,0],...edge])+'Z').attr('fill','var(--color-bad)').attr('opacity',.16);
        area.append('path').attr('class','short-edge').attr('d',line(edge)).attr('fill','none').attr('stroke','var(--color-bad)').attr('stroke-width',2.6).attr('stroke-linejoin','round');
      }
      // for reference, the boundary for 0 to 24 months of stock; one that leaves no shortage at all has no line
      const marks=d3.range(0,25,2).map(n=>({n,v:demand*n/12})).map(r=>({...r,end:t.cutFor(r.v,0)})).filter(r=>r.end>1e-6);
      for(const r of marks)area.append('path').attr('class','stock-edge').attr('data-months',r.n).attr('d',line(edgeOf(r.v,r.end))).attr('fill','none').attr('stroke',own).attr('stroke-width',1.1).attr('opacity',.85).append('title').text(yfTf('{n}か月 {v}',{n:r.n,v:tons(r.v)}));
      if(end>1e-6)area.select('.short-edge').raise();
      const figures={need:flat?exact.cutFor(held,imports):exact.cutNow(held,factor),least:exact.importsFor(held,0),none:exact.cutFor(held,0)};
      const up=wholeCut,digits=decimals(exact,held,factor),enough=perYear(least(figures.least)); // the least itself: the card 迂回輸入維持率 takes whole % and can be a little above
      // the imports set now, today's amount unless the slider above was moved
      const today=factor&&kind.same&&flat&&Math.abs(factor-1)*exact.level<.5;
      let amount=null;
      if(marked){
        area.append('line').attr('class','imports-now').attr('x1',56).attr('x2',w-22).attr('y1',y(imports)).attr('y2',y(imports)).attr('stroke',own).attr('stroke-width',1.6).attr('stroke-dasharray','5 4');
        amount=note(area,w-26,y(imports)-7,yfTf(today?'迂回輸入 {v}（現状）':'迂回輸入 {v}',{v:asSet(imports,digits)}),'end','var(--color-fg)');
      }
      // A: where the boundary meets no cut, B: the imports set, C: no imports. Each letter stands beside its point with the figure,
      // to the upper right; near the right edge further left and above the line, and above whatever is already there
      const points=[];
      if(end>1e-6)points.push({names:marked&&imports<1e-6?['B','C']:['C'],cut:end,cn:0,text:yfTf('{n}% 以上',{n:up(figures.none)})}); // no imports set: B is C
      if(marked&&imports>=1e-6&&need>1e-6)points.push({names:['B'],cut:need,cn:imports,text:yfTf('{n}% 以上',{n:up(figures.need)})});
      if(lowest>1e-6)points.push({names:['A'],cut:0,cn:lowest,text:yfTf('{v} 以上',{v:enough})});
      const around=(px,py,d)=>({l:px-d,r:px+d,t:py-d,b:py+d}),taken=points.map(p=>around(x(p.cut),y(p.cn),6));
      if(marked)taken.push(around(x(s.cut),y(imports),9));
      if(amount){const b=amount.node().getBBox();taken.push({l:b.x,r:b.x+b.width,t:b.y,b:b.y+b.height})}
      for(const p of points)area.append('circle').attr('class','point').attr('cx',x(p.cut)).attr('cy',y(p.cn)).attr('r',5).attr('fill','var(--color-bad)').attr('stroke','var(--color-bg)').attr('stroke-width',1.5);
      for(const p of points){
        const text=note(area,0,0,p.text,'start','var(--color-bad)'),lead=p.names.length*19+3,long=lead+text.node().getComputedTextLength();
        const from=Math.min(x(p.cut)+10,w-4-long);
        let mid=y(p.cn)-13;
        if(from<x(p.cut))mid=Math.min(mid,y(t.importsFor(stock,Math.max(0,x.invert(from))))-14);
        while(mid>14&&taken.some(b=>from-2<b.r&&from+long+2>b.l&&mid-10<b.b&&mid+10>b.t))mid-=3;
        taken.push({l:from,r:from+long,t:mid-9,b:mid+9});
        text.attr('x',from+lead).attr('y',mid+4);
        p.names.forEach((name,k)=>{
          const g=area.append('g').attr('class','point-name').attr('transform',`translate(${from+8+k*19},${mid})`);
          g.append('circle').attr('r',8).attr('cx',0).attr('cy',0).attr('fill','var(--color-bad)').attr('stroke','var(--color-bg)').attr('stroke-width',1.5);
          g.append('text').attr('text-anchor','middle').attr('y',4).attr('fill','var(--color-bg)').text(name);
        });
      }
      const fixed=[],moving=marked?[[x(s.cut),y(imports)]]:[];
      area.selectAll('.stock-value').each(function(){const b=this.getBBox();(this===amount?.node()?fixed:moving).push(...d3.range(b.x,b.x+b.width+1,10).map(v=>[v,b.y+b.height/2]))});
      area.selectAll('.point').each(function(){moving.push([+this.getAttribute('cx'),+this.getAttribute('cy')])});
      area.selectAll('.point-name').each(function(){const m=this.transform.baseVal[0].matrix;moving.push([m.e,m.f])});
      const bare=edgeNotes(marks,{fixed,moving,seats,left:x(0),end:r=>x(r.end),at:(px,r)=>y(t.importsFor(r.v,x.invert(px))),
        write:r=>note(area,0,0,yfTf('{n}か月 {v}',{n:r.n,v:tons(r.v)}),'middle',ink).classed('edge-note',true)});
      rest.textContent=bare.length?yfTf('短くて文字が入らない線（左下）：{list}',{list:bare.map(r=>yfTf('{n}か月 {v}',{n:r.n,v:tons(r.v)})).join(' / ')}):'';
      if(now)now.classList.toggle('off',!marked); // not `hidden`: when a part stops being hidden the whole tab is drawn again (dash-runtime.mjs), which would end a drag
      if(marked)area.append('path').attr('class','now').attr('d',d3.symbol(d3.symbolDiamond,100)()).attr('transform',`translate(${x(s.cut)},${y(imports)})`).attr('fill','var(--color-fg)').attr('stroke','var(--color-bg)').attr('stroke-width',1.5).append('title').text(yfT('上で設定した削減率と追加輸入量'));
      const fill=(name,text,value)=>{card[name].text.textContent=text;card[name].value.textContent=value};
      const cutOf=v=>v>1e-6?yfTf('{n}% 以上',{n:up(v)}):yfT('不要');
      fill('A',yfT(known?'需要削減を行わない場合に必要な中国産の迂回輸入量':'需要削減を行わない場合に必要な追加輸入量'),figures.least>1e-6?yfTf('{v} 以上',{v:enough}):yfT('不要'));
      if(known)fill('B',today?yfTf('中国産の迂回輸入が2026年実績（{v}、1〜10月分を通年換算）のままだった場合に必要な需要削減率',{v:asSet(imports,digits)})
        :flat?yfTf('中国産の迂回輸入が設定した量（{v}）のままだった場合に必要な需要削減率',{v:asSet(imports,digits)})
        :yfT('中国産の迂回輸入が設定した量（年によって異なる）のままだった場合に必要な需要削減率'),cutOf(figures.need));
      fill('C',yfT(known?'中国産の迂回輸入がなかった場合に必要な需要削減率':'追加輸入がなかった場合に必要な需要削減率'),cutOf(figures.none));
      byYear.textContent=flat?'':yfTf('設定した迂回輸入は年によって量が違うため、1本の線では示していません（{list}）。縦軸は、毎年同じ量を輸入した場合の量です。',{list:byYears(exact.course,factor,digits)});
    }
    paint();
    const notes=(known?'':yfT('この元素は現状の追加輸入量が分からないため、現状の値は示していません。縦軸は、不足を出さないために必要になる量として読んでください。')+' ')+(w>plot.clientWidth?yfT('横にスクロールできます。'):'');
    if(notes.trim())add(side,'p','yf-muted',notes);
  }

  // imports year by year, with years of the same amount together
  function byYears(course,factor,digits){
    const runs=[];
    for(const {y,v} of course){const r=runs.at(-1);if(r&&Math.abs(r.v-v)<1e-6)r.to=y;else runs.push({from:y,to:y,v})}
    return runs.map(r=>r.from+(r.to>r.from?'–'+r.to:'')+': '+asSet(r.v*factor,digits)).join(' / ');
  }

  // The stock of each boundary, written on its line as on a contour map. `fixed` is always in the way; `moving` follows the sliders, and
  // only a note it touches gives way. `seats` remembers how far along its line each note was, so that it stays there while a slider is moved
  const widths=new Map();
  function edgeNotes(marks,{fixed,moving,seats,left,end,at,write}){
    const notes=new Map(),far=(p,list,d)=>list.every(q=>Math.hypot(p[0]-q[0],p[1]-q[1])>=d);
    const place=(r,k,avoid)=>{
      const others=[...notes].filter(([q])=>q!==r).flatMap(([,v])=>v.points),to=end(r),want=seats.get(r.n)??[.3,.62,.46][k%3];
      const spots=[want,...d3.range(.04,.97,.015)].sort((a,b)=>Math.abs(a-want)-Math.abs(b-want));
      for(const f of spots){
        const px=left+(to-left)*f;let half=r.long/2+1,a=0;
        for(let i=0;i<4;i++){a=Math.atan2(at(px+half,r)-at(px-half,r),2*half);half=(r.long/2+1)*Math.cos(a)}
        if(px-half<left+1||px+half>to-1)continue;
        const c=[px,(at(px-half,r)+at(px+half,r))/2];
        if(Math.abs(c[1]-at(px,r))>3)continue; // not across a bend
        const points=d3.range(-4,5).map(i=>[c[0]+i/8*r.long*Math.cos(a),c[1]+i/8*r.long*Math.sin(a)]);
        if(points.every(p=>far(p,others,13)&&far(p,avoid,14)))return {a,c,points,f};
      }
    };
    marks.reverse(); // the shortest line first: it has the least choice
    marks.forEach((r,k)=>{r.text=write(r);r.long=widths.get(r.text.text())??r.text.node().getComputedTextLength();widths.set(r.text.text(),r.long);const spot=place(r,k,fixed);if(spot)notes.set(r,spot)});
    marks.forEach((r,k)=>{
      let spot=notes.get(r);
      if(!spot||!spot.points.every(p=>far(p,moving,14))){spot=place(r,k,[...fixed,...moving]);if(spot)notes.set(r,spot);else notes.delete(r)}
    });
    for(const r of marks){
      const spot=notes.get(r);
      if(spot)seats.set(r.n,spot.f);
      if(spot)r.text.attr('transform',`translate(${spot.c}) rotate(${spot.a*180/Math.PI})`).attr('y',4);else r.text.remove();
    }
    return marks.filter(r=>!notes.has(r)).sort((a,b)=>a.n-b.n); // those without room
  }

  function periodTable(el,{periods,monthly}){
    add(el,'h2','',yfT('期間別の内訳'));
    table(el,['期間','需要','供給','必要初期在庫','期末在庫','未充足'].map(v=>yfT(v)),periods.map(p=>{
      const end=monthly[p.end-1];
      return [p.name,...[p.use,p.supply,least(end.required),end.stock,p.loss].map(tons)];
    }));
    add(el,'p','yf-muted',yfT('必要初期在庫は切り上げ、ほかは四捨五入した整数のため、合計が合わないことがあります。在庫月数の基準は削減前の需要。毎月の供給・需要は年計の1/12とし、余剰を繰り越します。初期在庫は実測値ではなく仮定です。'));
  }
})();

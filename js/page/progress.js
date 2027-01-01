// ---- 開発案件の計画と実績: production start dates, and capacity against output (called from cases.js) ----
// This view does not change the supply forecast. The researched facts are in data/; a quarterly update edits those files, not this one.
// Their texts are Japanese; the translations are in i18n/work/data_progress.json.
//
// progress_sources.json  { key: URL }
//   A ref in the two files below is such a key, or a record that has the URL already: { event: project, date } in jp_events,
//   { lynas: id } in lynas_events, { capacity: key } in capacity, { project: id } in jp_projects.
// progress_starts.json   asOf; startedEarlier: projects shown with the capacities only; rows, one per project and step:
//   project, elements and/or stage (a product or step), state: done | plan | wait (nothing published)
//   plan, latest   the original plan, and the first output or latest plan: { from, to, about, label }, months as YYYY-MM.
//                  Without `to` it is one month. The label is made from the months unless `label` gives one;
//                  about: early (January–March) | end (December as a deadline) words it so.
//   compare        deadline: the gap is between the two deadlines; none: the two dates are of different things
//   fromEvent      elements, explanation and source come from the project's first jp_events record with this milestone
//   info, refs     explanation; sources, the original one first
// progress_output.json   asOf; quarters: the last five, oldest first; rows, in the table's order:
//   project, element (RE: rare earths combined), step (default: that of the project in yfMXSteps)
//   capacity, or capacityOf: keys of capacity.json to add up; expandedTo: key of the capacity after expansion; sub: words under it
//   the year's output (t), one of: output; byQuarter: five figures, as in quarters; oneQuarter: { quarter, output }, times 4 here
//   period, how    what the output covers and is; made here for byQuarter and oneQuarter unless given
//   ratio          what output / capacity is called; without it none is shown. reference: true when the two are not on the same basis
//   approx         which of capacity, output and ratio read ≈; moreThan: output is a lower limit
//   pilot          { month, kg, note, approx }: pilot output, shown as the period
//   info (parts, joined), basis: true adds the basis in capacity.json; refs
//   The row { otherProjects: true } stands for all projects of capacity.json without rows here; otherProjects adds
//   period, info and refs to theirs.
(() => {
  const {add,choose,num1:num}=window.yfUI;
  const FROM=2022,TO=2032; // years on the axis of the start dates
  const ELEMENTS=['NdPr','Dy','Tb','Sm','Y','Gd','Lu','Eu','Dy+Tb','RE'];
  const DATASETS=['jp_projects','jp_events','lynas_events','capacity','progress_sources','progress_starts','progress_output'];
  // The steps of yfMXSteps, which 元素ごとの案件 (工程別) uses too, so the two tabs agree. Mining and beneficiation are one here.
  const STEPS=[['採掘・選鉱',['採掘','選鉱']],...['分解・浸出','分離・精製','金属・磁石'].map(v=>[v,[v]])];
  const STATES={done:yfT('初生産実績'),plan:yfT('最新予定'),wait:yfT('時期・実績未確認')};
  const notKnown=yfT('未確認');
  // Filters by size: [value, label, does it hold?]. A delay is in months, the longest that the two dates allow.
  const DELAYS=[
    ['0',yfT('予定内（前倒し・幅ありを含む）'),m=>m<=0],
    ['12',yfT('+12か月以内'),m=>m>0&&m<=12],
    ['24',yfT('+13〜24か月'),m=>m>12&&m<=24],
    ['36',yfT('+25〜36か月'),m=>m>24&&m<=36],
    ['more',yfT('それ以上（+37か月〜）'),m=>m>36],
  ];
  const CAPACITIES=[
    ['10000',yfT('10,000 t以上'),v=>v>=1e4],
    ['1000',yfT('1,000〜10,000 t未満'),v=>v>=1e3&&v<1e4],
    ['100',yfT('100〜1,000 t未満'),v=>v>=100&&v<1e3],
    ['10',yfT('10〜100 t未満'),v=>v>=10&&v<100],
    ['1',yfT('10 t未満'),v=>v!=null&&v<10],
    ['none',yfT('数値なし（—）'),v=>v==null],
  ];
  const DEFAULT_ORDER='ratio';

  let page=0,nav,clearAll;
  // What the table headers filter by. An empty set shows everything.
  const project=new Set(),status=new Set(),delay=new Set(); // delay, capacity: values of DELAYS and CAPACITIES
  const element=new Set(),step=new Set(),capacity=new Set(),year=new Set(),output=new Set();
  const outputSets=[element,step,capacity,year,output],filterSets=[project,status,delay,...outputSets];
  const order=new Set([DEFAULT_ORDER]); // of the capacity table
  const redraw=()=>dash.draw('progress');
  const markClear=()=>{clearAll.disabled=!filterSets.some(s=>s.size)&&order.has(DEFAULT_ORDER)};

  window.yfProgressDash=()=>{
    const bar=document.getElementById('progress-controls');
    nav=choose(bar,yfT('表示','progress'),[[0,yfT('生産開始の遅れ')],[1,yfT('元素別の能力と実績')]],page,v=>{page=v;redraw()});
    // Clears the header filters of both tables and puts the first order back. Usable only when there is something to undo.
    clearAll=add(bar,'button','yf-reset',yfT('フィルタ全解除'));
    clearAll.type='button';
    clearAll.onclick=()=>{filterSets.forEach(s=>s.clear());order.clear();order.add(DEFAULT_ORDER);redraw()};
    markClear();
    dash.draw('progress',drawPage);
  };

  function drawPage(wrap){
    wrap.replaceChildren();
    const sets=DATASETS.map(k=>dash.data(k));
    if(sets.some(v=>v.status!=='ok')){add(wrap,'p','',notKnown);return}
    const db=Object.fromEntries(DATASETS.map((k,i)=>[k,sets[i].data]));
    const top=add(wrap,'div'),box=add(wrap,'div','yf-panel pr-box');
    // The table header sticks right below the app bar, whose height differs by language.
    box.style.setProperty('--bar',(document.querySelector('.yf-appbar')?.offsetHeight||113)-2+'px');
    (page?outputView:startView)(db,top,box);
  }

  // ---- shared by the two tables ----
  const note=(to,text)=>add(to,'p','yf-muted',text);
  const empty=to=>note(to,yfT('該当する公表値を確認できません。条件を変更してください。'));
  const plain=text=>()=>{const n=document.createElement('span');n.textContent=text;return n};
  const option=(value,text,cls)=>[value,plain(text),text,cls];
  const sizeFilter=(head,title,sizes,values,chosen,draw)=>yfHeadFilter(head,title,sizes.filter(([,,holds])=>values.some(holds)).map(([v,text])=>option(v,text)),chosen,draw);
  const inSize=(sizes,chosen,value)=>!chosen.size||sizes.some(([v,,holds])=>chosen.has(v)&&holds(value));
  const longDate=iso=>new Date(iso).toLocaleDateString({ja:'ja-JP',en:'en-US',zh:'zh-CN'}[yfLang],{dateStyle:'long',timeZone:'UTC'});
  function link(parent,text,url){
    if(!/^https?:/.test(url||''))return;
    const a=add(parent,'a','',text+' ↗');a.href=url;a.target='_blank';a.rel='noopener noreferrer';
  }
  function refUrl(db,ref){
    if(typeof ref==='string')return db.progress_sources[ref];
    if(ref.event)return db.jp_events.find(e=>e.project===ref.event&&e.date===ref.date)?.url;
    if(ref.lynas)return db.lynas_events.find(e=>e.id===ref.lynas)?.url;
    if(ref.capacity)return db.capacity.find(c=>c.key===ref.capacity)?.url;
    return db.jp_projects.find(p=>p.id===ref.project)?.url;
  }
  // Only the projects and elements of the table on screen are offered; a choice it does not hold is left alone.
  const projectFilter=(db,head,title,rows,draw)=>yfHeadFilter(head,title,db.jp_projects.filter(p=>rows.some(r=>r.project===p.id)).map(p=>[p.id,()=>yfSiteNode(p.id),yfSiteText(p.id)]),project,draw);
  const inProject=rows=>{const on=rows.some(r=>project.has(r.project));return rows.filter(r=>!on||project.has(r.project))};
  const tableElement=c=>c.element.replace('DyTb','Dy+Tb'); // the element of a capacity.json record, as named here

  // ---- production start dates ----
  // {from,to,…} of progress_starts.json -> [first possible month, last possible month, label], months counted from year 0
  function dateRange(d){
    if(!d)return null;
    const [y,m]=d.from.split('-').map(Number),[y2,m2]=(d.to||d.from).split('-').map(Number);
    return [y*12+m-1,y2*12+m2-1,d.label||(d.about?yfTf(d.about==='early'?'{y}年初め':'{y}年末',{y}):monthsLabel(y,m,y2,m2))];
  }
  function monthsLabel(y,m,y2,m2){
    const two=v=>String(v).padStart(2,'0'),start=y+'/'+two(m);
    if(y!==y2)return start+'–'+y2+'/'+two(m2);
    if(m===m2)return start;
    if(m===1&&m2===12)return String(y);
    if(m%6===1&&m2===m+5)return y+' H'+(m2/6);
    if(m%3===1&&m2===m+2)return y+' Q'+(m2/3);
    return start+'–'+two(m2);
  }
  function startRows(db){
    const {rows,startedEarlier}=db.progress_starts;
    const list=rows.map(r=>{
      const ev=r.fromEvent&&db.jp_events.find(e=>e.project===r.project&&e.milestone===r.fromEvent);
      const own=ev?{elements:ev.elements?ev.elements.split('|'):undefined,info:ev.title}:{};
      return {...own,...r,plan:dateRange(r.plan),latest:dateRange(r.latest),urls:ev?[ev.url]:r.refs.map(v=>refUrl(db,v))};
    });
    for(const p of db.jp_projects)if(!startedEarlier.includes(p.id)&&!list.some(r=>r.project===p.id))list.push({project:p.id,state:'wait',plan:null,latest:null,info:p.summary,urls:[p.url]});
    return list;
  }

  function startView(db,top,box){
    const rows=startRows(db);
    add(top,'h2','',yfT('生産開始時期の比較'));
    note(top,yfTf('{d}調査。公開資料で確認できた初期計画と初生産、未稼働分は直近の見通しを比較。行を開くと根拠を確認できます。',{d:longDate(db.progress_starts.asOf)}));
    const legend=add(box,'div','yf-legend');
    for(const [k,label] of [['orig',yfT('当初予定')],['done',STATES.done],['plan',STATES.plan],['delay',yfT('遅れ')],['ahead',yfT('前倒し')]])add(legend,'span','').append(Object.assign(document.createElement('i'),{className:'pr-key pr-'+k}),label);
    const head=add(box,'div','pr-row pr-head'),draw=()=>drawStartRows(db,body,rows);
    projectFilter(db,head,yfT('案件・工程'),rows,draw);
    const axis=add(head,'div','pr-axis');
    for(let i=FROM;i<TO;i++)add(axis,'span','',String(i).slice(2));
    yfHeadFilter(head,yfT('当初 → 実績 / 予定'),[...Object.entries(STATES).map(([k,v])=>option(k,v)),option('both',yfT('当初予定と比較できるものだけ'),'sep')],status,draw);
    yfHeadFilter(head,yfT('差（月）'),DELAYS.map(([v,text])=>option(v,text)),delay,draw);
    const body=add(box,'div');
    draw();
    note(box,yfT('横軸は西暦下2桁。帯は公表時期の幅。年初は1〜3月、年末期限は12月、年末〜年初は10〜3月で近似。差は暦月の範囲、Goschenは期限差。予定内は公表範囲内、幅ありは重なり、— は比較不能。設備完成・試験生産・全体稼働は別工程の参考値です。'));
    note(box,yfT('差（月）の絞り込みは、差に幅がある案件を最も長い月数で分けます（例：+7–19は「+13〜24か月」）。比較できない案件（—）はどの区分にも入りません。'));
  }
  function drawStartRows(db,body,rows){
    body.replaceChildren();markClear();
    const states=Object.keys(STATES).filter(k=>status.has(k));
    const chosen=inProject(rows).filter(r=>(!states.length||states.includes(r.state))&&(!status.has('both')||r.plan&&r.latest&&r.compare!=='none')&&(!delay.size||startGap(r).late!=null&&inSize(DELAYS,delay,startGap(r).late)));
    if(!chosen.length)empty(body);
    const dated=chosen.filter(r=>r.latest&&r.latest[0]>=FROM*12&&r.latest[0]<TO*12).sort((r,t)=>r.latest[0]-t.latest[0]),undated=chosen.filter(r=>!r.latest);
    for(const r of dated)startRow(db,body,r);
    if(undated.length)add(add(body,'div','pr-row pr-sub'),'b','',STATES.wait);
    for(const r of undated)startRow(db,body,r);
  }
  function startRow(db,body,r){
    const {plan,latest,state}=r,detail=add(body,'details','pr-detail'),line=add(detail,'summary','pr-row');
    const title=add(line,'div');
    title.append(yfSiteNode(r.project,r.elements,state==='done'&&!!r.elements));
    if(r.stage)title.lastChild.lastChild.append(add(title,'small','pr-stage',r.stage));
    const gap=startGap(r);
    startTrack(line,r,gap.tone);
    const dates=add(line,'div','pr-dates');
    add(dates,'small','pr-'+state,state==='done'?yfT('実績','progress'):STATES[state]);
    add(dates,'span','',(plan?.[2]||'—')+' → '+(latest?.[2]||'—'));
    add(line,'b','pr-diff pr-'+gap.tone,gap.text);
    if(r.info)add(detail,'p','yf-muted',r.info);
    startLinks(db,add(detail,'div','an-row'),r);
  }
  // Months between plan and first output, as a range since both can be. late: the longest delay, 0 without one, none if not comparable
  function startGap({plan,latest,compare}){
    if(!plan||!latest)return {text:'—',tone:''};
    if(compare==='none')return {text:'—',tone:'same'};
    const low=latest[0]-plan[1],high=compare==='deadline'?low:latest[1]-plan[0];
    if(low<=0&&high>=0)return {text:latest[0]>=plan[0]&&latest[1]<=plan[1]?yfT('予定内'):yfT('幅あり'),tone:'same',late:0};
    const [a,b]=[Math.abs(low),Math.abs(high)];
    return {text:(low>0?'+':'−')+(low===high?a:Math.min(a,b)+'–'+Math.max(a,b)),tone:low>0?'delay':'ahead',late:low>0?Math.max(a,b):0};
  }
  function startTrack(line,{plan,latest,state},tone){
    const track=add(line,'div','pr-track'),months=(TO-FROM)*12;
    if(!latest)track.style.background='none';
    track.style.setProperty('--years',latest?TO-FROM:1);
    const left=x=>((x+.5-FROM*12)/months*100)+'%',width=n=>(n/months*100)+'%';
    if(plan&&latest){
      const bar=add(track,'i','pr-bridge pr-'+tone);
      if(tone==='same')bar.hidden=true;
      bar.style.left=left(Math.min(plan[1],latest[1]));bar.style.width=width(Math.abs(plan[1]-latest[1]));
    }
    for(const [v,k] of [[plan,'orig'],[latest,state]]){
      if(!v)continue;
      const mark=add(track,'i','pr-mark pr-'+k);
      mark.style.left=left((v[0]+v[1])/2);mark.style.width=width(v[1]-v[0]);
      mark.title=v[2];
    }
  }
  function startLinks(db,links,{project:id,urls}){
    if(db.capacity.some(c=>c.project===id&&ELEMENTS.includes(tableElement(c)))){
      const open=add(links,'button','yf-linkbtn',yfT('この案件の能力と実績'));
      open.onclick=()=>{project.clear();project.add(id);outputSets.forEach(s=>s.clear());nav.lastElementChild.click();window.scrollTo(0,0)};
    }
    urls.forEach((url,i)=>link(links,urls.length===1?yfT('出典'):!i?yfT('初期資料'):i===urls.length-1?yfT('比較資料'):yfT('中間変更'),url));
  }

  // ---- capacity against output ----
  function outputRows(db){
    const {rows,quarters,otherProjects}=db.progress_output,record=key=>db.capacity.find(c=>c.key===key);
    const own=new Set(rows.map(r=>r.project));
    // Rows of the projects that have none in the file, from capacity.json
    const others=()=>db.capacity.filter(c=>!c.jp&&!own.has(c.project)&&ELEMENTS.includes(tableElement(c))).map(c=>{
      const more=otherProjects[c.project]||{};
      return {project:c.project,element:tableElement(c),value:c.capacity,period:more.period||yfT('計画値'),info:[c.basis,...(more.info||[])].join(' '),urls:[c.url,...(more.refs||[]).map(v=>refUrl(db,v))]};
    });
    const list=rows.flatMap(r=>r.otherProjects?others():[{
      ...r,...yearOutput(r,quarters),
      value:r.capacityOf?d3.sum(r.capacityOf,k=>record(k).capacity):r.capacity,
      sub:r.expandedTo?yfTf('拡張後 {t}',{t:num(record(r.expandedTo).capacity)}):r.sub,
      info:[...(r.info||[]),...(r.basis?[record(r.capacityOf[0]).basis]:[])].join(' '),
      urls:r.refs.map(v=>refUrl(db,v)),
    }]);
    list.forEach(r=>{r.step=stepName(r);r.years=yearsOf(r.period)});
    return list;
  }
  // A year's output in t (result), the period it covers and where the year comes from
  function yearOutput(r,quarters){
    if(r.byQuarter)return {result:d3.sum(r.byQuarter.slice(-4)),period:quarters.at(-4)+' – '+quarters.at(-1),how:r.how||yfT('4四半期の合計')};
    if(r.oneQuarter)return {result:r.oneQuarter.output*4,period:yfTf('{q}を年換算',{q:r.oneQuarter.quarter}),how:yfTf('約{t} t × 4',{t:r.oneQuarter.output})};
    const p=r.pilot;
    return {result:r.output,period:p?yfTf('試験 · {pilot}',{pilot:p.month+' '+(p.note||'')+' '+(p.approx?'≈':'')+p.kg+' kg'}):r.period||yfT('計画値')};
  }
  // The calendar years that a period touches, from its text: '2025 Q4 – 2026 Q3' -> 2025 and 2026
  function yearsOf(period){
    const found=(period.match(/20\d\d/g)||[]).map(Number);
    return found.length?d3.range(Math.min(...found),Math.max(...found)+1).map(String):['none'];
  }
  function stepName(r){
    const own=r.step?null:(window.yfMXSteps[r.project]||[]).find(v=>(!v.els||r.element.split('+').every(e=>v.els.includes(e)))&&(!v.cap||v.cap.includes(r.element)));
    const name=r.step||STEPS.find(([,procs])=>procs.includes(own?.proc))?.[0];
    return name?yfT(name):notKnown;
  }
  const compared=r=>r.result!=null&&r.value&&r.ratio; // output and capacity are on a basis that allows a ratio

  function outputView(db,top,box){
    const rows=outputRows(db);
    add(top,'h2','',yfT('元素別の計画能力と生産実績'));
    note(top,yfTf('{d}調査。実績は年間生産量で、年能力と比較。直近4四半期の合計か暦年の実績を使い、四半期の値しかない場合は同じペースが1年続くと仮定して年換算（×4）。生産量が非公表のMt WeldとTREIは、販売量・対日出荷量を示す。日本向けの配分前。行を開くと根拠と出典を表示します。',{d:longDate(db.progress_output.asOf)}));
    note(top,yfT('Dy・Tbの合計は内訳との重複に注意。参考比は将来設備や試運転期間との比較。「希土類合計」は採掘から分解・分離まで同じ原料を重ねて数えるため、工程をまたいで足せません。— は未確認または比較不能で、ゼロを意味しません。'));
    note(top,yfT('初めは達成比が高い順で、比率のない行は後ろに並びます。「期間・状況」の年は暦年で、2年にまたがる期間は両方の年に含みます。'));
    const heads=['案件','元素','工程','年能力・計画（t）','期間・状況','年間実績（t）','年能力との比率・差（t）'].map(v=>yfT(v));
    const header=add(box,'div','pr-cap pr-head'),draw=()=>drawOutputRows(db,body,rows,heads);
    outputFilters(db,header,rows,heads,draw);
    const body=add(box,'div');
    draw();
  }
  function outputFilters(db,header,rows,heads,draw){
    projectFilter(db,header,heads[0],rows,draw);
    yfHeadFilter(header,heads[1],ELEMENTS.filter(c=>rows.some(r=>r.element===c)).map(c=>[c,()=>yfElNode(c),c]),element,draw);
    yfHeadFilter(header,heads[2],STEPS.map(([v])=>yfT(v)).filter(v=>rows.some(r=>r.step===v)).map(v=>option(v,v)),step,draw);
    sizeFilter(header,heads[3],CAPACITIES,rows.map(r=>r.value),capacity,draw);
    const years=[...new Set(rows.flatMap(r=>r.years))].filter(v=>v!=='none').sort().reverse();
    yfHeadFilter(header,heads[4],[...years.map(y=>option(y,yfTf('{y}年',{y}))),option('none',yfT('年の記載なし（計画値・未確認など）'),'sep')],year,draw);
    yfHeadFilter(header,heads[5],[option('has',yfT('生産実績があるものだけ'))],output,draw);
    yfHeadFilter(header,heads[6],[option('capacity',yfT('年間計画能力が大きい順')),option('ratio',yfT('達成比が高い順'))],order,draw,DEFAULT_ORDER);
  }
  function drawOutputRows(db,body,rows,heads){
    body.replaceChildren();markClear();
    const ofElement=r=>!element.size||element.has(r.element)||r.element==='Dy+Tb'&&(element.has('Dy')||element.has('Tb'));
    const chosen=inProject(rows).filter(r=>ofElement(r)&&(!output.size||r.result!=null)&&(!step.size||step.has(r.step))&&inSize(CAPACITIES,capacity,r.value)&&(!year.size||r.years.some(y=>year.has(y))));
    // Largest first. Rows without the figure come last, in the table's own order.
    const [by]=order,rank=r=>(by==='ratio'?compared(r)?r.result/r.value:null:r.value)??-1;
    chosen.sort((r,t)=>rank(t)-rank(r));
    if(!chosen.length)empty(body);
    for(const r of chosen)outputRow(body,r,heads,db.progress_output.quarters);
  }
  function outputRow(body,r,heads,quarters){
    const detail=add(body,'details','pr-detail'),line=add(detail,'summary','pr-cap');
    const about=k=>r.approx?.includes(k)?'≈':'';
    const cells=heads.slice(0,6).map(t=>{const cell=add(line,'div');add(cell,'small','',t);return cell});
    cells[0].append(yfSiteNode(r.project,null));
    cells[1].append(yfSiteFlags(r.project,r.element.split('+'),r.element==='RE'));
    add(cells[2],'b','',r.step);
    add(cells[3],'b','',r.value==null?'—':about('capacity')+num(r.value));
    if(r.sub)add(cells[3],'span','',r.sub);
    add(cells[4],'b','',r.period);
    add(cells[5],'b','',r.result==null?'—':(r.moreThan?'>':about('output'))+num(r.result));
    if(r.how)add(cells[5],'span','',r.how);
    ratioCell(add(line,'div'),r,about('ratio'));
    add(detail,'p','yf-muted',r.info);
    if(r.byQuarter)history(detail,r.byQuarter,quarters);
    const links=add(detail,'div','an-row');
    r.urls.forEach((url,i)=>link(links,yfTf('出典 {n}',{n:i+1}),url));
  }
  function ratioCell(cell,r,about){
    if(!compared(r)){add(cell,'span','','—');return}
    const ratio=r.result/r.value;
    add(cell,'b','',about+num(ratio*100)+'% · '+r.ratio);
    add(add(cell,'div','hub-track'),'i',r.reference?'route-plan':'route-site').style.width=Math.min(100,ratio*100)+'%';
    add(cell,'span','',yfTf('差 {t} t',{t:num(r.result-r.value)}));
  }
  function history(detail,values,quarters){
    add(detail,'b','pr-history-label',yfT('直近5四半期の生産量（t）'));
    const box=add(detail,'div','pr-history');
    values.forEach((v,i)=>{
      const column=add(box,'div');
      add(column,'b','',num(v));
      add(column,'i').style.height=(v/Math.max(...values)*65)+'px';
      add(column,'span','',quarters[i].slice(2));
    });
  }
})();

// ---- 関連する計画変更・比較事例: the appendix of 開発案件の計画と実績 (progress; its main view is in progress.js) ----
// The cases are in data/cases.json. kind: 1 capacity against output, 2 a changed plan, 3 output not confirmed yet.
//   refs            the records of jp_events, lynas_events or capacity a case rests on; it is left out when one of them is missing.
//                   Reported values and date precision follow these records. Do not infer dates from plotting anchors.
//   quarterOutput   t in one quarter, compared with a quarter of the yearly capacity in the first of refs; the figures are worked out here
//   ratio           share of nameplate, drawn as a bar
(() => {
  if (document.documentElement.classList.contains('yf-embed')) return; // the report's figure windows show other tabs
  const { num1, tons, add, choose } = window.yfUI;
  const root=document.getElementById('progress');
  window.yfProgressDash(root);

  const panel=add(root,'details','perf-appendix');
  add(panel,'summary','',yfTf('関連する計画変更・比較事例（{n}件）',{n:dash.data('cases').data.length}));
  add(panel,'p','yf-muted',yfT('収録資料から比較できる事例を抽出。銘板能力は設備の設計上の目安で、期ごとの生産予算とは異なります。'));
  const controls=add(panel,'div','yf-bar');
  const area=add(panel,'div');area.dataset.draw='cases';
  const kinds=[yfT('すべて'),yfT('能力と実績'),yfT('計画変更'),yfT('実績の確認待ち')];
  let selected=0;
  choose(controls,yfT('分類'),kinds.map((name,i)=>[i,name]),0,i=>{selected=i;dash.draw('cases')});

  dash.draw('cases',el=>{
    el.replaceChildren();
    if(['cases','jp_events','lynas_events','capacity'].some(id=>dash.data(id).status!=='ok')){add(el,'p','',yfT('案件・能力資料を確認してください。'));return}
    const groups=dash.data('cases').data.map(v=>({...v,refs:v.refs.map(record)})).filter(v=>v.refs.every(Boolean)).map(compared);
    for(const kind of [1,2,3]){
      const subset=groups.filter(v=>v.kind===kind);
      if(selected&&selected!==kind||!subset.length)continue;
      add(el,'h2','',yfTf('{name}（{n}件）',{name:kinds[kind],n:subset.length}));
      const box=add(el,'div','yf-panel');
      const headings=[yfT('案件・指標'),yfT(kind===1?'能力基準':'当初計画'),yfT(kind===2?'変更後の見通し':'確認済みの実績・状況'),kind===1?yfT('銘板比','cases'):yfT('判定・変化')];
      const head=add(box,'div','perf-grid perf-head');
      headings.forEach(h=>add(head,'span','',h));
      for(const v of subset)caseItem(box,v,headings);
    }
  });

  // { dataset, …fields } -> the first record with these fields
  const record=({dataset,...fields})=>dash.data(dataset).data.find(r=>Object.entries(fields).every(([k,v])=>r[k]===v));
  function compared(v){
    if(!v.quarterOutput)return v;
    const quarter=v.refs[0].capacity/4,ratio=v.quarterOutput/quarter;
    return {...v,baseline:tons(quarter),outcome:tons(v.quarterOutput),delta:num1(v.quarterOutput/quarter*100)+'%',ratio,
      notes:v.notes.replace('{gap}',tons(quarter-v.quarterOutput))};
  }
  function caseItem(box,v,headings){
    const item=add(box,'div','perf-item');
    const line=add(item,'div','perf-grid');
    const title=add(line,'div');title.append(yfSiteNode(v.site,v.els));add(title,'small','',v.topic);
    for(const [idx,value] of [v.baseline,v.outcome,v.delta].entries()){
      const cell=add(line,'div');add(cell,'small','',headings[idx+1]);add(cell,'b','',value);
    }
    if(v.ratio){
      const track=add(item,'div','hub-track');
      add(track,'i','route-site').style.width=v.ratio*100+'%';
    }
    add(item,'p','yf-muted',v.notes);
    const details=add(item,'details');
    add(details,'summary','',yfT('根拠を確認'));
    for(const ref of v.refs){
      add(details,'p','',[ref.date_label,ref.title,ref.detail||ref.basis].filter(Boolean).join(' · '));
      if(/^https?:/.test(ref.url)){
        const link=add(details,'a','',ref.source);link.href=ref.url;link.target='_blank';link.rel='noopener noreferrer';
      }
    }
  }
})();

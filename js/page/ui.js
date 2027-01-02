// ---- small building blocks shared by the page scripts: elements, buttons, cards, tables and figures ----
// Loaded first; the scripts take what they need: const { add, choose, tons } = window.yfUI;
(() => {
  const num1 = v => v > 0 && v < .05 ? '<0.05' : v.toLocaleString('en-US',{maximumFractionDigits:1});
  // Stock and routes show whole numbers. A small amount reads '<1' so that it is not taken for zero.
  const num = v => v > 1e-6 && v < .5 ? '<1' : Math.round(v+1e-7).toLocaleString('en-US');
  const tons = v => num(v)+' t';
  // Demand that is not met never reads 100%.
  const pct = (v,d) => d ? (window.yfMet(v,d) ? Math.round(v/d*100) : Math.min(99,Math.round(v/d*100)))+'%' : '—';
  const add = (node,tag,cls='',text) => {
    const n = document.createElement(tag);
    if(cls)n.className=cls;
    if(text!=null)n.textContent=text;
    node.append(n);
    return n;
  };
  // the page's own controls: one of several (solid) and on/off (a ticked chip); see css/page.css .yf-seg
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
  // A tab about one element in one scenario (inventory.js, routes.js). The controls in #<id>-controls are made once, at the first
  // drawing, so a redraw keeps the keyboard focus. The tab gives:
  //   state    e, scenario, spec, cn (what is counted at first) and its own settings
  //   period(controls, state, refresh)       the control of the year or the start
  //   more(controls, state, refresh)         further controls, after the shared ones (optional); what it returns goes to sync and draw
  //   sync(state, more, cnShown)             before each drawing, also when there is no data (optional)
  //   picked(state)                          another element was chosen (optional)
  //   draw(el, { state, demand, rows, rowsOf, refresh, more })   rows: the forecast's rows of the element and scenario;
  //                                          rowsOf(scenario): those of another scenario
  function elementTab(id,{state,period,more,sync,picked,draw}){
    dash.draw(id,{mount(){
      const controls=document.getElementById(id+'-controls');
      const refresh=()=>dash.draw(id);
      choose(controls,yfT('元素'),yfShEls.map(([e])=>[e,e,e]),state.e,v=>{picked?.(state);state.e=v;refresh()});
      choose(controls,yfT('シナリオ'),['楽観','基本','悲観'].map(v=>[v,yfT(v)]),state.scenario,v=>{state.scenario=v;refresh()});
      period(controls,state,refresh);
      const include=group(controls,yfT('計算に含める'));
      const toggle=(key,text)=>{
        const b=button(include,'yf-chip',text);b.setAttribute('aria-pressed',String(state[key]));
        b.onclick=()=>{state[key]=!state[key];b.setAttribute('aria-pressed',String(state[key]));refresh()};
        return b;
      };
      toggle('spec',yfT('見通し未確定の案件'));
      const cn=toggle('cn',yfT('中国産迂回輸入分（Y）'));
      return {refresh,cn,more:more?.(controls,state,refresh)};
    },update(el,{refresh,cn,more:made}){
      cn.hidden=state.e!=='Y';
      sync?.(state,made,!cn.hidden);
      el.replaceChildren();
      const raw=dash.data('forecast_assumptions'),demand=yfShDemand(state.e);
      if(raw.status!=='ok'||!demand){add(el,'p','yf-muted',yfT('予測データと年間需要を確認してください。'));return}
      const rowsOf=scenario=>yfFCAssump(raw.data).filter(a=>a.element===state.e&&a.scenario===scenario);
      draw(el,{state,demand,rows:rowsOf(state.scenario),rowsOf,refresh,more:made});
    }});
  }
  window.yfUI = { num1, num, tons, pct, add, group, button, choose, metrics, table, elementTab };
})();

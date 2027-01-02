// ---- the calculation of 必要在庫分析 (drawn by inventory.js) ----
// Figures only: no page, no translation, no `dash`, so that tests/stock-model.test.mjs can run it in Node.
(() => {
  const sum=(list,value)=>{let t=0;for(const v of list){const n=+value(v);if(n)t+=n}return t}; // leaves out what is not a number, as d3.sum does
  const mm=m=>String(m).padStart(2,'0');

  // Months from the start to the end of the last year, and the calendar month of the i-th one
  function calendar(s,years){
    const offset=s.month-1;
    const at=i=>({year:s.year+Math.floor((offset+i)/12),m:(offset+i)%12+1});
    return {offset,count:(years.at(-1)-s.year+1)*12-offset,at,date:i=>at(i).year+'/'+mm(at(i).m)};
  }

  // What keeps stock from running out from the start month to the end of the last year, changing one setting and leaving the others:
  // cut, the smallest cut in demand, and rate, the smallest level of re-routed imports (null when the element has none or they are left out).
  // Supply is even within a year, so stock is tightest at a year-end and only those are checked. Both are rounded up to a whole %
  // so that they are enough. The third, the starting stock, is worked out month by month in simulate().
  function needed({demand:d,rows,state:s,years,volume,isCN},imports){
    let time=0,other=d*s.months/12,cn=0,cut=0,rate=0;
    for(const y of years.filter(y=>y>=s.year)){
      const part=y===s.year?(13-s.month)/12:1; // the first year counts from the start month
      time+=part;
      if(s.cn)cn+=part*imports(y);
      other+=part*sum(rows.filter(a=>!isCN(a.source)&&(s.spec||!a.spec)),a=>volume(a,y));
      cut=Math.max(cut,1-(other+cn*s.rate/100)/(d*time));
      const short=d*(1-s.cut/100)*time-other;
      if(short>1e-8)rate=Math.max(rate,cn?short/cn:Infinity);
    }
    const up=v=>Math.ceil(v*100-1e-9)+0; // + 0: nothing needed is 0, not -0
    return {cut:Math.min(100,up(cut)),rate:cn?up(rate):null};
  }

  // Month by month. Supply and demand are even within a year. Surplus is carried forward; unmet demand is recorded once and is not back-ordered.
  function simulate({rows,state:s,years,volume,isCN},{count,at},use,initial){
    const supplyOf=new Map(years.map(y=>[y,rows.reduce((v,a)=>v+(!s.spec&&a.spec?0:volume(a,y)*(isCN(a.source)?(s.cn?s.rate/100:0):1)),0)]));
    let net=0,required=0,stock=initial,unmet=0,first=null,peak=null;
    const monthly=Array.from({length:count},(_,i)=>{
      const {year}=at(i),supply=supplyOf.get(year)/12;
      net+=use-supply;
      if(net>required+1e-8){required=net;peak=year}
      stock+=supply-use;
      const loss=stock< -1e-8?-stock:0;
      if(loss&&first===null)first=i;
      unmet+=loss;stock=Math.max(0,stock);
      return {supply,required,stock,loss,balance:initial-net}; // balance: stock that may go below zero, by the shortfall so far
    });
    return {monthly,required,peak,unmet,first};
  }

  // Periods follow the calendar, so the first one is shorter when the start is not the beginning of a year or quarter;
  // it is then named by its months (2027/07–12).
  function periodsOf(monthly,step,use,{offset,count,at}){
    const periods=[];
    for(let i=0;i<count;){
      const end=Math.min(count,(Math.floor((offset+i)/step)+1)*step-offset),{year,m}=at(i),m2=at(end-1).m;
      const span=mm(m)+(m2>m?'–'+mm(m2):''),whole=end-i===step;
      const part=step===1||!whole?span:step===3?'Q'+(m2/3):'';
      const months=monthly.slice(i,end);
      periods.push({i,end,year,m,part,name:year+(part?(part[0]==='Q'?' ':'/')+part:''),
        supply:sum(months,v=>v.supply),use:use*(end-i),loss:sum(months,v=>v.loss)});
      i=end;
    }
    return periods;
  }

  // An amount as it is written, with so many decimals, halves rounded up. The last digits of a product depend on the order it was worked out in
  // (283×10%×245/100 is 69.335 or 69.33499999999999), so they are dropped first: the same amount is then always written the same.
  const exactly=v=>Number(v.toPrecision(12));
  const written=(v,digits)=>Math.round(exactly(v*10**digits))/10**digits;

  // The least cut in demand (%) for a starting stock (t) and re-routed imports (t a year), and the least imports for a stock and a cut,
  // that avoid a shortage to the end of the last year, whatever is set now. The imports are one amount every year, so leaving today's out
  // and setting them to 0 year by year give the same answer. As in needed(), only year-ends are checked: stock + supply so far >= demand
  // so far. The month may have a fraction. cutNow is the least cut with the imports as set, year by year, times a factor.
  // course is those imports from the start year on, level the most of them, flat whether they are the same every year.
  function tradeoff({demand:d,rows,state:s,years,volume,isCN}){
    const course=years.filter(y=>y>=s.year).map(y=>({y,v:sum(rows.filter(a=>isCN(a.source)),a=>volume(a,y))})),level=Math.max(0,...course.map(c=>c.v));
    let time=0,other=0,now=0;
    const ends=course.map(({y,v})=>{
      const part=y===s.year?(13-s.month)/12:1;
      time+=part;now+=part*v;
      other+=part*sum(rows.filter(a=>!isCN(a.source)&&(s.spec||!a.spec)),a=>volume(a,y));
      return {time,other,now};
    });
    const worst=f=>Math.max(0,...ends.map(f));
    const cutFor=(stock,cn)=>worst(e=>(1-(stock+e.other+cn*e.time)/(d*e.time))*100);
    const cutNow=(stock,factor)=>worst(e=>(1-(stock+e.other+factor*e.now)/(d*e.time))*100);
    // the cut needed when each year's imports are taken as written with so many decimals
    const cutWritten=(stock,factor,digits)=>{
      let now=0;
      const sums=course.map(({y,v})=>now+=(y===s.year?(13-s.month)/12:1)*written(v*factor,digits));
      return Math.max(0,...ends.map((e,i)=>(1-(stock+e.other+sums[i])/(d*e.time))*100));
    };
    const importsFor=(stock,cut)=>worst(e=>{const v=d*(1-cut/100)*e.time-e.other-stock;return v<=1e-9?0:v/e.time});
    return {level,course,flat:course.every(c=>Math.abs(c.v-level)<1e-6),cutFor,cutNow,cutWritten,importsFor,alone:{cut:cutFor(0,0),imports:importsFor(0,0)}}; // alone: without stock and the other one
  }

  // demand: t a year before the reduction. rows: the forecast's rows of one element and scenario. years: the forecast period.
  // volume(row, year) and isCN(source) are the forecast's own (yfFCVolume, yfFCIsCN).
  // state: year and month of the start, spec and cn (what is counted), step (months in a period), months (starting stock), cut and rate (%).
  // Returned amounts are in t. level is the re-routed imports of a year at 100%, the most of any year from the start on; first is the first month short (null: none).
  function run(input){
    const {demand,rows,state:s,years,volume,isCN}=input;
    const imports=y=>sum(rows.filter(a=>isCN(a.source)),a=>volume(a,y));
    const cal=calendar(s,years),reduced=demand*(1-s.cut/100),initial=demand*s.months/12,use=reduced/12;
    const result=simulate(input,cal,use,initial);
    const short=sum(result.monthly,v=>Math.max(0,use-v.supply));
    return {...result,...cal,demand:reduced,initial,use,
      level:Math.max(0,...years.filter(y=>y>=s.year).map(imports)),
      needed:needed(input,imports),
      periods:periodsOf(result.monthly,s.step,use,cal),
      short,drawn:Math.max(0,short-result.unmet)};
  }
  window.yfStock = { run, tradeoff, written };
})();

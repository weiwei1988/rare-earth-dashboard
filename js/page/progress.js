// ---- 開発案件の計画と実績: production start dates, and capacity against output (called from analysis.js) ----
// Sources as of 2026-12-28. This view does not change the supply forecast.
window.yfProgressDash=(panel,{T,add,choose,num})=>{
  const urls={
  "planDy": "https://company-announcements.afr.com/asx/lyc/0ce294b2-340f-11ef-afad-66b55901ef40.pdf#page=1",
  "planSm": "https://announcements.asx.com.au/asxpdf/20251029/pdf/06r5yjts631s6j.pdf#page=1",
  "planGd": "https://announcements.asx.com.au/asxpdf/20261125/pdf/07713lb1zwdchn.pdf#page=18",
  "report": "https://announcements.asx.com.au/asxpdf/20261029/pdf/075xzndxqk7000.pdf",
  "smCap": "https://announcements.asx.com.au/asxpdf/20260421/pdf/06ypfwgh3p6xmg.pdf",
  "smCall": "https://stockanalysis.com/quote/asx/LYC/transcripts/739454-q1-2027/",
  "kal": "https://announcements.asx.com.au/asxpdf/20230619/pdf/05qrz7tz6qg31d.pdf#page=1",
  "kalAct": "https://company-announcements.afr.com/asx/lyc/b0439a1f-64c1-11ef-bf14-325c6fa716da.pdf#page=10",
  "go": "https://announcements.asx.com.au/asxpdf/20230517/pdf/05ps6czg7741d8.pdf#page=14",
  "goRev": "https://announcements.asx.com.au/asxpdf/20250122/pdf/06dqryfl42qbqj.pdf#page=1",
  "goNew": "https://www.vhmltd.com.au/in-the-media/vhm-strengthens-offtake-strategy-to-align-with-australia-us-critical-minerals-strategy/",
  "long": "https://pensana.co.uk/wp-content/uploads/2023/07/Pensana-LSE-Announcement-_Funding-Update-27-June-2023.pdf#page=2",
  "longNew": "https://pensana.co.uk/wp-content/uploads/2026/11/Pensana-Corporate-Presentation_November-2026.pdf#page=2",
  "mpPlan": "https://s25.q4cdn.com/570172628/files/doc_downloads/2026/11/MP-Materials-Overview-Fall-2026.pdf#page=4",
  "mpActual": "https://investors.mpmaterials.com/investor-news/news-details/2026/MP-Materials-Reports-Third-Quarter-2026-Results/default.aspx",
  "mpQ4": "https://investors.mpmaterials.com/investor-news/news-details/2026/MP-Materials-Reports-Fourth-Quarter-and-Full-Year-2025-Results/default.aspx",
  "mpQ1": "https://investors.mpmaterials.com/investor-news/news-details/2026/MP-Materials-Reports-First-Quarter-2026-Results/default.aspx",
  "mpQ2": "https://investors.mpmaterials.com/investor-news/news-details/2026/MP-Materials-Reports-Second-Quarter-2026-Results/default.aspx",
  "mpHeavy": "https://s25.q4cdn.com/570172628/files/doc_downloads/2026/11/MP-Materials-Overview-Fall-2026.pdf#page=13",
  "white": "https://investors.energyfuels.com/2023-05-05-Energy-Fuels-Announces-Q1-2023-Results%2C-Including-Net-Income-of-114-26-million%2C-143-61-million-of-Working-Capital%2C-19-34-million-of-Uranium-and-Vanadium-sales-and-Commencement-of-Development-of-Rare-Earth-Separation-Capabilities-in-Utah",
  "whiteAct": "https://investors.energyfuels.com/2024-10-31-Energy-Fuels-Announces-Q3-2024-Results%2C-Including-Active-Uranium-Mining-and-Processing%2C-Successful-Rare-Earth-Production%2C-and-Continuing-to-Build-a-World-Scale-Rare-Earth-Supply-Chain-Centered-in-the-U-S",
  "whiteFY": "https://investors.energyfuels.com/2025-02-27-Energy-Fuels-Announces-2024-Results%2C-Including-Active-U-S-Uranium-Mining%2C-Uranium-and-Mineral-Sand-Sales%2C-Commercial-U-S-Rare-Earth-Production%2C-and-Strong-Balance-Sheet",
  "whiteH": "https://investors.energyfuels.com/2026-10-26-Donald-Rare-Earth-and-Mineral-Sands-Project-Achieves-Major-Government-Financing-Milestone",
  "whiteA": "https://investors.energyfuels.com/2024-06-10-Energy-Fuels-Achieves-Commercial-Production-of-On-Spec-Separated-Rare-Earths-at-its-White-Mesa-Mill-in-Utah%2C-While-Simultaneously-Advancing-Uranium-Production",
  "pilot": "https://investors.energyfuels.com/2026-12-01-Energy-Fuels-Achieves-Two-Key-Heavy-Rare-Earth-Milestones",
  "mpOld": "https://downloads.regulations.gov/FAR-2021-0008-0068/attachment_1.pdf#page=1",
  "srcOld": "https://www.src.sk.ca/news/src-rare-earth-processing-facility-statement",
  "srcNew": "https://www.src.sk.ca/blog/safety-sorting-and-strengthening-meaningful-collaboration-year-success-src",
  "srcMetal": "https://www.src.sk.ca/news/src-rare-earth-processing-facility-first-produce-rare-earth-metals-north-america",
  "ucore0": "https://ucore.com/ucore-rare-metals-and-meteoric-resources-sign-mou-for-offtake-of-caldeira-project-mrec-in-brazil-to-usa-oxide-production-project/",
  "ucore1": "https://ucore.com/ucore-provides-louisiana-smc-organizational-and-project-team-updates/",
  "cal0": "https://cdn-api.markitdigital.com/apiman-gateway/ASX/asx-research/1.0/file/2924-03049563-6A1308721#page=1",
  "cal1": "https://announcements.asx.com.au/asxpdf/20260731/pdf/0727x27kg8sksr.pdf#page=94",
  "mpQ3": "https://www.sec.gov/Archives/edgar/data/1801368/000180136826000057/mp-20260930.htm",
  "mpQ2er": "https://www.sec.gov/Archives/edgar/data/1801368/000180136826000047/mpmcq22026er.htm",
  "mpQ1er": "https://www.sec.gov/Archives/edgar/data/1801368/000180136826000027/mpmcq12026er.htm",
  "mpQ4er": "https://www.sec.gov/Archives/edgar/data/1801368/000180136826000007/mpmcq42025er.htm",
  "mpTrs": "https://www.sec.gov/Archives/edgar/data/1801368/000180136826000008/mpmcexhibit961123125.htm",
  "mwPlan": "https://announcements.asx.com.au/asxpdf/20220803/pdf/45chmjlbxpfq8y.pdf#page=1",
  "mwOre": "https://wcsecure.weblink.com.au/pdf/LYC/02835257.pdf#page=23",
  "waData": "https://www.wa.gov.au/system/files/2026-11/2025-26_major-commodities-resource-data-file.xlsx",
  "waText": "https://www.wa.gov.au/organisation/department-of-mines-petroleum-and-exploration/major-commodities",
  "kalAr": "https://announcements.asx.com.au/asxpdf/20250828/pdf/06ngtkbmf2fb5g.pdf#page=8",
  "kal25": "https://lynasrareearths.com/wp-content/uploads/2026/04/2025-Lynas-Kalgoorlie-CAR-FINAL.pdf#page=5",
  "kal24": "https://lynasrareearths.com/wp-content/uploads/2025/04/AC24-LRE-1001-CAR-Kalgoorlie-REPF-_31-March-2025.pdf#page=6",
  "waCap": "https://www.wa.gov.au/system/files/2026-08/wabatteryandcriticalmineralsprofile2026.docx",
  "treiPlan": "https://motorcars.jp/toyota-tsusho-india-state-owned-enterprises-and-rare-earth-raw-material-purchase-and-sale-agreement20151210",
  "treiShip": "https://sg.finance.yahoo.com/news/exclusive-india-moves-conserve-rare-104111017.html",
  "irel": "https://cdnbbsr.s3waas.gov.in/s35b8e4fd39d9786228649a8a8bec4e008/uploads/2023/04/2023041290-1.pdf",
  "srcoUsgs": "https://d9-wret.s3.us-west-2.amazonaws.com/assets/palladium/production/s3fs-public/atoms/files/myb3-2015-kz.pdf",
  "srcoPlan": "https://www.sumitomocorp.com/en/jp/news/release/2012/group/20121105_2",
  "calPilot": "https://wcsecure.weblink.com.au/pdf/MEI/03116166.pdf#page=8",
  "carPilot": "https://www.aclara-re.com/carina-project",
  "lofPilot": "https://www.namibiacriticalmetals.com/wp-content/uploads/2025/01/250122-NMI-Press-Release-update-hydromet-SEDAR.pdf#page=1",
  "lonPre": "https://pensana.co.uk/wp-content/uploads/2026/03/Pensana-Interim-results-for-the-six-months-ended-31-December-2025.pdf#page=9",
  "nsPilot": "https://investors.victorymetalsaustralia.com/announcements/w5EO5G-victory-scales-heavy-rare-earth-pilot-plant?fromLink=true",
  "gosAr": "https://announcements.asx.com.au/asxpdf/20260909/pdf/073x504zmc19t4.pdf#page=46",
  "rockJx": "https://s1.q4cdn.com/960380961/files/doc_news/Tronox-Announces-Signing-of-a-Cooperation-and-Investment-Agreement-with-JX-Advanced-Metals-to-Advance-Rare-Earth-Strategy-2026.pdf#page=1",
  "ucore2": "https://ucore.com/Ucore_InvestorPresentation_Aug25_2025.pdf#page=14"
};
  let page=0;
  // What the table headers filter by. An empty set shows everything.
  const project=new Set(),element=new Set(),status=new Set(),output=new Set(),order=new Set(),step=new Set();
  const redraw=()=>dash.draw('progress');
  const nav=choose(document.getElementById('progress-controls'),T('表示','View','显示'),[
    [0,T('生産開始の遅れ','Production start delays','投产延迟')],
    [1,T('元素別の能力と実績','Capacity and output by element','各元素产能与实际产量')],
  ],page,v=>{page=v;redraw()});
  // Clears every header filter and the order of both tables. Usable only while something is chosen.
  const chosenSets=[project,element,status,output,order,step];
  const clearAll=add(document.getElementById('progress-controls'),'button','yf-reset',T('フィルタ全解除','Clear all filters','清除全部筛选'));
  clearAll.type='button';
  const markClear=()=>{clearAll.disabled=!chosenSets.some(s=>s.size)};
  clearAll.onclick=()=>{chosenSets.forEach(s=>s.clear());redraw()};
  markClear();
  const plain=text=>()=>{const n=document.createElement('span');n.textContent=text;return n};
  // Row topics such as 'Dy · Tb / Plant completion' split into element flags and a stage name.
  const symbols=['NdPr','LaCe','Dy','Tb','Sm','Gd','Eu','Y','Lu','HRE','NdFeB'];
  const splitTopic=topic=>{
    const [head,...rest]=topic.split(' / '),els=head.split(/ [·+] /);
    return els.every(e=>symbols.includes(e))?[els,rest.join(' / ')]:[undefined,topic];
  };
  const labels={done:T('初生産実績','First output (actual)','首次产出（实绩）'),plan:T('最新予定','Latest plan','最新计划'),wait:T('時期・実績未確認','Date or output unconfirmed','时间或实绩待确认')};
  const notKnown=T('未確認','Unconfirmed','待确认');
  function link(parent,text,url){
    if(!/^https?:/.test(url||''))return;
    const a=add(parent,'a','',text+' ↗');a.href=url;a.target='_blank';a.rel='noopener noreferrer';
  }
  dash.draw('progress',wrap=>{
    wrap.replaceChildren();
    const ds=['jp_projects','jp_events','lynas_events','capacity'].map(k=>dash.data(k));
    if(ds.some(v=>v.status!=='ok')){add(wrap,'p','',notKnown);return}
    const [ps,events,ly,caps]=ds.map(v=>v.data);
    const jp=(id,date)=>events.find(e=>e.project===id&&e.date===date)?.url;
    const lyn=id=>ly.find(e=>e.id===id)?.url;
    const columns=['NdPr','Dy','Tb','Sm','Y','Gd','Lu','Eu','Dy+Tb','RE'];
    const top=add(wrap,'div'),box=add(wrap,'div','yf-panel pr-box');
    // The table header sticks right below the app bar, whose height differs by language.
    box.style.setProperty('--bar',(document.querySelector('.yf-appbar')?.offsetHeight||113)-2+'px');
    const note=(t,to=box)=>add(to,'p','yf-muted',t);
    const empty=to=>add(to,'p','yf-muted',T('該当する公表値を確認できません。条件を変更してください。','No matching published figures were found. Change the filters.','未找到符合条件的公开数据，请更改筛选条件。'));
    // Only the projects and elements of the table on screen are offered; a choice it does not hold is left alone.
    const projectFilter=(head,title,list,draw)=>yfHeadFilter(head,title,ps.filter(p=>list.some(r=>r.id===p.id)).map(p=>[p.id,()=>yfSiteNode(p.id),yfSiteText(p.id)]),project,draw);
    const inProject=list=>{const on=list.some(r=>project.has(r.id));return list.filter(r=>!on||project.has(r.id))};
    if(page){capacity();return}
    const rows=[];
    // [first possible month, last possible month, original precision label]
    const month=(y,m)=>y*12+m-1;
    const date=(y,m,end=m,title)=>[month(y,m),month(y,end),title||y+'/'+String(m).padStart(2,'0')];
    const year=y=>date(y,1,12,String(y));
    const q=(y,i)=>date(y,3*i-2,3*i,y+' Q'+i);
    const early=y=>date(y,1,3,T(y+'年初め','Early '+y,y+'年初'));
    const late=y=>date(y,12,12,T(y+'年末','End '+y,y+'年底'));
    const addRow=(id,topic,a,b,state,refs,info='',els)=>rows.push({id,topic,a,b,state,refs,info,els});
    const u=urls;
    addRow('mountainpass','NdPr',year(2022),date(2023,7,8,'2023/07–08'),'done',[u.mpOld,jp('mountainpass','2023-07')],T('当初は分離製品全体の目標。','The original target was for separated products as a whole.','原目标针对全部分离产品。'));
    addRow('kalgoorlie','MREC',date(2023,8),q(2024,2),'done',[u.kal,u.kalAct],T('2023年12月は初投入。混合炭酸希土の初生産と区別。','The first feed was introduced in December 2023. This is separate from the first output of mixed rare earth carbonate (MREC).','2023年12月为首次投料，与混合碳酸稀土（MREC）的首次产出不同。'));
    addRow('whitemesa','NdPr',[month(2023,10),month(2024,3),T('23年末〜24年初','Late 2023 – early 2024','2023年底至2024年初')],date(2024,6),'done',[u.white,u.whiteA]);
    for(const [key,m,l] of [['Dy',5,'L10'],['Tb',6,'L11']])addRow('kuantan',key,year(2025),date(2025,m),'done',[u.planDy,lyn(l)]);
    addRow('kuantan','Sm',date(2026,4),date(2026,3),'done',[u.planSm,lyn('L22')]);
    addRow('kuantan','Gd',null,date(2027,7,9,T('2027年後半初め','Early H2 2027','2027年下半年初')),'plan',[u.planGd],T('豪州の2028年度初め。','Start of Australia\'s 2028 fiscal year.','澳大利亚2028财年年初。'));
    addRow('kuantan','Y',null,early(2028),'plan',[u.planGd]);
    addRow('kuantan','Lu',null,null,'wait',[u.planGd],T('Yの後。','After Y.','在Y之后。'));
    addRow('caremag','Dy · Tb',late(2026),early(2027),'plan',[jp('caremag','2027-01')]);
    addRow('goschen',T('精鉱','Concentrate','精矿'),date(2025,1,6,'2025 H1'),late(2027),'plan',[u.go,u.goRev,u.goNew],T('2026年後半への変更を経て、2027年末までを目標。期限同士を比較。','The target moved to H2 2026 and then to the end of 2027. The gap compares the two deadlines.','目标先改为2026年下半年，后改为2027年底前。差值按两个截止期限计算。'));
    addRow('longonjo','MREC',year(2025),year(2028),'plan',[u.long,u.longNew],T('初生産の計画年を比較。本格生産とは区別。','Compares the planned years of first production, which is separate from full production.','比较计划首次投产的年份，与全面生产不同。'));
    addRow('mountainpass','Dy + Tb',date(2026,7,12,'2026 H2'),q(2026,4),'plan',[jp('mountainpass','2026-10'),u.mpHeavy],T('初生産の公表は未確認。','No announcement of first production has been confirmed.','尚未查到首次产出的公告。'));
    addRow('mountainpass','Sm · Gd',null,year(2028),'plan',[u.mpHeavy]);
    const equipment=T('設備完成','Plant completion','设备完工');
    addRow('whitemesa','Dy · Tb / '+equipment,late(2027),early(2028),'plan',[jp('whitemesa','2026-07-29'),u.pilot]);
    addRow('whitemesa','Sm · Gd · Eu / '+equipment,late(2028),[month(2028,10),month(2029,3),T('28年末〜29年初','Late 2028 – early 2029','2028年底至2029年初')],'plan',[jp('whitemesa','2026-07-29'),u.pilot]);
    addRow('src',T('全体稼働','Full operation','全面运行'),late(2024),year(2027),'plan',[u.srcOld,jp('src','2025-12-08'),u.srcNew],T('施設全体の稼働。金属工程は先行して開始。','Operation of the whole facility. The metal-making step started earlier.','指整个设施的运行。金属工序已先行启动。'));
    addRow('src',T('金属の商業生産','Commercial metal production','金属商业生产'),null,date(2024,6,8,T('2024年夏','Summer 2024','2024年夏')),'done',[u.srcMetal],'',['NdPr']);
    addRow('ucore',T('試運転','Commissioning','调试'),q(2025,4),date(2027,1,6,'2027 H1'),'plan',[u.ucore0,u.ucore2,u.ucore1],T('当初は施設の試運転、直近は最初の設備の試運転。商業生産開始は未確認。','The original target was commissioning of the plant; the latest is commissioning of the first machine. The start of commercial production is unconfirmed.','原计划为整个设施的调试，最新计划为首台设备的调试。商业投产时间待确认。'));
    addRow('caldeira','MREC',date(2027,7,12,'2027 H2'),year(2028),'plan',[u.ucore0,u.cal0,u.cal1],T('買収合意前の目標。DFSは工期約26か月とし、買収後の日程は未確認。','Target set before the acquisition agreement. The DFS puts construction at about 26 months. The schedule after the acquisition is unconfirmed.','为收购协议达成前的目标。DFS估计工期约26个月。收购后的日程待确认。'));
    addRow('copi',T('鉱物の初生産','First mineral production','矿物首次产出'),null,early(2029),'plan',[ps.find(p=>p.id==='copi')?.url],T('鉱物全体の目標。レアアースの生産開始日は未確認。','Target for minerals as a whole. The start date for rare earths is unconfirmed.','为全部矿物的目标。稀土的投产日期待确认。'));
    for(const [id,b] of Object.entries({reelement:early(2027),aclara:year(2029),lofdal:year(2029),northstanmore:q(2028,3),minamitorishima:year(2031),phoenix:year(2027),rockingham:date(2030,12,12,T('2030年末以降','End of 2030 or later','2030年底以后'))})){
      const ev=events.find(e=>e.project===id&&e.milestone==='production');
      addRow(id,id==='reelement'?'NdPr · Dy · Tb':ev?.elements?.replaceAll('|',' · '),null,b,'plan',[ev?.url],ev?.title);
    }
    // Started before 2022: listed with the capacities only.
    const before=['mtweld','trei','sareco'];
    for(const p of ps)if(!before.includes(p.id)&&!rows.some(v=>v.id===p.id))addRow(p.id,'',null,null,'wait',[p.url],p.summary);
    add(top,'h2','',T('生産開始時期の比較','Comparison of production start dates','投产时间对比'));
    note(T('2026年12月28日調査。公開資料で確認できた初期計画と初生産、未稼働分は直近の見通しを比較。行を開くと根拠を確認できます。','As of December 28, 2026. Compares the earliest plan found in public sources with first output or, for projects not yet operating, the latest outlook. Open a row to see the basis.','2026年12月28日调查。将公开资料中可查到的最早计划与首次产出进行对比，尚未投产的项目则与最新预期对比。展开各行可查看依据。'),top);
    const legend=add(box,'div','yf-legend');
    for(const [k,label] of [['orig',T('当初予定','Original plan','原计划')],['done',labels.done],['plan',labels.plan],['delay',T('遅れ','Delay','延迟')],['ahead',T('前倒し','Ahead of plan','提前')]])add(legend,'span','').append(Object.assign(document.createElement('i'),{className:'pr-key pr-'+k}),label);
    const head=add(box,'div','pr-row pr-head');
    projectFilter(head,T('案件・工程','Project / process step','项目与工序'),rows,()=>draw());
    const axis=add(head,'div','pr-axis');
    for(let i=2022;i<2032;i++)add(axis,'span','',String(i).slice(2));
    yfHeadFilter(head,T('当初 → 実績 / 予定','Original → actual / plan','原计划 → 实绩 / 计划'),[
      ...Object.entries(labels).map(([k,v])=>[k,plain(v),v]),
      ...[T('当初予定と比較できるものだけ','Only those comparable with the original plan','仅显示可与原计划比较的项目')].map(v=>['both',plain(v),v,'sep']),
    ],status,()=>draw());
    add(head,'b','',T('差（月）','Gap (months)','差（月）'));
    const body=add(box,'div');
    const draw=()=>{
    body.replaceChildren();markClear();
    const states=Object.keys(labels).filter(k=>status.has(k));
    const chosen=inProject(rows).filter(r=>(!states.length||states.includes(r.state))&&(!status.has('both')||r.a&&r.b&&r.id!=='ucore'));
    if(!chosen.length)empty(body);
    for(const [start,end] of [[2022,2032],[0,0]]){
      const list=chosen.filter(r=>r.b?r.b[0]>=start*12&&r.b[0]<end*12:!end).sort((r,t)=>r.b?.[0]-t.b?.[0]);
      if(!list.length)continue;
      const xx=x=>((x+.5-start*12)/((end-start)*12)*100)+'%';
      if(!end)add(add(body,'div','pr-row pr-sub'),'b','',labels.wait);
      for(const r of list){
        const {id,topic,a,b,state,info,refs}=r;
        const [els,stage]=splitTopic(topic);
        const detail=add(body,'details','pr-detail');
        const line=add(detail,'summary','pr-row');
        const title=add(line,'div');
        title.append(yfSiteNode(id,r.els||els,state==='done'&&!!(r.els||els)));
        if(stage)title.lastChild.lastChild.append(add(title,'small','pr-stage',stage));
        const track=add(line,'div','pr-track');if(!b)track.style.background='none';
        track.style.setProperty('--years',end-start||1);
        let diff='—',tone='';
        if(a&&b){
          const low=b[0]-a[1],high=id==='goschen'?low:b[1]-a[0];
          tone=low>0?'delay':high<0?'ahead':'same';
          diff=tone==='same'?(b[0]>=a[0]&&b[1]<=a[1]?T('予定内','Within plan','计划内'):T('幅あり','Overlapping','范围重叠')):(low>0?'+':'−')+(low===high?Math.abs(low):Math.min(Math.abs(low),Math.abs(high))+'–'+Math.max(Math.abs(low),Math.abs(high)));
          if(id==='ucore'){diff='—';tone='same'}
          const bar=add(track,'i','pr-bridge pr-'+tone);
          if(tone==='same')bar.hidden=true;
          bar.style.left=xx(Math.min(a[1],b[1]));bar.style.width=(Math.abs(a[1]-b[1])/(12*(end-start))*100)+'%';
        }
        for(const [v,k] of [[a,'orig'],[b,state]]){
          if(!v)continue;
          const mark=add(track,'i','pr-mark pr-'+k);
          mark.style.left=xx((v[0]+v[1])/2);mark.style.width=((v[1]-v[0])/(12*(end-start))*100)+'%';
          mark.title=v[2];
        }
        const dates=add(line,'div','pr-dates');
        add(dates,'small','pr-'+state,state==='done'?T('実績','Actual','实绩'):labels[state]);
        add(dates,'span','',(a?.[2]||'—')+' → '+(b?.[2]||'—'));
        add(line,'b','pr-diff pr-'+tone,diff);
        if(info)add(detail,'p','yf-muted',info);
        const links=add(detail,'div','an-row');
        if(caps.some(c=>c.project===id&&columns.includes(c.element.replace('DyTb','Dy+Tb')))){
          const open=add(links,'button','yf-linkbtn',T('この案件の能力と実績','Capacity and output of this project','查看此项目的产能与实际产量'));
          open.onclick=()=>{project.clear();project.add(id);element.clear();output.clear();step.clear();nav.lastElementChild.click();window.scrollTo(0,0)};
        }
        refs.forEach((url,i)=>link(links,refs.length===1?T('出典','Source','来源'):!i?T('初期資料','Original source','最初资料'):i===refs.length-1?T('比較資料','Later source','对比资料'):T('中間変更','Interim change','中间变更'),url));
      }
    }
    };
    draw();
    note(T('横軸は西暦下2桁。帯は公表時期の幅。年初は1〜3月、年末期限は12月、年末〜年初は10〜3月で近似。差は暦月の範囲、Goschenは期限差。予定内は公表範囲内、幅ありは重なり、— は比較不能。設備完成・試験生産・全体稼働は別工程の参考値です。','The axis shows the last two digits of the year. Band width shows how precise the published date is. Early in a year is taken as January–March, a year-end deadline as December, and late to early as October–March. Gaps are ranges in calendar months; for Goschen, the gap is between deadlines. "Within plan" means inside the published range, "Overlapping" means the ranges overlap, and — means no comparison is possible. Plant completion, pilot production and full operation are different milestones, shown for reference.','横轴为年份后两位。色带宽度表示公布时间的范围。年初按1–3月、年底期限按12月、年底至年初按10–3月近似处理。差值为日历月的范围，Goschen为两个截止期限之差。“计划内”指在公布范围之内，“范围重叠”指两者时间范围有重叠，— 表示无法比较。设备完工、试产和全面运行属于不同工序，仅供参考。'));
    function capacity(){
      const u=urls, data=[];
      const unit=T('年能力・計画（t）','Annual capacity / plan (t)','年产能或计划（吨）');
      add(top,'h2','',T('元素別の計画能力と生産実績','Planned capacity and actual output by element','各元素的计划产能与实际产量'));
      note(T('2026年12月28日調査。実績は年間生産量で、年能力と比較。直近4四半期の合計か暦年の実績を使い、四半期の値しかない場合は同じペースが1年続くと仮定して年換算（×4）。生産量が非公表のMt WeldとTREIは、販売量・対日出荷量を示す。日本向けの配分前。行を開くと根拠と出典を表示します。','As of December 28, 2026. Output is shown per year and compared with annual capacity. It is the total of the last four quarters or a calendar-year figure. Where only a quarterly figure is available, it is annualized (×4) on the assumption that the same pace continues for a year. Mt Weld and TREI do not publish output, so the volume sold or shipped to Japan is shown instead. Figures are before allocation to Japan. Open a row to see the basis and sources.','2026年12月28日调查。实际产量按全年计算，并与年产能对比。采用最近四个季度的合计或日历年数据；仅有季度数据时，假设同一水平持续一年，折算为全年（×4）。Mt Weld与TREI未公布产量，以销售量、对日出货量代替。均为分配给日本之前的数量。展开各行可查看依据和来源。'),top);
      const sumOnly=T('合計のみ','Combined total only','仅有合计'),planned=T('計画値','Plan','计划值'),pilot=T('試験','Pilot','试产');
      const hre=T('拡張後の設計値。既存設備の稼働率は算出できません。','Design capacity after expansion. The utilization of existing equipment cannot be calculated from it.','为扩建后的设计值，无法据此计算现有设备的开工率。');
      const find=(id,e)=>caps.find(c=>!c.jp&&c.project===id&&c.element===e);
      // result is a year's output in t; how says where the year comes from. quarters: the last five, oldest first.
      const row=(id,e,value,result,period,how,type,info,refs,sub,quarters,more)=>data.push({id,e,value,result,period,how,type,info,refs,sub,quarters,...more});
      const year4=v=>d3.sum(v.slice(-4)),summed=T('4四半期の合計','Total of 4 quarters','四个季度合计');
      const q4='2025 Q4 – 2026 Q3',lyNdPr=[2003,1404,1996,1857,2082],lyDyTb=[9,26,8,19,23],mpNdPr=[721,718,917,840,1018],ref=T('参考比','for reference','参考比'),target=T('目標比','of target','目标比'),rated=T('銘板比','of nameplate','铭牌比');
      const k='kuantan',m='mountainpass',w='whitemesa';
      row(k,'NdPr',find(k,'NdPr').capacity,year4(lyNdPr),q4,summed,rated,T('月900 tの銘板目標。販売可能な製品の生産量。','Nameplate target of 900 t a month. Output is ready-for-sale product.','铭牌目标为每月900吨。产量为可销售产品的产量。'),[u.report],'',lyNdPr);
      row(k,'Dy+Tb',find(k,'Dy').capacity+find(k,'Tb').capacity,year4(lyDyTb),q4,summed,ref,hre+T(' DyとTbの内訳は、2025年4〜6月期以降の四半期報告、2026年6月期の年次報告、直近2回の四半期の電話会議で確認できず。',' No split between Dy and Tb was found in the quarterly reports since the June 2025 quarter, the annual report for the year to June 2026, or the last two quarterly calls.',' 在2025年4–6月季度以来的季报、截至2026年6月财年的年报以及最近两次季度电话会议中，均未查到Dy与Tb的明细。'),[u.planSm,u.report],'',lyDyTb);
      for(const e of ['Dy','Tb','Sm','Y','Gd','Lu']){
        const status=['Dy','Tb'].includes(e)?sumOnly:planned;
        // Sm is made on the present equipment, so its output is compared with that capacity, not with the expansion.
        if(e==='Sm')row(k,e,400,10*4,T('2026 Q3を年換算','2026 Q3, annualized','2026 Q3折算为全年'),T('約10 t × 4','About 10 t × 4','约10吨 × 4'),T('現有能力比','of current capacity','占现有产能'),T('年間の実績は公表を確認できず、2026年7〜9月期の約10 tが1年続くと仮定した換算値。同期が初生産後の立ち上げ期で、実際の年間生産量とは異なる可能性がある。四半期の値は2026年10月の電話会議で暫定CEOが述べた概数（「10 tくらいだったと思う」という趣旨）で、四半期報告に数量の記載はなし。磁石メーカーの認証が進むまで生産を抑えていると説明。能力は現在の設備の年約400 t（2026年3月期の四半期報告）で、拡張後の設計値は年1,100 t。','No published annual output was found. The figure assumes that the roughly 10 t produced in July–September 2026 continues for a year. That quarter was part of the ramp-up after first production, so actual annual output may differ. The quarterly figure is an approximate one given by the interim CEO on the October 2026 call; the quarterly report gives no volume. The interim CEO said output is being held back until magnet makers qualify the product. Capacity is about 400 t a year for the present equipment (quarterly report for March 2026); the design capacity after expansion is 1,100 t a year.','未查到公布的全年实际产量。此数值假设2026年7–9月约10吨的产量持续一年。该季度处于首次产出后的爬坡期，实际年产量可能与此不同。季度数值是临时CEO在2026年10月电话会议上给出的概数，季报中没有数量记载。据其说明，在磁体厂商完成认证之前会控制产量。产能方面，现有设备约为每年400吨（2026年3月季度的季报），扩建后的设计值为每年1,100吨。'),[u.smCall,u.smCap,u.planSm],T('拡張後 ','Expansion: ','扩建后 ')+num(find(k,e).capacity));
        else row(k,e,find(k,e).capacity,null,status,'','',hre,[u.planSm,u.planGd,u.report]);
      }
      row(m,'NdPr',6000,year4(mpNdPr),q4,summed,target,T('年約6,000 tの目標比。暦年2025年の実績は2,599 t。','Compared with the target of about 6,000 t a year. Output in calendar 2025 was 2,599 t.','与每年约6,000吨的目标相比。2025年全年产量为2,599吨。'),[u.mpPlan,u.mpQ4,u.mpQ1,u.mpQ2,u.mpActual],'',mpNdPr);
      row(m,'Dy+Tb',200,null,notKnown,'','',T('2026年Q4初生産目標。DyとTbの個別能力は確認できず。','First production is targeted for Q4 2026. No separate capacity for Dy or Tb was found.','目标为2026年第四季度首次产出。未查到Dy、Tb各自的产能。'),[u.mpHeavy]);
      // Dy and Tb have a combined figure only, so they get no rows of their own.
      for(const e of ['Sm','Gd'])row(m,e,null,null,planned,'','',T('元素単独の能力を確認できず。','No capacity for this element alone was found.','未查到该元素的单独产能。'),[u.mpHeavy]);
      // Upstream steps: rare earths combined (RE), since no split by element is published. The step is given here.
      const mining=T('採掘・選鉱','Mining & beneficiation','开采・选矿'),cracking=yfT('分解・浸出');
      const mpReo=[13254,12080,12983,11072,12887];
      row(m,'RE',60000,year4(mpReo),q4,T('4四半期の合計・精鉱中の酸化物','Total of 4 quarters, oxides in concentrate','四个季度合计・精矿中的氧化物'),target,T('精鉱に含まれる希土類酸化物（REO）の量。暦年では2024年45,455 t、2025年50,692 t。能力欄は「Upstream 60K」の目標（年約6万t）で、銘板能力ではない。NdPrの割合は平均15.7%（技術報告書）で、これを掛けると直近4四半期は約7,700 t（計算値）。自社で分離する原料を含むため、分離・精製の行とは足し合わせない。','Rare earth oxides (REO) contained in concentrate. Calendar years: 45,455 t in 2024 and 50,692 t in 2025. The capacity column shows the "Upstream 60K" target of about 60,000 t a year, not a nameplate. NdPr averages 15.7% of the oxides (technical report), which gives about 7,700 t for the last four quarters (calculated). It includes feed for the company\'s own separation plant, so do not add it to the separation rows.','精矿中所含稀土氧化物（REO）的量。日历年数据：2024年45,455吨，2025年50,692吨。产能栏为“Upstream 60K”目标（每年约6万吨），并非铭牌产能。NdPr平均占15.7%（技术报告），据此计算最近四个季度约为7,700吨（计算值）。其中包含自有分离厂的原料，因此不能与分离精炼各行相加。'),[u.mpQ4er,u.mpQ1er,u.mpQ2er,u.mpQ3,u.mpTrs],T('目標','Target','目标'),mpReo,{step:mining});
      row(m,'RE',null,13700,T('2024年','2024','2024年'),T('焙焼して分離工程へ送った量','Roasted and sent to separation','焙烧后送往分离工序的量'),'',T('精鉱を焙焼して分離工程へ送った量（酸化物換算）。浸出後の量は公表されていない。2025年は1〜9月で18,158 t、10月以降は未公表。能力の公表値は確認できず。','Concentrate roasted and sent on to separation, in oxide terms. The amount after leaching is not published. For January–September 2025 the figure is 18,158 t; nothing later has been published. No published capacity was found.','精矿焙烧后送往分离工序的量（按氧化物计）。浸出后的数量未公布。2025年1–9月为18,158吨，10月以后未公布。未查到公布的产能。'),[u.mpTrs],'',null,{step:cracking});
      row(w,'NdPr',1000,38,T('2024年','2024','2024年'),T('暦年の実績','Calendar-year actual','日历年实绩'),ref,T('2024年の年間実績で、試運転を含む約38 t。生産は4〜9月。2025年以降の生産量は公表を確認できず。ウランとの交互処理で、直近の連続稼働率とは異なります。','Actual output for full-year 2024, about 38 t including commissioning, produced in April–September. No published output for 2025 or later was found. Processing alternates with uranium, so this differs from a recent continuous utilization rate.','2024年全年实际产量约38吨（含调试期），生产时间为4–9月。未查到2025年以后的产量。该设施与铀交替加工，因此不同于近期的连续开工率。'),[u.white,u.whiteAct,u.whiteFY]);
      for(const e of ['Dy','Tb','Sm','Gd','Eu']){
        const c=find(w,e),v={Dy:122,Tb:21}[e];
        const trial={Dy:['2025-12-19',29,T('累計','cumulative','累计')],Tb:['2026-03-25',1,T('初回','first','首次')],Gd:['2026-12-01',25,'']}[e];
        row(w,e,v||c.capacity,null,trial?pilot+' · '+trial[0].slice(0,7)+' '+trial[2]+' '+(e==='Dy'?'≈':'')+trial[1]+' kg':planned,'','',(trial?T('試験生産の量は対象期間が分からないため、年換算していない。','Pilot output is not annualized because the period it covers is unknown.','试产量的对应期间不明，因此未折算为全年。')+' ':'')+(v?T('2026年10月の概数を採用。既存予測の丸め値は変更していません。','Uses the approximate figures of October 2026. The rounded figures in the existing forecast are unchanged.','采用2026年10月的概数。现有预测中的取整数值未作更改。'):c.basis),[v?u.whiteH:c.url,u.pilot,...(v?[jp(w,trial[0])]:[])]);
      }
      const noVolume=T('生産中・数量は非公表','Producing, volume not published','生产中・数量未公布');
      const upstream={
        mtweld(c){
          row('mtweld','NdPr',c.capacity,8300,T('2025年7月〜2026年6月','Jul 2025 – Jun 2026','2025年7月–2026年6月'),T('計算値：販売量 × NdPrの割合','Calculated: volume sold × NdPr share','计算值：销售量 × NdPr比例'),ref,T('会社はNdPrの生産量を公表していないため、計算値を実績とみなしている。計算は、下の行の販売量35,319 t（希土類酸化物、州政府の統計）× 鉱石中のNdPrの割合 約23.4%（2024年6月の埋蔵量）≒ 8,300 t。精鉱のNdPrの割合が鉱石と同じで、販売量が生産量に近いという仮定を置き、後の工程で失われる分は引いていない。能力は拡張後の目標で、最終製品のNdPrに換算した値のため、比率は参考。Lynasは2026年7〜9月期に「精鉱中のNdPrが過去最高」と説明したが、量は示していない。','The company does not publish NdPr output, so a calculated figure is treated as the actual: the volume sold in the next row, 35,319 t of rare earth oxides (state government statistics), times the NdPr share of the ore, about 23.4% (June 2024 reserves), or about 8,300 t. This assumes that the concentrate has the same NdPr share as the ore and that sales are close to output, and it does not deduct losses in later steps. Capacity is the target after expansion, expressed as finished NdPr, so the ratio is for reference only. Lynas reported record NdPr in concentrate for July–September 2026 but gave no volume.','公司未公布NdPr产量，因此将计算值视为实绩：下一行的销售量35,319吨（稀土氧化物，州政府统计）× 矿石中NdPr的比例约23.4%（2024年6月储量）≈ 8,300吨。此计算假设精矿中NdPr的比例与矿石相同、销售量接近产量，且未扣除后续工序的损失。产能为扩建后的目标，按最终产品NdPr折算，因此比例仅供参考。Lynas称2026年7–9月精矿中的NdPr创历史新高，但未给出数量。'),[u.waText,u.waData,u.mwOre,u.mwPlan,u.report]);
          row('mtweld','RE',null,35319,T('2025年7月〜2026年6月','Jul 2025 – Jun 2026','2025年7月–2026年6月'),T('販売量（生産量ではない）','Volume sold, not output','销售量（非产量）'),'',T('西オーストラリア州政府の統計による、Lynasの州内拠点の販売量。精鉱と、Kalgoorlieで作った炭酸塩に含まれる酸化物の合計。前年度は33,850 t。会社はMt Weldの精鉱の生産量を公表していない。','Volume sold from Lynas\'s sites in Western Australia, from state government statistics: oxides contained in concentrate and in the carbonate made at Kalgoorlie. The previous year was 33,850 t. The company does not publish how much concentrate Mt Weld produces.','西澳大利亚州政府统计的Lynas州内各基地销售量，为精矿与Kalgoorlie所产碳酸盐中氧化物的合计。上一年度为33,850吨。公司未公布Mt Weld的精矿产量。'),[u.waText,u.waData],'',null,{step:mining});
        },
        kalgoorlie(c){
          row('kalgoorlie','NdPr',c.capacity,null,noVolume,'','',T('能力は、最終製品のNdPrで年約9,000 tをまかなえる原料の量。炭酸塩に含まれるNdPrの量は公表されていない。','Capacity is feedstock for about 9,000 t a year of finished NdPr. The NdPr contained in the carbonate is not published.','产能指可满足每年约9,000吨最终产品NdPr的原料量。碳酸盐中所含NdPr的数量未公布。'),[u.kalAr]);
          row('kalgoorlie','RE',38000,9502.8,T('2025年','2025','2025年'),T('混合炭酸塩の乾燥重量','Mixed carbonate, dry weight','混合碳酸盐干重'),T('能力比','of capacity','占产能'),T('州の環境規制に基づく報告書の実績。酸化物の量ではなく炭酸塩の重さなので、ほかの行とは直接比べられない。2024年は4,953.6 t（6月期に初生産）。2025年11月に停電で減産。能力は州政府の資料の「年最大38,000 t」で、乾燥重量かどうかは書かれていない。原料はMt Weldの精鉱なので、Mt Weldの行とは足し合わせない。','Actual output from the compliance report filed under state environmental rules. It is the weight of carbonate, not of oxides, so it cannot be compared directly with other rows. Output in 2024 was 4,953.6 t (first production in the June quarter). Power outages cut output in November 2025. Capacity is "up to 38,000 t a year" in a state government document, which does not say whether that is dry weight. The feed is Mt Weld concentrate, so do not add this to the Mt Weld rows.','依据州环境法规提交的报告中的实际产量。数值为碳酸盐重量而非氧化物量，不能与其他各行直接比较。2024年为4,953.6吨（6月季度首次产出）。2025年11月因停电减产。产能为州政府资料所载“每年最多38,000吨”，未注明是否为干重。原料为Mt Weld的精矿，因此不能与Mt Weld各行相加。'),[u.kal25,u.kal24,u.waCap],'',null,{step:cracking});
        },
      };
      const none=T('商業生産はまだない。','No commercial production yet.','尚未商业投产。')+' ';
      const preProduction={
        caldeira:[none+T('試験プラントで2026年1〜5月に混合炭酸塩213.8 kgを生産。','The pilot plant made 213.8 kg of mixed carbonate in January–May 2026.','试验工厂2026年1–5月产出混合碳酸盐213.8千克。'),u.calPilot],
        aclara:[none+T('2025年の試験プラントで、粘土約200 tから重希土類の炭酸塩約150 kgを生産。','In 2025 a pilot plant made about 150 kg of heavy rare earth carbonate from about 200 t of clay.','2025年试验工厂用约200吨黏土产出约150千克重稀土碳酸盐。'),u.carPilot],
        lofdal:[none+T('試験で炭酸塩約0.5 kgを生産（2025年1月公表）。','Testwork made about 0.5 kg of carbonate (announced January 2025).','试验产出碳酸盐约0.5千克（2025年1月公布）。'),u.lofPilot],
        longonjo:[none+T('会社は生産開始前の段階と説明。','The company describes itself as pre-production.','公司称处于投产前阶段。'),u.lonPre],
        northstanmore:[none+T('試験プラントで精鉱を作っているが、乾燥重量は公表されていない。','A pilot plant is making concentrate, but no dry weight is published.','试验工厂正在生产精矿，但未公布干重。'),u.nsPilot],
        goschen:[none+T('最終投資判断の前。','The final investment decision has not been made.','尚未作出最终投资决定。'),u.gosAr],
        rockingham:[none+T('調査の段階で、建設前。','The project is at the study stage and not yet built.','处于研究阶段，尚未建设。'),u.rockJx],
      };
      for(const c of caps){
        if(c.jp||[k,m,w].includes(c.project))continue;
        const e=c.element.replace('DyTb','Dy+Tb');
        if(!columns.includes(e))continue;
        const own=upstream[c.project],before=preProduction[c.project];
        if(own)own(c);
        else row(c.project,e,c.capacity,null,c.project==='src'?notKnown:before?T('計画値・生産前','Plan, not yet producing','计划值・尚未投产'):planned,'','',c.basis+(before?' '+before[0]:''),[c.url,...(before?[before[1]]:[])]);
      }
      row('trei','RE',4000,1000,T('2024年','2024','2024年'),T('対日出荷量（生産量は非公表）','Shipped to Japan (output not published)','对日出货量（产量未公布）'),'',T('通関データに基づくReutersの報道で、日本向けに1,000 t超を出荷。酸化物換算かどうかは書かれていない。TREI全体の生産量は公表されていない。能力欄は2015年の計画（年最大4,000 tの酸化物）。工程は分離・精製で、採掘と分解はインド国営のIRELが担い、TREIはIRELの混合塩化希土を買う。IRELの混合塩化希土の生産は2021年度に5,578 t。2025年6月にインド政府がIRELに対日供給の停止を求めたと報じられたが、実際に止まったかは確認できない。','Reuters, citing customs data, reported more than 1,000 t shipped to Japan. It does not say whether that is in oxide terms. TREI\'s total output is not published. The capacity column shows the 2015 plan (up to 4,000 t of oxides a year). TREI separates and refines; mining and cracking are done by India\'s state-owned IREL, from which TREI buys mixed rare earth chloride. IREL made 5,578 t of the chloride in the year to March 2022. In June 2025 India was reported to have asked IREL to suspend supply to Japan; whether it stopped could not be confirmed.','路透社援引海关数据报道，对日出货超过1,000吨，未说明是否按氧化物计。TREI的总产量未公布。产能栏为2015年的计划（每年最多4,000吨氧化物）。TREI负责分离精炼，开采与分解由印度国有企业IREL承担，TREI向其购买混合氯化稀土。IREL在截至2022年3月的财年生产混合氯化稀土5,578吨。据报道，2025年6月印度政府要求IREL暂停对日供应，但是否实际停止无法确认。'),[u.treiPlan,u.treiShip,u.irel],T('2015年の計画','2015 plan','2015年计划'),null,{step:yfT('分離・精製'),text:'>1,000'});
      row('sareco','RE',1500,68.4,T('2015年（以後は未確認）','2015 (later unconfirmed)','2015年（此后待确认）'),T('精鉱中の酸化物','Oxides in concentrate','精矿中的氧化物'),ref,T('ウラン鉱の残渣から混合希土を作る工場の、確認できた最後の年間実績。2014年は約240 t。能力欄は2012年の開所時の目標で、2014年に年700 tへ引き下げられた。2026年に工場を取得したLindianの下での初生産の発表は確認できない。','The last annual output that could be confirmed for this plant, which makes mixed rare earths from uranium ore residue. Output in 2014 was about 240 t. The capacity column shows the target when it opened in 2012; it was cut to 700 t a year in 2014. No announcement of first production under Lindian, which acquired the plant in 2026, was found.','该厂利用铀矿残渣生产混合稀土，此为可确认的最后一个年度实绩。2014年约240吨。产能栏为2012年投产时的目标，2014年下调至每年700吨。未查到2026年收购该厂的Lindian旗下首次产出的公告。'),[u.srcoPlan,u.srcoUsgs],T('当初目標','Original target','最初目标'),null,{step:cracking});
      note(T('Dy・Tbの合計は内訳との重複に注意。参考比は将来設備や試運転期間との比較。「希土類合計」は採掘から分解・分離まで同じ原料を重ねて数えるため、工程をまたいで足せません。— は未確認または比較不能で、ゼロを意味しません。','Note that the Dy+Tb total overlaps with its components. Reference ratios compare output with future equipment or commissioning periods. Rows for all rare earths combined count the same material at successive steps, so do not add them across steps. A dash means unconfirmed or not comparable, not zero.','请注意，Dy+Tb合计与各自的数值存在重复。参考比是与未来设备或调试期的比较。“稀土合计”各行在不同工序中重复计算同一原料，不能跨工序相加。— 表示待确认或无法比较，并不代表零。'),top);
      // The step each capacity belongs to, from the list 元素ごとの案件 (工程別) uses, so the two tabs agree. Mining and beneficiation are one here.
      const steps=[[['採掘','選鉱'],T('採掘・選鉱','Mining & beneficiation','开采・选矿')],...['分解・浸出','分離・精製','金属・磁石'].map(v=>[[v],yfT(v)])];
      const stepOf=r=>{
        if(r.id===m&&['Sm','Gd'].includes(r.e))return yfT('分離・精製'); // the heavy rare earth circuit; that list has no figure for these two
        const own=(window.yfMXSteps[r.id]||[]).find(v=>(!v.els||r.e.split('+').every(e=>v.els.includes(e)))&&(!v.cap||v.cap.includes(r.e)));
        return steps.find(([procs])=>procs.includes(own?.proc))?.[1]||notKnown;
      };
      data.forEach(r=>{r.step=r.step||stepOf(r)});
      const compared=r=>r.result!=null&&r.value&&r.type; // output and capacity are on a basis that allows a ratio
      const heads=[T('案件','Project','项目'),T('元素','Element','元素'),T('工程','Process step','工序'),unit,T('期間・状況','Period / status','期间与状态'),T('年間実績（t）','Annual output (t)','年实际产量（吨）'),T('年能力との比率・差（t）','% of annual capacity / gap (t)','与年产能的比例及差额（吨）')];
      const header=add(box,'div','pr-cap pr-head');
      projectFilter(header,heads[0],data,()=>draw());
      yfHeadFilter(header,heads[1],columns.filter(c=>data.some(r=>r.e===c)).map(c=>[c,()=>yfElNode(c),c]),element,()=>draw());
      yfHeadFilter(header,heads[2],steps.filter(([,v])=>data.some(r=>r.step===v)).map(([,v])=>[v,plain(v),v]),step,()=>draw());
      for(const t of heads.slice(3,5))add(header,'span','',t);
      const one=(value,text)=>[value,plain(text),text];
      yfHeadFilter(header,heads[5],[one('has',T('生産実績があるものだけ','Only those with actual output','仅显示有实际产量的项目'))],output,()=>draw());
      yfHeadFilter(header,heads[6],[one('capacity',T('年間計画能力が大きい順','Annual planned capacity, high to low','按年计划产能从高到低')),one('ratio',T('達成比が高い順','% of capacity achieved, high to low','按达成比例从高到低'))],order,()=>draw(),true);
      const body=add(box,'div');
      const draw=()=>{
      body.replaceChildren();markClear();
      const filtered=inProject(data).filter(r=>!element.size||element.has(r.e)||r.e==='Dy+Tb'&&(element.has('Dy')||element.has('Tb'))).filter(r=>(!output.size||r.result!=null)&&(!step.size||step.has(r.step)));
      // Largest first. Rows without the figure come last, in the table's own order.
      const [by]=order,rank=r=>(by==='ratio'?compared(r)?r.result/r.value:null:r.value)??-1;
      if(by)filtered.sort((r,t)=>rank(t)-rank(r));
      if(!filtered.length)empty(body);
      for(const r of filtered){
        const d=add(body,'details','pr-detail');
        const line=add(d,'summary','pr-cap');
        const estimate=r.id===k&&r.e==='Sm'||r.id==='mtweld'&&r.e==='NdPr',rough=r.id===w||estimate;
        const vals=['','',r.step,r.value==null?'—':(r.id===m&&r.value!=null||r.id===k&&r.e==='Sm'?'≈':'')+num(r.value),r.period,r.result==null?'—':r.text||(rough?'≈':'')+num(r.result)];
        vals.forEach((v,i)=>{
          const cell=add(line,'div');add(cell,'small','',heads[i]);
          if(!i)cell.append(yfSiteNode(r.id,null));
          else if(i===1)cell.append(yfSiteFlags(r.id,r.e.split('+'),r.e==='RE'));
          else add(cell,'b','',v);
          if(i===3&&r.sub)add(cell,'span','',r.sub);
          if(i===5&&r.how)add(cell,'span','',r.how);
        });
        const cell=add(line,'div');
        if(compared(r)){
          const base=r.value,ratio=r.result/base;
          add(cell,'b','',(estimate?'≈':'')+num(ratio*100)+'% · '+(r.id===k&&r.e==='Dy+Tb'?T('拡張後比','of expanded capacity','占扩建后产能'):r.type));
          const track=add(cell,'div','hub-track');add(track,'i',r.type===ref?'route-plan':'route-site').style.width=Math.min(100,ratio*100)+'%';
          add(cell,'span','',T('差 ','Gap ','差额 ')+num(r.result-base)+' t');
        }else add(cell,'span','','—');
        add(d,'p','yf-muted',r.info);
        if(r.quarters){
          add(d,'b','pr-history-label',T('直近5四半期の生産量（t）','Output in the last five quarters (t)','最近五个季度的产量（吨）'));
          const values=r.quarters;
          const history=add(d,'div','pr-history');
          values.forEach((v,i)=>{
            const column=add(history,'div');
            add(column,'b','',num(v));
            add(column,'i').style.height=(v/Math.max(...values)*65)+'px';
            add(column,'span','',['25 Q3','25 Q4','26 Q1','26 Q2','26 Q3'][i]);
          });
        }
        const refs=add(d,'div','an-row');
        r.refs.forEach((url,i)=>link(refs,T('出典 ','Source ','来源 ')+(i+1),url));
      }
      };
      draw();
    }
  });
};

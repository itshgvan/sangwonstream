import {sb,API} from './supabase.js';
import './style.css';
import {t,numLocale,initUi,onUiChange,setSiteTitle,trText,celebrate} from './ui.js';
import {runCounts} from './counters.js';
const $=s=>document.querySelector(s),app=$('#app');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>n==null?'—':Number(n).toLocaleString(numLocale());
const unit=p=>p==='youtube'?t('views'):t('plays'), metric=p=>p==='youtube'?'views':'plays';
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh'}).format(new Date());
const COL=['#c98a1b','#e2735b','#6f9a78'];
async function all(mk){let o=[],i=0;for(;;){const{data,error}=await mk().range(i,i+999);if(error)throw error;o=o.concat(data);if(data.length<1000)return o;i+=1000}}
function ask(msg){return new Promise(r=>{$('#dmsg').textContent=trText(msg);const d=$('#dlg');d.onclose=()=>r(d.returnValue==='yes');d.showModal()})}
function dl(name,text){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/csv'}));a.download=name;a.click()}
const delta=r=>r.delta==null?'—':(r.delta>=0?'+':'')+fmt(r.delta)+(r.is_multi_day?` (${t('days_change',r.days_gap)})`:'');

const cnt=(n,o={})=>n==null?'—':`<span class="cnt" data-n="${n}"${o.sign?' data-sign=1':''}${o.ms?.length?` data-ms="${o.ms.join(',')}"`:''}>${o.sign&&n>=0?'+':''}${fmt(n)}</span>`;
const banner=(key,text)=>`<div class="ms-banner" id="msb" data-key="${esc(key)}" role="status"><div class="ms-txt"><b>${t('congrats')}</b><br>${esc(text)}</div><button class="s" type="button">${t('replay')}</button></div>`;
function chart(series){ // series:[{name,pts:[[YYYY-MM-DD,value]]}]
  const pts=series.flatMap(s=>s.pts);if(pts.length<2)return `<p class=mut>${t('chart_empty')}</p>`;
  const W=640,H=230,L=58,tm=d=>Date.parse(d),ts=pts.map(p=>tm(p[0])),t0=Math.min(...ts),t1=Math.max(...ts);
  const vs=pts.map(p=>p[1]);let lo=Math.min(...vs),hi=Math.max(...vs);if(lo===hi){lo-=1;hi+=1}
  const x=d=>L+(t1===t0?0:(tm(d)-t0)/(t1-t0))*(W-L-12),y=v=>H-28-(v-lo)/(hi-lo)*(H-48);
  const lines=series.map((s,i)=>`<polyline fill="none" stroke="${COL[i%3]}" stroke-width="2" points="${s.pts.map(p=>x(p[0])+','+y(p[1])).join(' ')}"/>`+(s.pts.length<=45?s.pts.map(p=>`<circle cx="${x(p[0])}" cy="${y(p[1])}" r="3" fill="${COL[i%3]}"><title>${p[0]}: ${fmt(p[1])}</title></circle>`).join(''):'')).join('');
  const ds=[...pts.map(p=>p[0])].sort();
  return `<div class=sc><svg viewBox="0 0 ${W} ${H}" style="width:100%;min-width:420px"><line x1="${L}" x2="${W-8}" y1="${y(hi)}" y2="${y(hi)}" stroke="var(--ln)"/><line x1="${L}" x2="${W-8}" y1="${y(lo)}" y2="${y(lo)}" stroke="var(--ln)"/>
  <text x="2" y="${y(hi)+4}">${fmt(hi)}</text><text x="2" y="${y(lo)+4}">${fmt(lo)}</text><text x="${L}" y="${H-8}">${ds[0]}</text><text x="${W-12}" y="${H-8}" text-anchor="end">${ds[ds.length-1]}</text>${lines}</svg></div>`+
  (series.length>1?'<p class=mut>'+series.map((s,i)=>`<span style="color:${COL[i%3]}">●</span> ${esc(s.name)}`).join(' &nbsp; ')+'</p>':'');
}
const itemRow=(it,r)=>`<a class=item href="#/item/${it.id}">${it.artwork_url?`<img src="${esc(it.artwork_url)}" alt="" loading=lazy>`:'<span class=ph></span>'}<div><b>${esc(it.title)}</b><br><span class=mut>${esc(it.artist||'')}</span></div><div style="flex:none;text-align:right"><b>${cnt(r?.metric_value)}</b> <span class=mut>${unit(it.platform)}</span><br><span class=mut>${r?delta(r):t('no_data')}</span></div></a>`;

async function overview(){
  const {data:items,error:ie}=await sb.from('tracked_items').select('id,platform,title,artist,artwork_url').eq('is_active',true).is('archived_at',null);if(ie)throw ie;
  const ids=new Set((items||[]).map(i=>i.id)),byId=Object.fromEntries((items||[]).map(i=>[i.id,i]));
  const rows=(await all(()=>sb.from('item_daily_change').select('tracked_item_id,metric_type,snapshot_date,delta,is_multi_day,days_gap,collection_status').order('snapshot_date'))).filter(r=>ids.has(r.tracked_item_id)&&r.delta!=null&&r.collection_status!=='suspicious_decrease');
  const {data:lo}=await sb.from('sync_logs').select('started_at').eq('kind','run').in('status',['success','partial']).order('id',{ascending:false}).limit(1);
  const stale=!lo?.length||Date.now()-Date.parse(lo[0].started_at)>30*36e5;
  const {data:runs}=await sb.from('sync_logs').select('*').eq('kind','run').order('id',{ascending:false}).limit(5);
  const {data:ms}=await sb.from('milestones').select('id,label,reached_at,tracked_items(title)').not('reached_at','is',null).order('reached_at',{ascending:false}).limit(5);
  const daily=(m)=>{const o={};rows.filter(r=>r.metric_type===m).forEach(r=>{o[r.snapshot_date]=(o[r.snapshot_date]||0)+Number(r.delta||0)});return Object.entries(o).sort((a,b)=>a[0].localeCompare(b[0]))};
  const latestDate=[...rows].map(r=>r.snapshot_date).sort().at(-1);
  const todayGrowth=m=>{const n=daily(m).find(x=>x[0]===latestDate)?.[1];return n==null?'—':cnt(n,{sign:true})};
  // 🔥 Hôm nay tăng mạnh nhất: top 3 theo từng nền tảng (lượt xem và lượt phát không cộng lẫn nhau được)
  const lastDate=p=>rows.filter(r=>byId[r.tracked_item_id]?.platform===p).map(r=>r.snapshot_date).sort().at(-1);
  const hotTop=p=>{const d=lastDate(p);return {d,list:rows.filter(r=>r.snapshot_date===d&&byId[r.tracked_item_id]?.platform===p&&r.delta>0).sort((a,b)=>b.delta-a.delta).slice(0,3)}};
  const hotHtml=p=>{const {d,list}=hotTop(p);if(!list.length)return `<p class=mut>${t('hot_empty')}</p>`;const max=list[0].delta;
    return `<p class=mut style="margin:0 0 10px">${t('hot_note',d)}</p>`+list.map((r,i)=>{const it=byId[r.tracked_item_id];
      return `<a class="item hot-row r${i+1}" href="#/item/${it.id}"><span class=medal aria-hidden=true>${['01','02','03'][i]}</span>${it.artwork_url?`<img src="${esc(it.artwork_url)}" alt="" loading=lazy>`:'<span class=ph></span>'}<div><b>${esc(it.title)}</b><br><span class=mut>${esc(it.artist||'')}</span><div class=bar><i style="--w:${Math.max(6,r.delta/max*100).toFixed(1)}%"></i></div></div><div style="flex:none;text-align:right"><b>${cnt(r.delta,{sign:true})}</b> <span class=mut>${unit(it.platform)}</span></div></a>`}).join('')};
  const hotDef=hotTop('youtube').list.length?'youtube':'soundcloud';
  const hotBlock=`<h3>${t('hot_title')}</h3><div class=hot-tabs>${['youtube','soundcloud'].map(p=>`<button type=button class="hot-tab${p===hotDef?'':' s'}" data-p=${p}>${p==='youtube'?'YouTube':'SoundCloud'}</button>`).join('')}</div><div id=hot>${hotHtml(hotDef)}</div>`;
  const newest=(ms||[]).find(m=>m.reached_at&&Date.now()-Date.parse(m.reached_at)<=3*864e5);
  const msb=newest?banner('ov-'+newest.id,t('ms_hit',newest.tracked_items?.title,newest.label)):'';
  const series=m=>({name:m==='views'?'YouTube':'SoundCloud',pts:daily(m)});
  const tableRows=['views','plays'].map(m=>{const d=daily(m),v=d.at(-1);return `<tr><td><b>${m==='views'?'YouTube':'SoundCloud'}</b></td><td>${v?.[0]||'—'}</td><td class="${(v?.[1]||0)>=0?'ok':'err'}"><b>${v?(v[1]>=0?'+':'')+fmt(v[1]):'—'}</b></td><td>${t('days_with_data',d.length)}</td></tr>`}).join('');
  app.innerHTML=`<h2>${t('overview')}</h2>${stale?`<p class=err>${t('stale')}</p>`:''}${msb}
  <div class=grid><div class=card><span class=mut>${t('latest_yt')}</span><div class=big>${todayGrowth('views')}</div><span class=mut>${latestDate}</span></div><div class=card><span class=mut>${t('latest_sc')}</span><div class=big>${todayGrowth('plays')}</div><span class=mut>${latestDate}</span></div></div>
  ${hotBlock}
  <h3>${t('daily_table')}</h3><div class=sc><table><thead><tr><th>${t('th_platform')}</th><th>${t('th_date')}</th><th>${t('th_gain')}</th><th>${t('th_hist')}</th></tr></thead><tbody>${tableRows}</tbody></table></div>
  <h3>${t('daily_chart')}</h3><div class=card><b>${t('yt_gain')}</b>${chart([series('views')])}</div><br><div class=card><b>${t('sc_gain')}</b>${chart([series('plays')])}</div>
  <h3>${t('latest_ms')}</h3>${(ms||[]).map(m=>`<p><b>${esc(m.label)}</b> ${m.tracked_items?'— '+esc(m.tracked_items.title):''} <span class=mut>${new Date(m.reached_at).toLocaleDateString(numLocale())}</span></p>`).join('')||`<p class=mut>${t('no_ms')}</p>`}`;
  document.querySelectorAll('.hot-tab').forEach(b=>b.onclick=()=>{document.querySelectorAll('.hot-tab').forEach(x=>x.classList.toggle('s',x!==b));$('#hot').innerHTML=hotHtml(b.dataset.p);runCounts($('#hot'))});
}
async function list(p){
  const {data:its,error}=await sb.from('tracked_items').select('*').eq('platform',p).eq('is_active',true).is('archived_at',null).order('title');if(error)throw error;
  const ids=its.map(i=>i.id),rows=ids.length?await all(()=>sb.from('item_daily_change').select('*').in('tracked_item_id',ids).order('snapshot_date')):[];
  const last={};rows.forEach(r=>{if(!last[r.tracked_item_id]||r.snapshot_date>=last[r.tracked_item_id].snapshot_date)last[r.tracked_item_id]=r});
  const row=a=>[...a].sort((x,y)=>(last[y.id]?.metric_value||0)-(last[x.id]?.metric_value||0)).map(i=>itemRow(i,last[i.id])).join('');
  if(p==='soundcloud'){app.innerHTML=`<h2>SoundCloud <span class=mut style="font-size:15px">· ${t('songs',its.length)}</span></h2>`+(row(its)||`<p class=mut>${t('no_songs')}</p>`);return}
  const {data:cats,error:ce}=await sb.from('youtube_categories').select('*').eq('is_active',true).order('sort_order',{ascending:true});if(ce)throw ce;
  const {data:eras,error:ee}=await sb.from('eras').select('*').order('sort_order',{ascending:false});if(ee)throw ee;
  const categories=cats||[];const groups=categories.map(c=>{
    const g=its.filter(i=>i.category_id===c.id || (!i.category_id && ((c.slug==='fancam'&&i.category==='fancam')||(c.slug==='promo'&&i.category!=='fancam'))));
     const direct=g.filter(i=>!c.has_eras||!i.era_id),eraGroups=(c.has_eras?(eras||[]).map(e=>({era:e,items:g.filter(i=>i.era_id===e.id)})).filter(x=>x.items.length):[]);
    const body=(direct.length?`<div class="yt-group-items">${row(direct)}</div>`:'')+eraGroups.map(x=>`<details class="yt-era" open><summary>${esc(x.era.name)} <span class=mut>· ${t('videos',x.items.length)}</span></summary>${row(x.items)}</details>`).join('');
    return `<details class="yt-category" open><summary><span><b>${esc(c.name)}</b><span class=mut> · ${t('videos',g.length)}</span></span><span class=mut>⌄</span></summary><div class=yt-category-body>${body||`<p class=mut>${t('no_cat_video')}</p>`}</div></details>`;
  }).join('');
  app.innerHTML=`<h2>YouTube</h2>${groups||`<p class=mut>${t('no_cat')}</p>`}`;
}
async function detail(id){
  const {data:it,error}=await sb.from('tracked_items').select('*').eq('id',id).maybeSingle();if(error)throw error;
  if(!it){app.innerHTML=`<p>${t('not_found')} <a href="#/">${t('go_home')}</a></p>`;return}
  const rows=await all(()=>sb.from('item_daily_change').select('*').eq('tracked_item_id',id).order('snapshot_date'));
  const {data:ms}=await sb.from('milestones').select('*').or(`tracked_item_id.eq.${id},tracked_item_id.is.null`).order('threshold');
  const last=rows[rows.length-1],valid=[...rows].reverse().find(r=>r.collection_status!=='suspicious_decrease'),cur=last?.metric_value??0;
  const next=(ms||[]).filter(m=>m.threshold>cur)[0];
  const thr=[...new Map((ms||[]).map(m=>[m.threshold,m])).values()].sort((a,b)=>a.threshold-b.threshold);
  const reachedThr=thr.filter(m=>m.threshold<=cur).map(m=>m.threshold);
  // cột mốc vừa vượt trong 7 ngày (chỉ tính nếu trước đó từng thấp hơn ngưỡng, tránh "chúc mừng" giả khi mới bắt đầu theo dõi)
  const okRows=rows.filter(x=>x.collection_status!=='suspicious_decrease');
  const fresh=thr.map(m=>{const r=okRows.find(x=>x.metric_value>=m.threshold);return r&&okRows.some(x=>x.snapshot_date<r.snapshot_date&&x.metric_value<m.threshold)?{m,d:r.snapshot_date}:null})
    .filter(c=>c&&Date.now()-Date.parse(c.d)<=7*864e5).sort((a,b)=>b.m.threshold-a.m.threshold)[0];
  const msb=fresh?banner(`det-${id}-${fresh.m.threshold}`,t('ms_hit',it.title,fresh.m.label)):'';
  const chips=thr.length?`<div class=chips>${thr.map(m=>`<span class="chip${m.threshold<=cur?' on':''}">${m.threshold<=cur?'●':'○'} ${esc(m.label)}</span>`).join('')}</div>`:'';
  app.innerHTML=`<p><a href="#/${it.platform}">← ${it.platform==='youtube'?'YouTube':'SoundCloud'}</a></p>
  <div class=item style="align-items:flex-start">${it.artwork_url?`<img src="${esc(it.artwork_url)}" alt="" style="width:120px;height:120px">`:'<span class=ph style="width:120px;height:120px"></span>'}<div><h2 style="margin:0">${esc(it.title)}</h2><span class=mut>${esc(it.artist||'')}</span><br><a href="${esc(it.external_url)}" target=_blank rel="noopener noreferrer">${t('open_on',it.platform==='youtube'?'YouTube':'SoundCloud')}</a></div></div>
  ${msb}
  <div class=grid><div class=card><span class=mut>${t('current',unit(it.platform))}</span><div class=big>${cnt(last?.metric_value,{ms:reachedThr})}</div></div>
  <div class=card><span class=mut>${t('gain_prev')}</span><div class=big style="font-size:20px">${last?delta(last):'—'}</div></div>
  <div class=card><span class=mut>${t('last_valid')}</span><div class=big style="font-size:20px">${valid?fmt(valid.metric_value):'—'}</div><span class=mut>${valid?.snapshot_date||''}</span></div></div>
  ${last?.collection_status==='suspicious_decrease'?`<p class=err>${t('suspicious')}</p>`:''}
  <div class=card><b>${t('next_ms')}</b>${next?`<p>${esc(next.label)}: ${fmt(next.threshold)} — ${t('remaining')} ${fmt(next.threshold-cur)}</p><div class=bar><i style="width:${Math.min(100,cur/next.threshold*100).toFixed(1)}%"></i></div>`:`<p class=mut>${t('no_next_ms')}</p>`}${chips}</div><br>
  <div class=card><b>${t('history')}</b>${chart([{name:it.title,pts:rows.map(r=>[r.snapshot_date,r.metric_value])}])}</div><br>
  <button class=s id=ex>${t('export_csv')}</button>`;
  $('#ex').onclick=()=>dl(`${it.platform}-${it.external_id}.csv`,'snapshot_date,metric_value,delta,source,status\n'+rows.map(r=>[r.snapshot_date,r.metric_value,r.delta??'',r.source,r.collection_status].join(',')).join('\n'));
}

// ================= ADMIN =================
let session=null,isAdm=false;
async function auth(){const{data}=await sb.auth.getSession();session=data.session;isAdm=false;if(session){const{data:a}=await sb.from('admin_users').select('user_id').eq('user_id',session.user.id).maybeSingle();isAdm=!!a}}
const ytId=v=>{const m=String(v).match(/(?:v=|youtu\.be\/|shorts\/)([\w-]{11})/);return m?m[1]:String(v).trim()};
async function adminPage(section='dashboard',sub=''){
  // Backward-compatible routes from the previous tab-based admin.
  if(section==='items') section='dashboard';
  if(section==='snap'){section='system';sub='snapshots'}
  if(section==='csv'){section='system';sub='csv'}
  if(section==='ms'){section='system';sub='milestones'}
  if(section==='logs'){section='system';sub='sync'}
  if(section==='set'){section='system';sub='settings'}
  await auth();
  if(!isAdm){app.innerHTML=`<h2>Đăng nhập quản trị</h2>${session?'<p class=err>Tài khoản này chưa được cấp quyền admin.</p><button class=s id=lo>Đăng xuất</button><br><br>':''}<form id=lg class=f><input name=e type=email placeholder=Email autocomplete=username maxlength=254 required><input name=p type=password placeholder="Mật khẩu" autocomplete=current-password maxlength=200 required><button>Đăng nhập</button><p id=lgmsg class=err role=alert></p></form>`;
    $('#lg').onsubmit=async e=>{e.preventDefault();
      const msg=$('#lgmsg'),btn=e.target.querySelector('button'),L=loginLock();
      if(L>0){msg.textContent=`Đã thử sai quá nhiều lần. Thử lại sau ${Math.ceil(L/60)} phút.`;return}
      const f=new FormData(e.target);btn.disabled=true;msg.textContent='';
      const {error}=await sb.auth.signInWithPassword({email:String(f.get('e')).trim(),password:f.get('p')});
      e.target.p.value='';btn.disabled=false;
      if(error){loginFail();msg.textContent=error.status===429?'Quá nhiều lần thử. Vui lòng đợi rồi thử lại.':'Email hoặc mật khẩu không đúng.';return}
      loginOk();route()};
    if($('#lo'))$('#lo').onclick=async()=>{await sb.auth.signOut();route()};return}
  const {data:allItems,error:itemsError}=await sb.from('tracked_items').select('*').order('created_at',{ascending:false});
  if(itemsError)throw itemsError;
  const {data:eras,error:erasError}=await sb.from('eras').select('*').order('sort_order',{ascending:false});
  if(erasError)throw erasError;
  const er=eras||[],allIts=allItems||[];
  const {data:ytCats,error:ytCatError}=await sb.from('youtube_categories').select('*').order('sort_order',{ascending:true});if(ytCatError)throw ytCatError;window.__ytCats=ytCats||[];
  const err=e=>{if(e){alert(e.message);return true}};
  const navLink=(href,label,active)=>`<a class="admin-link ${active?'active':''}" href="#/admin/${href}">${label}</a>`;
  const menu=`<div class="admin-shell"><aside class="admin-sidebar">
    <div class="admin-side-title">QUẢN TRỊ</div>
    ${navLink('dashboard','◫ Tổng quan',section==='dashboard')}
    <div class="admin-group">NỀN TẢNG</div>
    ${navLink('soundcloud','SoundCloud',section==='soundcloud')}
    ${navLink('youtube','▶ YouTube · Nhóm nội dung',section==='youtube')}
    ${navLink('youtube-categories','▦ Quản lý nhóm / Era',section==='youtube-categories')}
    <div class="admin-group">HỆ THỐNG</div>
    ${navLink('system/sync','↻ Đồng bộ & nhật ký',section==='system'&&sub==='sync')}
    ${navLink('system/snapshots','✎ Snapshot thủ công',section==='system'&&sub==='snapshots')}
    ${navLink('system/csv','⇅ Nhập / xuất CSV',section==='system'&&sub==='csv')}
    ${navLink('system/milestones','◇ Cột mốc',section==='system'&&sub==='milestones')}
    ${navLink('system/settings','⚙ Cài đặt',section==='system'&&sub==='settings')}
    <button class="s admin-logout" id="lo">Đăng xuất</button>
  </aside><section class="admin-content"><div class="admin-mobile-head"><b>Admin</b><button class="s" id="lom">Đăng xuất</button></div><div id="pane"></div></section></div>`;
  app.innerHTML=`<h2>Quản trị hệ thống</h2>${menu}`;
  const logout=async()=>{await sb.auth.signOut();route()};
  $('#lo').onclick=logout;if($('#lom'))$('#lom').onclick=logout;
  const P=$('#pane');
  const opts=(sel,filter='all')=>allIts.filter(i=>filter==='all'||i.platform===filter).map(i=>`<option value="${i.id}" ${i.id===sel?'selected':''}>${i.platform==='youtube'?'▶':'☁'} ${esc(i.title)}${i.archived_at?' (đã lưu trữ)':''}</option>`).join('');
  const eraOpts=sel=>er.map(e=>`<option value="${e.id}" ${e.id===sel?'selected':''}>${esc(e.name)}</option>`).join('');
  const activeItems=allIts.filter(i=>i.is_active!==false&&!i.archived_at);
  const platformItems=p=>activeItems.filter(i=>i.platform===p);
  const itemTable=(items)=>`<div class="sc"><table><thead><tr><th>Nội dung</th><th>Phân loại</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>${items.map(i=>`<tr><td><b>${esc(i.title)}</b><div class=mut>${esc(i.artist||'')}</div></td><td>${i.platform==='soundcloud'?'SoundCloud':esc((window.__ytCats||[]).find(c=>c.id===i.category_id)?.name||(i.category==='fancam'?'Fancam':'Video quảng cáo'))}</td><td>${i.archived_at?'<span class=mut>Đã lưu trữ</span>':'Đang theo dõi'}</td><td><button class=s data-edit="${i.id}">Sửa</button> ${i.archived_at?`<button data-restore="${i.id}">Khôi phục</button>`:`<button class=d data-archive="${i.id}">Lưu trữ</button>`}</td></tr>`).join('')||'<tr><td colspan=4 class=mut>Chưa có nội dung trong nhóm này.</td></tr>'}</tbody></table></div>`;
  const bindItemTable=(items,refresh)=>{
    P.onclick=async e=>{const b=e.target.closest('button');if(!b)return;const it=items.find(x=>x.id===(b.dataset.edit||b.dataset.archive||b.dataset.restore));if(!it)return;
      if(b.dataset.edit){const box=$('#edit-box'),cats=window.__ytCats||[],selected=cats.find(c=>c.id===it.category_id)||cats.find(c=>c.slug===(it.category==='fancam'?'fancam':'promo'));box.innerHTML=`<form id=edit-form class="card f"><label>Tên<input name=title value="${esc(it.title)}" required></label><label>Nghệ sĩ / kênh<input name=artist value="${esc(it.artist||'')}"></label>${it.platform==='youtube'?`<label>Nhóm<select name=category_id>${cats.map(c=>`<option value="${c.id}" ${c.id===selected?.id?'selected':''}>${esc(c.name)}</option>`).join('')}</select></label><label>Era (nếu nhóm có bật Era)<select name=era><option value="">Không chia Era</option>${eraOpts(it.era_id)}</select></label>`:''}<button>Lưu thay đổi</button></form>`;box.scrollIntoView({behavior:'smooth'});$('#edit-form').onsubmit=async ev=>{ev.preventDefault();const f=ev.target,u={title:f.title.value.trim(),artist:f.artist.value.trim()||null};if(it.platform==='youtube'){const c=cats.find(x=>x.id===f.category_id.value);if(!c)return alert('Chọn nhóm nội dung.');u.category_id=c.id;u.category=c.slug==='fancam'?'fancam':'promo';u.era_id=c.has_eras?(f.era.value||null):null;}if(!err((await sb.from('tracked_items').update(u).eq('id',it.id)).error))adminPage(section,sub)};return}
      if(b.dataset.archive&&await ask(`Lưu trữ "${it.title}"? Lịch sử Snapshot sẽ được giữ lại.`)){if(!err((await sb.from('tracked_items').update({archived_at:new Date().toISOString()}).eq('id',it.id)).error))adminPage(section,sub)}
      if(b.dataset.restore&&!err((await sb.from('tracked_items').update({archived_at:null}).eq('id',it.id)).error))adminPage(section,sub);
    };
  };

  if(section==='dashboard'){
    const [totals,runs,latest,counts]=await Promise.all([
      sb.from('platform_totals').select('*'),
      sb.from('sync_logs').select('*').eq('kind','run').order('id',{ascending:false}).limit(8),
      sb.from('sync_logs').select('started_at,status,message').eq('kind','run').in('status',['success','partial']).order('id',{ascending:false}).limit(1),
      sb.from('streaming_snapshots').select('id',{count:'exact',head:true})
    ]);
    if(totals.error)throw totals.error;if(runs.error)throw runs.error;
    const T=Object.fromEntries((totals.data||[]).map(r=>[r.platform,r]));
    const last=latest.data?.[0],stale=!last||Date.now()-Date.parse(last.started_at)>30*36e5;
    P.innerHTML=`<div class="admin-page-heading"><div><h3>Tổng quan</h3><p class=mut>Trạng thái thu thập dữ liệu và quản lý nội dung.</p></div><button id=sync-now>↻ Đồng bộ ngay</button></div>
      <div id=sync-result class="notice">Lịch tự động dự kiến chạy hằng ngày lúc 00:05 (giờ Việt Nam). Admin không cần nhập Snapshot hằng ngày.</div>
      <div class=grid>
      <div class=card><span class=mut>SoundCloud · bài đang theo dõi</span><div class=big>${platformItems('soundcloud').length}</div><b>${fmt(T.soundcloud?.total??0)} lượt phát</b></div>
      <div class=card><span class=mut>YouTube · video đang theo dõi</span><div class=big>${platformItems('youtube').length}</div><b>${fmt(T.youtube?.total??0)} lượt xem</b></div>
      <div class=card><span class=mut>Tổng Snapshot đã lưu</span><div class=big>${fmt(counts.count??0)}</div></div>
      <div class=card><span class=mut>Đồng bộ gần nhất</span><div class=big style="font-size:19px">${last?new Date(last.started_at).toLocaleString(numLocale()):'Chưa có'}</div><span class="${stale?'err':'ok'}">${last?last.status:'Chưa ghi nhận'}</span></div></div>
      ${stale?'<p class=err>⚠ Chưa có lần đồng bộ thành công gần đây (trong 30 giờ). Kiểm tra Cron, secrets và nhật ký.</p>':'<p class=ok>✓ Có lần đồng bộ thành công trong vòng 30 giờ.</p>'}
      <h3>Lịch sử đồng bộ</h3><div class=sc><table><tr><th>Thời gian</th><th>Trạng thái</th><th>Chi tiết</th></tr>${(runs.data||[]).map(r=>`<tr><td>${new Date(r.started_at).toLocaleString(numLocale())}</td><td class="${r.status==='success'?'ok':r.status==='running'?'':'err'}">${esc(r.status)}</td><td>${esc(r.message||'')}</td></tr>`).join('')||'<tr><td colspan=3 class=mut>Chưa có lịch sử đồng bộ.</td></tr>'}</table></div>
      <p class=mut>Đồng bộ ngay sẽ lấy số liệu hiện tại từ API cho tất cả nội dung đang hoạt động. Không thể tái tạo lượt xem/lượt phát lịch sử của những ngày trước nếu ngày đó chưa từng được ghi Snapshot.</p>`;
    $('#sync-now').onclick=async()=>{const b=$('#sync-now'),out=$('#sync-result');b.disabled=true;b.textContent='Đang đồng bộ…';out.textContent='Đang gọi Edge Function daily-sync…';try{const r=await fetch(API+'/functions/v1/daily-sync',{method:'POST',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify({only_missing:false})});const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.message||j.error||`HTTP ${r.status}`);out.innerHTML=`<b>Hoàn tất:</b> ${fmt(j.ok||0)} thành công · ${fmt(j.failed||0)} lỗi · ${fmt(j.deferred||0)} chờ lượt sau.`;setTimeout(()=>adminPage('dashboard'),1000)}catch(e){out.innerHTML=`<span class=err>Đồng bộ thất bại: ${esc(e.message)}. Kiểm tra quyền admin, Edge Function và secrets.</span>`}finally{b.disabled=false;b.textContent='↻ Đồng bộ ngay'}};
  }

  if(section==='youtube-categories'){
    const {data:cats,error:ce}=await sb.from('youtube_categories').select('*').order('sort_order',{ascending:true});if(ce)throw ce;
    const categories=cats||[];
    P.innerHTML=`<h3>Quản lý nhóm YouTube</h3><p class=mut>Tạo nhóm lớn tùy ý. Mỗi nhóm có thể chứa video trực tiếp hoặc bật phân nhóm theo Era.</p>
      <form id=cat-form class="card f"><input name=name placeholder="Tên nhóm mới, ví dụ: Fancam, Performance…" required><label><input type=checkbox name=has_eras> Chia video trong nhóm theo Era</label><button>Tạo nhóm</button></form>
      <div class=card>${categories.map(c=>`<div class="admin-cat-row"><div><b>${esc(c.name)}</b><div class=mut>${c.has_eras?'Có phân nhóm Era':'Video trực tiếp'} · ${allIts.filter(i=>i.category_id===c.id).length} video</div></div><div><button class=s data-cat-edit="${c.id}">Sửa</button> <button class=d data-cat-delete="${c.id}">Xóa nhóm</button></div></div>`).join('')||'<p class=mut>Chưa có nhóm nào.</p>'}</div>
      <div id=cat-edit></div><h3>Quản lý Era</h3><form id=era-form class=f><input name=name placeholder="Tên Era mới" required><button>Tạo Era</button></form><div class=card>${er.map(e=>`<p><b>${esc(e.name)}</b> <button class=s data-rename="${e.id}">Đổi tên</button></p>`).join('')||'<p class=mut>Chưa có Era.</p>'}</div>`;
    $('#cat-form').onsubmit=async e=>{e.preventDefault();const f=e.target;const {error}=await sb.from('youtube_categories').insert({name:f.name.value.trim(),slug:'custom-'+Date.now(),has_eras:f.has_eras.checked,sort_order:Math.max(0,...categories.map(c=>c.sort_order||0))+1,is_active:true});if(!err(error))adminPage('youtube-categories')};
    $('#era-form').onsubmit=async e=>{e.preventDefault();const name=e.target.name.value.trim();if(!err((await sb.from('eras').insert({name,sort_order:Math.max(0,...er.map(x=>x.sort_order))+1})).error))adminPage('youtube-categories')};
    P.onclick=async e=>{const b=e.target.closest('button');if(!b)return;
      if(b.dataset.catEdit){const c=categories.find(x=>x.id===b.dataset.catEdit);$('#cat-edit').innerHTML=`<form id=cat-edit-form class="card f"><input name=name value="${esc(c.name)}" required><label><input type=checkbox name=has_eras ${c.has_eras?'checked':''}> Chia theo Era</label><button>Lưu nhóm</button></form>`;$('#cat-edit-form').onsubmit=async ev=>{ev.preventDefault();const f=ev.target;if(!err((await sb.from('youtube_categories').update({name:f.name.value.trim(),has_eras:f.has_eras.checked}).eq('id',c.id)).error))adminPage('youtube-categories')};}
      if(b.dataset.catDelete){const c=categories.find(x=>x.id===b.dataset.catDelete);if(!await ask(`Xóa nhóm "${c.name}"? Các video sẽ được chuyển về nhóm Fancam/Video quảng cáo cũ nếu có.`))return;const {error}=await sb.from('tracked_items').update({category_id:null}).eq('category_id',c.id);if(err(error))return;if(!err((await sb.from('youtube_categories').delete().eq('id',c.id)).error))adminPage('youtube-categories')}
      if(b.dataset.rename){const old=er.find(x=>x.id===b.dataset.rename),name=prompt('Tên Era mới:',old.name);if(name?.trim()&&!err((await sb.from('eras').update({name:name.trim()}).eq('id',old.id)).error))adminPage('youtube-categories')}
    };
  }

  if(section==='youtube'||section==='soundcloud'){
    const p=section==='soundcloud'?'soundcloud':'youtube';
    const {data:cats,error:ce}=p==='youtube'?await sb.from('youtube_categories').select('*').eq('is_active',true).order('sort_order',{ascending:true}):{data:[],error:null};if(ce)throw ce;
    const items=allIts.filter(i=>i.platform===p),active=items.filter(i=>!i.archived_at);
    const selectedCat=p==='youtube'?(cats||[]).find(c=>c.id===sub)||null:null;
    const targetCat=selectedCat||(p==='youtube'?(cats||[])[0]:null);
    const sumLabel=p==='youtube'?'lượt xem':'lượt phát';
    P.innerHTML=`<div class=admin-page-heading><div><h3>${p==='youtube'?'YouTube · Nội dung':'SoundCloud'}</h3><p class=mut>${active.length} nội dung đang theo dõi · ${items.filter(i=>i.archived_at).length} đã lưu trữ</p></div></div>
      ${p==='youtube'?`<div class=card><label>Nhóm nội dung<select id=target-category>${(cats||[]).map(c=>`<option value="${c.id}" ${c.id===targetCat?.id?'selected':''}>${esc(c.name)}</option>`).join('')}</select></label><p class=mut>Muốn tạo nhóm mới hoặc chỉnh Era? Dùng mục “Quản lý nhóm / Era” bên trái.</p></div>`:''}
      <div class=card><b>＋ Thêm link mới</b><p class=mut>Dán một hoặc nhiều link, mỗi dòng một link. Hệ thống vẫn dùng add-item hiện tại để lấy metadata và số liệu; sau đó gắn video vào nhóm đã chọn.</p>
      <form id=add-form class=f style="flex-direction:column"><textarea name=urls rows=3 required placeholder="${p==='youtube'?'https://www.youtube.com/watch?v=…':'https://soundcloud.com/artist/track'}"></textarea>
      ${p==='youtube'?`<label>Era (tùy chọn)<select name=era><option value="">Không chia Era</option>${eraOpts('')}<option value="__new">＋ Tạo Era mới…</option></select></label><label id=new-era-wrap style="display:none">Tên Era mới<input name=newera></label>`:''}<button>Thêm và bắt đầu theo dõi</button></form><div id=add-result></div></div>
      <div id=edit-box></div><h3>Danh sách nội dung</h3>${itemTable(items)}`;
    if(p==='youtube')$('#target-category').onchange=()=>adminPage('youtube',$('#target-category').value);
    const form=$('#add-form');if(form.era)form.era.onchange=()=>{$('#new-era-wrap').style.display=form.era.value==='__new'?'flex':'none'};
    form.onsubmit=async e=>{e.preventDefault();const urls=form.urls.value.split('\n').map(x=>x.trim()).filter(Boolean);let eraId=form.era?.value||null;
      if(p==='youtube'&&!targetCat)return alert('Hãy tạo nhóm YouTube trước.');
      if(p==='youtube'&&targetCat.has_eras&&eraId==='__new'){const name=form.newera.value.trim();if(!name)return alert('Nhập tên Era mới.');const {data,error}=await sb.from('eras').insert({name,sort_order:Math.max(0,...er.map(x=>x.sort_order))+1}).select().single();if(err(error))return;eraId=data.id}
      if(p==='youtube'&&targetCat.has_eras&&eraId==='__new')return;
      if(p==='youtube'&&targetCat.has_eras&&eraId&&!er.some(x=>x.id===eraId)&&eraId!=='__new')return alert('Era không hợp lệ.');
      const legacyCategory=targetCat?.slug==='fancam'?'fancam':'promo';const out=$('#add-result');out.textContent='Đang xử lý từng link…';const results=[];
      for(const url of urls){try{const r=await fetch(API+'/functions/v1/add-item',{method:'POST',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify({url,category:p==='youtube'?legacyCategory:'all',era_id:p==='youtube'&&targetCat.has_eras?eraId:null})});const j=await r.json();if(!r.ok)throw new Error(j.error||`HTTP ${r.status}`);
          if(p==='youtube'&&j.item?.id){const {error}=await sb.from('tracked_items').update({category_id:targetCat.id,era_id:targetCat.has_eras?(eraId||null):null}).eq('id',j.item.id);if(error)throw error;}
          results.push(`✓ ${esc(j.item.title)} — ${fmt(j.count)} ${sumLabel}${j.warning?' (sẽ được bổ sung khi đồng bộ)':''}`)
        }catch(x){results.push(`<span class=err>✕ ${esc(url)}: ${esc(x.message)}</span>`)}}
      out.innerHTML=results.join('<br>')+`<p><button class=s id=reload-items>Tải lại danh sách</button></p>`;$('#reload-items').onclick=()=>adminPage(section,sub);
    };
    bindItemTable(items);
  }

  if(section==='system'&&sub==='snapshots'){
    P.innerHTML=`<h3>Snapshot thủ công · Công cụ nâng cao</h3><p class=notice>Không cần nhập Snapshot mỗi ngày. Dữ liệu được lấy tự động qua daily-sync. Chỉ dùng trang này để sửa hoặc bổ sung dữ liệu khi API gặp sự cố.</p>
      <form id=fs class=f><select name=item>${opts()}</select><input type=date name=date value="${today()}" required><input type=number min=0 step=1 name=val placeholder="Giá trị bộ đếm" required><input name=note placeholder="Lý do / ghi chú"><button>Lưu Snapshot</button></form><div id=sl></div>`;
    const load=async()=>{const id=$('#fs').item.value;if(!id)return;const {data,error}=await sb.from('streaming_snapshots').select('*').eq('tracked_item_id',id).order('snapshot_date',{ascending:false}).limit(50);if(error)return alert(error.message);const rows=data||[];$('#sl').innerHTML=`<div class=sc><table><tr><th>Ngày</th><th>Giá trị</th><th>Nguồn</th><th>Trạng thái</th><th></th></tr>${rows.map(r=>`<tr><td>${r.snapshot_date}</td><td>${fmt(r.metric_value)}</td><td>${esc(r.source)}</td><td>${esc(r.collection_status)}</td><td><button class=s data-load="${r.id}">Nạp để sửa</button></td></tr>`).join('')||'<tr><td colspan=5 class=mut>Chưa có Snapshot.</td></tr>'}</table></div>`;$('#sl').onclick=e=>{const b=e.target.closest('[data-load]');if(!b)return;const r=rows.find(x=>x.id===b.dataset.load);$('#fs').date.value=r.snapshot_date;$('#fs').val.value=r.metric_value;$('#fs').note.value=r.notes||''}};
    $('#fs').item.onchange=load;await load();
    $('#fs').onsubmit=async e=>{e.preventDefault();const f=e.target,it=allIts.find(i=>i.id===f.item.value);if(!it)return;if(!confirm('Ghi đè hoặc tạo Snapshot cho ngày đã chọn?'))return;const {error}=await sb.from('streaming_snapshots').upsert({tracked_item_id:it.id,metric_type:metric(it.platform),metric_value:parseInt(f.val.value,10),snapshot_date:f.date.value,source:'MANUAL',collection_status:'corrected',notes:f.note.value||null,recorded_at:new Date().toISOString(),created_by:session.user.id},{onConflict:'tracked_item_id,metric_type,snapshot_date'});if(!err(error)){alert('Đã lưu Snapshot thủ công.');load()}};
  }

  if(section==='system'&&sub==='csv'){
    P.innerHTML=`<h3>Nhập / xuất CSV</h3><div class=card><b>Xuất toàn bộ lịch sử</b><p class=mut>Các cột: platform, external_id, title, snapshot_date, metric_value, source, status.</p><button id=xp>⬇ Xuất CSV</button></div><br><div class=card><b>Nhập dữ liệu lịch sử</b><p class=mut>Chỉ nhập dữ liệu có nguồn đáng tin cậy. Mục phải được thêm trước.</p><input type=file id=fl accept=".csv"> <button id=ip>Nhập CSV</button><p id=rp></p></div>`;
    $('#xp').onclick=async()=>{const m=Object.fromEntries(allIts.map(i=>[i.id,i])),{data,error}=await sb.from('streaming_snapshots').select('*').order('snapshot_date');if(error)return alert(error.message);dl('sangwon-snapshots.csv','platform,external_id,title,snapshot_date,metric_value,source,status\n'+(data||[]).map(s=>{const i=m[s.tracked_item_id];return i?[i.platform,i.external_id,'"'+i.title.replace(/"/g,'""')+'"',s.snapshot_date,s.metric_value,s.source,s.collection_status].join(','):''}).filter(Boolean).join('\n'))};
    $('#ip').onclick=async()=>{const f=$('#fl').files[0];if(!f)return alert('Chọn file CSV.');const L=(await f.text()).replace(/\r/g,'').split('\n').filter(Boolean),H=L.shift().split(',').map(s=>s.trim());if(['platform','external_id','snapshot_date','metric_value'].some(c=>!H.includes(c)))return alert('Thiếu cột bắt buộc.');const ok=[],bad=[];L.forEach((l,n)=>{const c=l.split(','),o=Object.fromEntries(H.map((h,i)=>[h,(c[i]||'').trim()])),it=allIts.find(i=>i.platform===o.platform&&i.external_id===o.external_id);if(it&&/^\d{4}-\d{2}-\d{2}$/.test(o.snapshot_date)&&/^\d+$/.test(o.metric_value))ok.push({tracked_item_id:it.id,metric_type:metric(it.platform),metric_value:+o.metric_value,snapshot_date:o.snapshot_date,source:'MANUAL',collection_status:'corrected',notes:'CSV import',created_by:session.user.id});else bad.push(n+2)});for(let i=0;i<ok.length;i+=500){const {error}=await sb.from('streaming_snapshots').upsert(ok.slice(i,i+500),{onConflict:'tracked_item_id,metric_type,snapshot_date'});if(err(error))return}$('#rp').innerHTML=`Đã nhập ${ok.length} dòng.${bad.length?` <span class=err>Bỏ qua dòng: ${bad.slice(0,30).join(', ')}</span>`:''}`};
  }

  if(section==='system'&&sub==='milestones'){
    const {data:ms,error}=await sb.from('milestones').select('*,tracked_items(title)').order('threshold');if(error)throw error;
    P.innerHTML=`<h3>Cột mốc</h3><form id=fm class=f><select name=item><option value="">Tất cả (toàn cục)</option>${opts()}</select><input name=label placeholder="Tên cột mốc, ví dụ: 1 triệu" required><input type=number min=1 name=th placeholder="Ngưỡng" required><button>Thêm cột mốc</button></form><div class=sc><table>${(ms||[]).map(m=>`<tr><td>${esc(m.label)}</td><td>${fmt(m.threshold)}</td><td>${esc(m.tracked_items?.title||'Toàn cục')}</td><td>${m.reached_at?'✓ '+new Date(m.reached_at).toLocaleDateString(numLocale()):'Chưa đạt'}</td><td><button class=d data-delete-ms="${m.id}">Xóa</button></td></tr>`).join('')}</table></div>`;
    $('#fm').onsubmit=async e=>{e.preventDefault();const f=e.target;if(!err((await sb.from('milestones').insert({tracked_item_id:f.item.value||null,label:f.label.value,threshold:+f.th.value})).error))adminPage('system','milestones')};
    P.onclick=async e=>{const b=e.target.closest('[data-delete-ms]');if(b&&await ask('Xóa cột mốc này?')&&!err((await sb.from('milestones').delete().eq('id',b.dataset.deleteMs)).error))adminPage('system','milestones')};
  }

  if(section==='system'&&sub==='sync'){
    const {data:lg,error}=await sb.from('sync_logs').select('*,tracked_items(title,platform)').order('id',{ascending:false}).limit(100);if(error)throw error;
    P.innerHTML=`<div class=admin-page-heading><div><h3>Đồng bộ & nhật ký</h3><p class=mut>Theo dõi từng lượt chạy và từng nội dung.</p></div><button id=sy>↻ Đồng bộ ngay</button></div><p id=sr class=notice>Đồng bộ tự động dự kiến lúc 00:05; job bù chạy định kỳ. Trạng thái thực tế cần căn cứ nhật ký bên dưới.</p><div class=sc><table><tr><th>Thời gian</th><th>Loại</th><th>Nền tảng / nội dung</th><th>Trạng thái</th><th>Chi tiết</th></tr>${(lg||[]).map(l=>`<tr><td>${l.started_at?new Date(l.started_at).toLocaleString(numLocale()):'—'}</td><td>${l.kind==='run'?'Tổng kết':'Từng mục'}</td><td>${esc(l.tracked_items?.platform||'')} ${esc(l.tracked_items?.title||'')}</td><td class="${l.status==='success'?'ok':l.status==='failed'?'err':''}">${esc(l.status)}</td><td class=mut>${esc(l.message||'')}</td></tr>`).join('')||'<tr><td colspan=5 class=mut>Chưa có nhật ký.</td></tr>'}</table></div>`;
    $('#sy').onclick=async()=>{const b=$('#sy'),out=$('#sr');b.disabled=true;b.textContent='Đang đồng bộ…';out.textContent='Đang gọi daily-sync…';try{const r=await fetch(API+'/functions/v1/daily-sync',{method:'POST',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify({only_missing:false})});const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.message||j.error||`HTTP ${r.status}`);out.textContent=`Hoàn tất: ${j.ok||0} thành công, ${j.failed||0} lỗi, ${j.deferred||0} chờ lượt sau.`;setTimeout(()=>adminPage('system','sync'),1200)}catch(e){out.innerHTML=`<span class=err>Lỗi: ${esc(e.message)}</span>`}finally{b.disabled=false;b.textContent='↻ Đồng bộ ngay'}};
  }

  if(section==='system'&&sub==='settings'){
    const {data:st,error}=await sb.from('site_settings').select('*');if(error)throw error;const g=k=>st?.find(s=>s.key===k)?.value||'';
    P.innerHTML=`<h3>Cài đặt website</h3><form id=ff class=f style="flex-direction:column;max-width:480px"><label>Tên website<input name=site_title value="${esc(g('site_title'))}"></label><label>Mô tả ngắn<input name=site_description value="${esc(g('site_description'))}"></label><button>Lưu cài đặt</button></form>`;
    $('#ff').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);if(!err((await sb.from('site_settings').upsert(['site_title','site_description'].map(k=>({key:k,value:f.get(k),is_public:true})))).error)){alert('Đã lưu.');applySettings()}};
  }
}
async function applySettings(){const {data}=await sb.from('site_settings').select('*').eq('key','site_title').maybeSingle();const old=/^SANGWON Streaming Archive$/i;if(data?.value&&!old.test(data.value.trim()))setSiteTitle(data.value)}
let partyDone=false;
function afterRender(){
  runCounts(app);
  const b=$('#msb');
  if(b){const go=()=>celebrate(),k='sw-ms-'+b.dataset.key;b.onclick=go;
    let seen=null;try{seen=localStorage.getItem(k)}catch{}
    if(!seen){setTimeout(go,700);try{localStorage.setItem(k,'1')}catch{}}}
  if(!partyDone&&/[?&]party=1/.test(location.search)){partyDone=true;setTimeout(celebrate,800)}   // thử nhanh: mở ?party=1
}
async function route(){
  const parts=location.hash.slice(2).split('/');
  const [a,b,c]=parts;
  $('#nav').innerHTML=[['',t('nav_home')],['soundcloud',t('nav_sc')],['youtube',t('nav_yt')]].map(([h,n])=>`<a href="#/${h}" class="${(a||'')===h?'on':''}">${n}</a>`).join('')+(a==='admin'?'':'');
  try{if(!a)await overview();else if(a==='soundcloud'||a==='youtube')await list(a);else if(a==='item')await detail(b);else if(a==='admin')await adminPage(b||'dashboard',c||'');else app.innerHTML=`<p>${t('page_nf')}</p>`;if(a!=='admin')afterRender()}
  catch(e){app.innerHTML=`<p class=err>${esc(t('load_err',e.message))}</p>`}
}

/* ---- Bảo vệ đăng nhập admin: khoá tạm khi sai nhiều lần + tự đăng xuất khi không hoạt động ---- */
const LK='sw-lg';
const loginState=()=>{try{return JSON.parse(localStorage.getItem(LK))||{n:0,until:0,lv:0}}catch{return{n:0,until:0,lv:0}}};
const loginLock=()=>Math.max(0,Math.ceil((loginState().until-Date.now())/1000));
const loginFail=()=>{const s=loginState();s.n++;if(s.n>=5){s.lv=Math.min(s.lv+1,5);s.until=Date.now()+Math.min(30*60,60*Math.pow(2,s.lv))*1000;s.n=0}try{localStorage.setItem(LK,JSON.stringify(s))}catch{}};
const loginOk=()=>{try{localStorage.removeItem(LK)}catch{}};
(()=>{const IDLE=30*60*1000,KEY='sw-last';let lastWrite=0;
  const touch=()=>{const n=Date.now();if(n-lastWrite<5000)return;lastWrite=n;try{localStorage.setItem(KEY,String(n))}catch{}};
  ['pointerdown','keydown','scroll','touchstart'].forEach(ev=>addEventListener(ev,touch,{passive:true}));touch();
  setInterval(async()=>{try{const {data}=await sb.auth.getSession();if(!data?.session)return;
    const last=Number(localStorage.getItem(KEY)||Date.now());
    if(Date.now()-last>IDLE){await sb.auth.signOut();location.hash='#/admin';location.reload()}}catch{}},60000);
})();
initUi();onUiChange(()=>route());
$('#dno').textContent=t('dlg_no');$('#dyes').textContent=t('dlg_yes');
addEventListener('hashchange',route);applySettings();route();

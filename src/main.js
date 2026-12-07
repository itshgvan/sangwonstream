import {sb,API} from './supabase.js';
import './style.css';
const $=s=>document.querySelector(s),app=$('#app');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>n==null?'—':Number(n).toLocaleString('vi-VN');
const unit=p=>p==='youtube'?'lượt xem':'lượt phát', metric=p=>p==='youtube'?'views':'plays';
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh'}).format(new Date());
const COL=['#c98a1b','#e2735b','#6f9a78'];
async function all(mk){let o=[],i=0;for(;;){const{data,error}=await mk().range(i,i+999);if(error)throw error;o=o.concat(data);if(data.length<1000)return o;i+=1000}}
function ask(msg){return new Promise(r=>{$('#dmsg').textContent=msg;const d=$('#dlg');d.onclose=()=>r(d.returnValue==='yes');d.showModal()})}
function dl(name,text){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/csv'}));a.download=name;a.click()}
const delta=r=>r.delta==null?'—':(r.delta>=0?'+':'')+fmt(r.delta)+(r.is_multi_day?` (thay đổi ${r.days_gap} ngày)`:'');

function chart(series){ // series:[{name,pts:[[YYYY-MM-DD,value]]}]
  const pts=series.flatMap(s=>s.pts);if(pts.length<2)return '<p class=mut>Chưa đủ dữ liệu để vẽ biểu đồ.</p>';
  const W=640,H=230,L=58,t=d=>Date.parse(d),ts=pts.map(p=>t(p[0])),t0=Math.min(...ts),t1=Math.max(...ts);
  const vs=pts.map(p=>p[1]);let lo=Math.min(...vs),hi=Math.max(...vs);if(lo===hi){lo-=1;hi+=1}
  const x=d=>L+(t1===t0?0:(t(d)-t0)/(t1-t0))*(W-L-12),y=v=>H-28-(v-lo)/(hi-lo)*(H-48);
  const lines=series.map((s,i)=>`<polyline fill="none" stroke="${COL[i%3]}" stroke-width="2" points="${s.pts.map(p=>x(p[0])+','+y(p[1])).join(' ')}"/>`+(s.pts.length<=45?s.pts.map(p=>`<circle cx="${x(p[0])}" cy="${y(p[1])}" r="3" fill="${COL[i%3]}"><title>${p[0]}: ${fmt(p[1])}</title></circle>`).join(''):'')).join('');
  const ds=[...pts.map(p=>p[0])].sort();
  return `<div class=sc><svg viewBox="0 0 ${W} ${H}" style="width:100%;min-width:420px"><line x1="${L}" x2="${W-8}" y1="${y(hi)}" y2="${y(hi)}" stroke="var(--ln)"/><line x1="${L}" x2="${W-8}" y1="${y(lo)}" y2="${y(lo)}" stroke="var(--ln)"/>
  <text x="2" y="${y(hi)+4}">${fmt(hi)}</text><text x="2" y="${y(lo)+4}">${fmt(lo)}</text><text x="${L}" y="${H-8}">${ds[0]}</text><text x="${W-12}" y="${H-8}" text-anchor="end">${ds[ds.length-1]}</text>${lines}</svg></div>`+
  (series.length>1?'<p class=mut>'+series.map((s,i)=>`<span style="color:${COL[i%3]}">●</span> ${esc(s.name)}`).join(' &nbsp; ')+'</p>':'');
}
const itemRow=(it,r)=>`<a class=item href="#/item/${it.id}">${it.artwork_url?`<img src="${esc(it.artwork_url)}" alt="" loading=lazy>`:'<span class=ph></span>'}<div><b>${esc(it.title)}</b><br><span class=mut>${esc(it.artist||'')}</span></div><div style="flex:none;text-align:right"><b>${fmt(r?.metric_value)}</b> <span class=mut>${unit(it.platform)}</span><br><span class=mut>${r?delta(r):'Chưa có dữ liệu'}</span></div></a>`;

async function overview(){
  const [tot,items]=await Promise.all([sb.from('platform_totals').select('*'),sb.from('tracked_items').select('id,platform').eq('is_active',true).is('archived_at',null)]);
  if(tot.error)throw tot.error;const ids=new Set(items.data.map(i=>i.id)),T=Object.fromEntries(tot.data.map(r=>[r.platform,r]));
  const rows=(await all(()=>sb.from('item_daily_change').select('tracked_item_id,metric_type,metric_value,snapshot_date,delta,is_multi_day,collection_status').order('snapshot_date'))).filter(r=>ids.has(r.tracked_item_id));
  const {data:lo}=await sb.from('sync_logs').select('started_at').eq('kind','run').in('status',['success','partial']).order('id',{ascending:false}).limit(1);
  const stale=!lo?.length||Date.now()-Date.parse(lo[0].started_at)>30*36e5;
  const {data:runs}=await sb.from('sync_logs').select('*').eq('kind','run').order('id',{ascending:false}).limit(5);
  const {data:ms}=await sb.from('milestones').select('label,reached_at,tracked_items(title)').not('reached_at','is',null).order('reached_at',{ascending:false}).limit(5);
  const byM=m=>rows.filter(r=>r.metric_type===m);
  const growth=m=>{const rs=byM(m);if(!rs.length)return '—';const d=rs[rs.length-1].snapshot_date,l=rs.filter(r=>r.snapshot_date===d&&r.delta!=null);return l.length?`+${fmt(l.reduce((a,r)=>a+r.delta,0))} <span class=mut style="font-size:13px">(${d})</span>`:'—'};
  const series=m=>{const o={};byM(m).forEach(r=>o[r.snapshot_date]=(o[r.snapshot_date]||0)+r.metric_value);return Object.entries(o).sort()};
  app.innerHTML=`<h2>Tổng quan</h2>${stale?'<p class=err>⚠ Dữ liệu chưa được cập nhật trong hơn 30 giờ qua.</p>':''}<div class=grid>
  <div class=card><span class=mut>Tổng lượt phát SoundCloud (${T.soundcloud?.items||0} bài)</span><div class=big>${fmt(T.soundcloud?.total??0)}</div></div>
  <div class=card><span class=mut>Tổng lượt xem YouTube (${T.youtube?.items||0} video)</span><div class=big>${fmt(T.youtube?.total??0)}</div></div>
  <div class=card><span class=mut>Tổng số mục đang theo dõi</span><div class=big>${items.data.length}</div></div>
  <div class=card><span class=mut>Tăng gần nhất — SoundCloud</span><div class=big>${growth('plays')}</div></div>
  <div class=card><span class=mut>Tăng gần nhất — YouTube</span><div class=big>${growth('views')}</div></div></div>
  <p class=mut>Đây là tổng lượt phát/xem, không phải số người nghe duy nhất; SoundCloud và YouTube được tính riêng.</p>
  <h3>Biểu đồ tích luỹ</h3><div class=card><b>SoundCloud (tổng lượt phát)</b>${chart([{name:'SoundCloud',pts:series('plays')}])}</div><br>
  <div class=card><b>YouTube (tổng lượt xem)</b>${chart([{name:'YouTube',pts:series('views')}])}</div>
  <h3>Đồng bộ gần đây</h3><div class=sc><table>${(runs||[]).map(r=>`<tr><td>${new Date(r.started_at).toLocaleString('vi-VN')}</td><td class="${r.status==='success'?'ok':r.status==='running'?'':'err'}">${r.status}</td><td class=mut>${esc(r.message)}</td></tr>`).join('')||'<tr><td class=mut>Chưa có lần đồng bộ nào</td></tr>'}</table></div>
  <h3>Cột mốc mới nhất</h3>${(ms||[]).map(m=>`<p>🏆 <b>${esc(m.label)}</b> ${m.tracked_items?'— '+esc(m.tracked_items.title):''} <span class=mut>${new Date(m.reached_at).toLocaleDateString('vi-VN')}</span></p>`).join('')||'<p class=mut>Chưa có cột mốc nào đạt được.</p>'}`;
}
async function list(p){
  const {data:its,error}=await sb.from('tracked_items').select('*').eq('platform',p).eq('is_active',true).is('archived_at',null).order('title');if(error)throw error;
  const ids=its.map(i=>i.id),rows=ids.length?await all(()=>sb.from('item_daily_change').select('*').in('tracked_item_id',ids).order('snapshot_date')):[];
  const last={};rows.forEach(r=>last[r.tracked_item_id]=r);
  const v=i=>last[i.id]?.metric_value||0,sum=a=>fmt(a.reduce((s,i)=>s+v(i),0)),row=a=>[...a].sort((x,y)=>v(y)-v(x)).map(i=>itemRow(i,last[i.id])).join('');
  if(p==='soundcloud'){app.innerHTML=`<h2>SoundCloud <span class=mut style="font-size:15px">· ${its.length} bài · ${sum(its)} lượt phát</span></h2>`+(row(its)||'<p class=mut>Chưa có bài nào.</p>');return}
  const {data:er}=await sb.from('eras').select('*').order('sort_order',{ascending:false});
  const fc=its.filter(i=>i.category==='fancam'),pr=its.filter(i=>i.category!=='fancam');
  app.innerHTML=`<h2>YouTube</h2><h3>🎬 Fancam theo era</h3>`+((er||[]).map(e=>{const g=fc.filter(i=>i.era_id===e.id);return g.length?`<h4>${esc(e.name)} <span class=mut>· ${g.length} video · ${sum(g)} lượt xem</span></h4>`+row(g):''}).join('')||'<p class=mut>Chưa có fancam.</p>')+`<h3>📣 Video quảng cáo <span class=mut style="font-size:15px">· ${pr.length} video · ${sum(pr)} lượt xem</span></h3>`+(row(pr)||'<p class=mut>Chưa có video quảng cáo.</p>');
}
async function detail(id){
  const {data:it,error}=await sb.from('tracked_items').select('*').eq('id',id).maybeSingle();if(error)throw error;
  if(!it){app.innerHTML='<p>Không tìm thấy (có thể đã được lưu trữ). <a href="#/">Về trang chủ</a></p>';return}
  const rows=await all(()=>sb.from('item_daily_change').select('*').eq('tracked_item_id',id).order('snapshot_date'));
  const {data:ms}=await sb.from('milestones').select('*').or(`tracked_item_id.eq.${id},tracked_item_id.is.null`).order('threshold');
  const last=rows[rows.length-1],valid=[...rows].reverse().find(r=>r.collection_status!=='suspicious_decrease'),cur=last?.metric_value??0;
  const next=(ms||[]).filter(m=>m.threshold>cur)[0];
  app.innerHTML=`<p><a href="#/${it.platform}">← ${it.platform==='youtube'?'YouTube':'SoundCloud'}</a></p>
  <div class=item style="align-items:flex-start">${it.artwork_url?`<img src="${esc(it.artwork_url)}" alt="" style="width:120px;height:120px">`:'<span class=ph style="width:120px;height:120px"></span>'}<div><h2 style="margin:0">${esc(it.title)}</h2><span class=mut>${esc(it.artist||'')}</span><br><a href="${esc(it.external_url)}" target=_blank rel="noopener noreferrer">Mở trên ${it.platform==='youtube'?'YouTube':'SoundCloud'} ↗</a></div></div>
  <div class=grid><div class=card><span class=mut>Hiện tại (${unit(it.platform)})</span><div class=big>${fmt(last?.metric_value)}</div></div>
  <div class=card><span class=mut>Tăng so với snapshot hợp lệ trước</span><div class=big style="font-size:20px">${last?delta(last):'—'}</div></div>
  <div class=card><span class=mut>Snapshot hợp lệ gần nhất</span><div class=big style="font-size:20px">${valid?fmt(valid.metric_value):'—'}</div><span class=mut>${valid?.snapshot_date||''}</span></div></div>
  ${last?.collection_status==='suspicious_decrease'?'<p class=err>⚠ Bộ đếm giảm bất thường ở lần ghi gần nhất — chờ admin kiểm tra.</p>':''}
  <div class=card><b>Cột mốc tiếp theo</b>${next?`<p>${esc(next.label)}: ${fmt(next.threshold)} — còn ${fmt(next.threshold-cur)}</p><div class=bar><i style="width:${Math.min(100,cur/next.threshold*100).toFixed(1)}%"></i></div>`:'<p class=mut>Chưa đặt cột mốc tiếp theo.</p>'}</div><br>
  <div class=card><b>Lịch sử tích luỹ</b>${chart([{name:it.title,pts:rows.map(r=>[r.snapshot_date,r.metric_value])}])}</div><br>
  <button class=s id=ex>⬇ Xuất CSV lịch sử</button>`;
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
  if(!isAdm){app.innerHTML=`<h2>Đăng nhập quản trị</h2>${session?'<p class=err>Tài khoản này chưa được cấp quyền admin.</p><button class=s id=lo>Đăng xuất</button><br><br>':''}<form id=lg class=f><input name=e type=email placeholder=Email required><input name=p type=password placeholder="Mật khẩu" required><button>Đăng nhập</button></form>`;
    $('#lg').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target),{error}=await sb.auth.signInWithPassword({email:f.get('e'),password:f.get('p')});error?alert(error.message):route()};
    if($('#lo'))$('#lo').onclick=async()=>{await sb.auth.signOut();route()};return}
  const {data:allItems,error:itemsError}=await sb.from('tracked_items').select('*').order('created_at',{ascending:false});
  if(itemsError)throw itemsError;
  const {data:eras,error:erasError}=await sb.from('eras').select('*').order('sort_order',{ascending:false});
  if(erasError)throw erasError;
  const er=eras||[],allIts=allItems||[];
  const err=e=>{if(e){alert(e.message);return true}};
  const navLink=(href,label,active)=>`<a class="admin-link ${active?'active':''}" href="#/admin/${href}">${label}</a>`;
  const menu=`<div class="admin-shell"><aside class="admin-sidebar">
    <div class="admin-side-title">QUẢN TRỊ</div>
    ${navLink('dashboard','◫ Tổng quan',section==='dashboard')}
    <div class="admin-group">NỀN TẢNG</div>
    ${navLink('soundcloud','☁ SoundCloud',section==='soundcloud')}
    ${navLink('youtube/fancam','▶ YouTube · Fancam',section==='youtube'&&sub==='fancam')}
    ${navLink('youtube/promo','▶ YouTube · Video quảng cáo',section==='youtube'&&sub==='promo')}
    ${navLink('youtube/eras','▦ Quản lý Era',section==='youtube'&&sub==='eras')}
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
  const itemTable=(items)=>`<div class="sc"><table><thead><tr><th>Nội dung</th><th>Phân loại</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>${items.map(i=>`<tr><td><b>${esc(i.title)}</b><div class=mut>${esc(i.artist||'')}</div></td><td>${i.platform==='soundcloud'?'SoundCloud':i.category==='fancam'?'Fancam · '+esc(er.find(e=>e.id===i.era_id)?.name||'Chưa có era'):'Video quảng cáo'}</td><td>${i.archived_at?'<span class=mut>Đã lưu trữ</span>':'Đang theo dõi'}</td><td><button class=s data-edit="${i.id}">Sửa</button> ${i.archived_at?`<button data-restore="${i.id}">Khôi phục</button>`:`<button class=d data-archive="${i.id}">Lưu trữ</button>`}</td></tr>`).join('')||'<tr><td colspan=4 class=mut>Chưa có nội dung trong nhóm này.</td></tr>'}</tbody></table></div>`;
  const bindItemTable=(items,refresh)=>{
    P.onclick=async e=>{const b=e.target.closest('button');if(!b)return;const it=items.find(x=>x.id===(b.dataset.edit||b.dataset.archive||b.dataset.restore));if(!it)return;
      if(b.dataset.edit){const box=$('#edit-box');box.innerHTML=`<form id=edit-form class="card f"><label>Tên<input name=title value="${esc(it.title)}" required></label><label>Nghệ sĩ / kênh<input name=artist value="${esc(it.artist||'')}"></label>${it.platform==='youtube'?`<label>Loại<select name=category><option value=fancam ${it.category==='fancam'?'selected':''}>Fancam</option><option value=promo ${it.category!=='fancam'?'selected':''}>Video quảng cáo</option></select></label><label>Era<select name=era>${eraOpts(it.era_id)}</select></label>`:''}<button>Lưu thay đổi</button></form>`;box.scrollIntoView({behavior:'smooth'});$('#edit-form').onsubmit=async ev=>{ev.preventDefault();const f=ev.target,u={title:f.title.value.trim(),artist:f.artist.value.trim()||null};if(it.platform==='youtube'){u.category=f.category.value;u.era_id=u.category==='fancam'?f.era.value:null;if(u.category==='fancam'&&!u.era_id)return alert('Chọn era cho fancam.')}if(!err((await sb.from('tracked_items').update(u).eq('id',it.id)).error))adminPage(section,sub)};return}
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
      <div class=card><span class=mut>Đồng bộ gần nhất</span><div class=big style="font-size:19px">${last?new Date(last.started_at).toLocaleString('vi-VN'):'Chưa có'}</div><span class="${stale?'err':'ok'}">${last?last.status:'Chưa ghi nhận'}</span></div></div>
      ${stale?'<p class=err>⚠ Chưa có lần đồng bộ thành công gần đây (trong 30 giờ). Kiểm tra Cron, secrets và nhật ký.</p>':'<p class=ok>✓ Có lần đồng bộ thành công trong vòng 30 giờ.</p>'}
      <h3>Lịch sử đồng bộ</h3><div class=sc><table><tr><th>Thời gian</th><th>Trạng thái</th><th>Chi tiết</th></tr>${(runs.data||[]).map(r=>`<tr><td>${new Date(r.started_at).toLocaleString('vi-VN')}</td><td class="${r.status==='success'?'ok':r.status==='running'?'':'err'}">${esc(r.status)}</td><td>${esc(r.message||'')}</td></tr>`).join('')||'<tr><td colspan=3 class=mut>Chưa có lịch sử đồng bộ.</td></tr>'}</table></div>
      <p class=mut>Đồng bộ ngay sẽ lấy số liệu hiện tại từ API cho tất cả nội dung đang hoạt động. Không thể tái tạo lượt xem/lượt phát lịch sử của những ngày trước nếu ngày đó chưa từng được ghi Snapshot.</p>`;
    $('#sync-now').onclick=async()=>{const b=$('#sync-now'),out=$('#sync-result');b.disabled=true;b.textContent='Đang đồng bộ…';out.textContent='Đang gọi Edge Function daily-sync…';try{const r=await fetch(API+'/functions/v1/daily-sync',{method:'POST',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify({only_missing:false})});const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.message||j.error||`HTTP ${r.status}`);out.innerHTML=`<b>Hoàn tất:</b> ${fmt(j.ok||0)} thành công · ${fmt(j.failed||0)} lỗi · ${fmt(j.deferred||0)} chờ lượt sau.`;setTimeout(()=>adminPage('dashboard'),1000)}catch(e){out.innerHTML=`<span class=err>Đồng bộ thất bại: ${esc(e.message)}. Kiểm tra quyền admin, Edge Function và secrets.</span>`}finally{b.disabled=false;b.textContent='↻ Đồng bộ ngay'}};
  }

    if(section==='youtube'&&sub==='eras'){
    P.innerHTML=`<h3>Quản lý Era</h3><p class=mut>Quản lý các nhóm Era dùng để phân loại video Fancam.</p><div class=card><form id=era-form class=f><input name=name placeholder="Tên Era mới" required><button>Tạo Era</button></form>${er.map(e=>`<p><b>${esc(e.name)}</b> <span class=mut>(${allIts.filter(i=>i.era_id===e.id).length} video)</span> <button class=s data-rename="${e.id}">Đổi tên</button> ${allIts.some(i=>i.era_id===e.id)?'':`<button class=d data-delete-era="${e.id}">Xóa</button>`}</p>`).join('')||'<p class=mut>Chưa có Era.</p>'}</div>`;

    $('#era-form').onsubmit=async e=>{
      e.preventDefault();
      const name=e.target.name.value.trim();
      if(!err((await sb.from('eras').insert({
        name,
        sort_order:Math.max(0,...er.map(x=>x.sort_order))+1
      })).error))adminPage('youtube','eras')
    };

    P.onclick=async e=>{
      const b=e.target.closest('button');
      if(!b)return;
      if(b.dataset.rename){
        const old=er.find(x=>x.id===b.dataset.rename);
        const name=prompt('Tên Era mới:',old.name);
        if(name?.trim()&&!err((await sb.from('eras').update({name:name.trim()}).eq('id',old.id)).error))adminPage('youtube','eras')
      }
      if(b.dataset.deleteEra&&await ask('Xóa Era đang trống?'))
        if(!err((await sb.from('eras').delete().eq('id',b.dataset.deleteEra)).error))adminPage('youtube','eras')
    };

    return; // THÊM DÒNG NÀY
  }

  if(section==='soundcloud'||section==='youtube'){
    const p=section==='soundcloud'?'soundcloud':'youtube';
    const cat=section==='youtube'?sub:'all';
    const items=allIts.filter(i=>i.platform===p&&(cat==='all'||i.category===cat));
    const title=p==='soundcloud'?'SoundCloud':cat==='fancam'?'YouTube · Fancam':'YouTube · Video quảng cáo';
    const sumLabel=p==='youtube'?'lượt xem':'lượt phát';
    const active=items.filter(i=>!i.archived_at);
    P.innerHTML=`<div class=admin-page-heading><div><h3>${title}</h3><p class=mut>${active.length} nội dung đang theo dõi · ${items.filter(i=>i.archived_at).length} đã lưu trữ</p></div></div>
      <div class=card><b>＋ Thêm link mới</b><p class=mut>Dán một hoặc nhiều link, mỗi dòng một link. Hệ thống tự lấy tiêu đề, ảnh và số liệu hiện tại khi thêm; các lần sau được cập nhật bởi lịch đồng bộ.</p>
      <form id=add-form class=f style="flex-direction:column"><textarea name=urls rows=3 required placeholder="${p==='youtube'?'https://www.youtube.com/watch?v=…':'https://soundcloud.com/artist/track'}"></textarea>
      ${p==='youtube'?`<div class=f><label>Phân loại<select name=category><option value="${cat==='promo'?'promo':'fancam'}">${cat==='promo'?'Video quảng cáo':'Fancam'}</option></select></label>${cat==='fancam'?`<label>Era<select name=era>${eraOpts('')}<option value="__new">＋ Tạo era mới…</option></select></label><label id=new-era-wrap style="display:none">Tên era mới<input name=newera></label>`:''}<button>Thêm và bắt đầu theo dõi</button></div>`:`<button>Thêm và bắt đầu theo dõi</button>`}
      </form><div id=add-result></div></div><div id=edit-box></div><h3>Danh sách nội dung</h3>${itemTable(items)}`;
    const form=$('#add-form');
    if(form.era){form.era.onchange=()=>{$('#new-era-wrap').style.display=form.era.value==='__new'?'flex':'none'}}
    form.onsubmit=async e=>{e.preventDefault();const urls=form.urls.value.split('\n').map(x=>x.trim()).filter(Boolean);let eraId=form.era?.value||null;
      const needsEra=p==='youtube'&&cat==='fancam'&&urls.some(u=>/youtu/i.test(u));
      if(needsEra&&eraId==='__new'){const name=form.newera.value.trim();if(!name)return alert('Nhập tên era mới.');const {data,error}=await sb.from('eras').insert({name,sort_order:Math.max(0,...er.map(x=>x.sort_order))+1}).select().single();if(err(error))return;eraId=data.id}
      const out=$('#add-result');out.textContent='Đang xử lý từng link…';const results=[];
      for(const url of urls){try{const r=await fetch(API+'/functions/v1/add-item',{method:'POST',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify({url,category:cat==='all'?'promo':cat,era_id:needsEra?eraId:null})});const j=await r.json();results.push(r.ok?`✓ ${esc(j.item.title)} — ${fmt(j.count)} ${sumLabel}${j.warning?' (sẽ được bổ sung khi đồng bộ)':''}`:`<span class=err>✕ ${esc(url)}: ${esc(j.error||r.status)}</span>`)}catch(x){results.push(`<span class=err>✕ ${esc(url)}: ${esc(x.message)}</span>`)}}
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
    P.innerHTML=`<h3>Cột mốc</h3><form id=fm class=f><select name=item><option value="">Tất cả (toàn cục)</option>${opts()}</select><input name=label placeholder="Tên cột mốc, ví dụ: 1 triệu" required><input type=number min=1 name=th placeholder="Ngưỡng" required><button>Thêm cột mốc</button></form><div class=sc><table>${(ms||[]).map(m=>`<tr><td>${esc(m.label)}</td><td>${fmt(m.threshold)}</td><td>${esc(m.tracked_items?.title||'Toàn cục')}</td><td>${m.reached_at?'✓ '+new Date(m.reached_at).toLocaleDateString('vi-VN'):'Chưa đạt'}</td><td><button class=d data-delete-ms="${m.id}">Xóa</button></td></tr>`).join('')}</table></div>`;
    $('#fm').onsubmit=async e=>{e.preventDefault();const f=e.target;if(!err((await sb.from('milestones').insert({tracked_item_id:f.item.value||null,label:f.label.value,threshold:+f.th.value})).error))adminPage('system','milestones')};
    P.onclick=async e=>{const b=e.target.closest('[data-delete-ms]');if(b&&await ask('Xóa cột mốc này?')&&!err((await sb.from('milestones').delete().eq('id',b.dataset.deleteMs)).error))adminPage('system','milestones')};
  }

  if(section==='system'&&sub==='sync'){
    const {data:lg,error}=await sb.from('sync_logs').select('*,tracked_items(title,platform)').order('id',{ascending:false}).limit(100);if(error)throw error;
    P.innerHTML=`<div class=admin-page-heading><div><h3>Đồng bộ & nhật ký</h3><p class=mut>Theo dõi từng lượt chạy và từng nội dung.</p></div><button id=sy>↻ Đồng bộ ngay</button></div><p id=sr class=notice>Đồng bộ tự động dự kiến lúc 00:05; job bù chạy định kỳ. Trạng thái thực tế cần căn cứ nhật ký bên dưới.</p><div class=sc><table><tr><th>Thời gian</th><th>Loại</th><th>Nền tảng / nội dung</th><th>Trạng thái</th><th>Chi tiết</th></tr>${(lg||[]).map(l=>`<tr><td>${l.started_at?new Date(l.started_at).toLocaleString('vi-VN'):'—'}</td><td>${l.kind==='run'?'Tổng kết':'Từng mục'}</td><td>${esc(l.tracked_items?.platform||'')} ${esc(l.tracked_items?.title||'')}</td><td class="${l.status==='success'?'ok':l.status==='failed'?'err':''}">${esc(l.status)}</td><td class=mut>${esc(l.message||'')}</td></tr>`).join('')||'<tr><td colspan=5 class=mut>Chưa có nhật ký.</td></tr>'}</table></div>`;
    $('#sy').onclick=async()=>{const b=$('#sy'),out=$('#sr');b.disabled=true;b.textContent='Đang đồng bộ…';out.textContent='Đang gọi daily-sync…';try{const r=await fetch(API+'/functions/v1/daily-sync',{method:'POST',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify({only_missing:false})});const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.message||j.error||`HTTP ${r.status}`);out.textContent=`Hoàn tất: ${j.ok||0} thành công, ${j.failed||0} lỗi, ${j.deferred||0} chờ lượt sau.`;setTimeout(()=>adminPage('system','sync'),1200)}catch(e){out.innerHTML=`<span class=err>Lỗi: ${esc(e.message)}</span>`}finally{b.disabled=false;b.textContent='↻ Đồng bộ ngay'}};
  }

  if(section==='system'&&sub==='settings'){
    const {data:st,error}=await sb.from('site_settings').select('*');if(error)throw error;const g=k=>st?.find(s=>s.key===k)?.value||'';
    P.innerHTML=`<h3>Cài đặt website</h3><form id=ff class=f style="flex-direction:column;max-width:480px"><label>Tên website<input name=site_title value="${esc(g('site_title'))}"></label><label>Mô tả ngắn<input name=site_description value="${esc(g('site_description'))}"></label><button>Lưu cài đặt</button></form>`;
    $('#ff').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);if(!err((await sb.from('site_settings').upsert(['site_title','site_description'].map(k=>({key:k,value:f.get(k),is_public:true})))).error)){alert('Đã lưu.');applySettings()}};
  }
}
async function applySettings(){const {data}=await sb.from('site_settings').select('*').eq('key','site_title').maybeSingle();if(data?.value){$('#ttl').textContent=data.value;document.title=data.value}}
async function route(){
  const parts=location.hash.slice(2).split('/');
  const [a,b,c]=parts;
  $('#nav').innerHTML=[['','Tổng quan'],['soundcloud','SoundCloud'],['youtube','YouTube']].map(([h,n])=>`<a href="#/${h}" class="${(a||'')===h?'on':''}">${n}</a>`).join('')+(a==='admin'?'':'');
  try{if(!a)await overview();else if(a==='soundcloud'||a==='youtube')await list(a);else if(a==='item')await detail(b);else if(a==='admin')await adminPage(b||'dashboard',c||'');else app.innerHTML='<p>Không tìm thấy trang.</p>'}
  catch(e){app.innerHTML=`<p class=err>Lỗi tải dữ liệu: ${esc(e.message)}. Kiểm tra biến môi trường SUPABASE_URL / SUPABASE_ANON_KEY trên Netlify và các migration.</p>`}
}
addEventListener('hashchange',route);applySettings();route();

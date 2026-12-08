// PROGRAM production social features. Loaded after the existing prototype script.
(function () {
  if (!window.PROGRAM_DB) return;
  const db = window.PROGRAM_DB;
  const remote = window.PROGRAM_REMOTE;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const $ = s => document.querySelector(s);
  const toast = m => window.toast ? window.toast(m) : alert(m);
  const user = async () => { const {data:{user},error}=await db.auth.getUser(); if(error)throw error; if(!user)throw new Error('Sign in first.'); return user; };
  const fail = e => toast(e?.message || 'Something went wrong.');
  const state = { people:[], dmPeers:[], dmRows:[], activePeer:null, admin:false, reports:[] };
  const avatar = p => p.avatar_url ? `<img src="${esc(p.avatar_url)}" alt="" style="width:42px;height:42px;border-radius:50%;object-fit:cover">` : `<span class="av">${esc((p.display_name||'P').slice(0,1).toUpperCase())}</span>`;
  const card = p => `<article class="card"><div class="bd"><div class="row">${avatar(p)}<div><b>${esc(p.display_name||'PROGRAM member')}</b><div class="m">${esc(p.city||'')}${p.college?' · '+esc(p.college):''}</div></div></div><p>${esc(p.bio||'')}</p><div class="tags">${(p.interests||[]).map(x=>`<span class="tag">${esc(x)}</span>`).join('')}</div><div class="ft"><button class="btn s" data-next="follow" data-id="${p.id}">Follow</button><button class="btn p s" data-next="dm" data-id="${p.id}">Message</button><button class="btn s" data-next="reportuser" data-id="${p.id}">Report</button></div></div></article>`;
  async function loadPeople(q='') {
    const me=await user(); let query=db.from('profiles').select('id,display_name,username,bio,city,college,avatar_url,interests').neq('id',me.id).order('display_name').limit(100);
    if(q.trim()) query=query.or(`display_name.ilike.%${q.trim()}%,username.ilike.%${q.trim()}%,city.ilike.%${q.trim()}%,college.ilike.%${q.trim()}%`);
    const {data,error}=await query; if(error)throw error;
    const {data:blocks,error:be}=await db.from('user_blocks').select('blocked_id').eq('blocker_id',me.id); if(be)throw be;
    const {data:blockedBy,error:bb}=await db.from('user_blocks').select('blocker_id').eq('blocked_id',me.id); if(bb)throw bb;
    const hidden=new Set([...(blocks||[]).map(x=>x.blocked_id),...(blockedBy||[]).map(x=>x.blocker_id)]);
    state.people=(data||[]).filter(p=>!hidden.has(p.id));
    const ids=state.people.map(p=>p.id); const {data:follows,error:fe}=ids.length?await db.from('user_follows').select('followed_id').eq('follower_id',me.id).in('followed_id',ids):{data:[],error:null}; if(fe)throw fe;
    const followed=new Set((follows||[]).map(x=>x.followed_id));
    const qel=$('#people-search');
    $('#people-results').innerHTML=state.people.length?state.people.map(p=>card(p).replace('data-next="follow"','data-next="follow"').replace('>Follow</button>',`>${followed.has(p.id)?'Following':'Follow'}</button>`)).join(''):'<div class="empty"><h3>No people found</h3><p>Try a different name, city, college or interest.</p></div>';
  }
  async function follow(id) {
    const me=await user(); const {data,error}=await db.from('user_follows').select('followed_id').eq('follower_id',me.id).eq('followed_id',id).maybeSingle(); if(error)throw error;
    const result=data?await db.from('user_follows').delete().eq('follower_id',me.id).eq('followed_id',id):await db.from('user_follows').insert({follower_id:me.id,followed_id:id}); if(result.error)throw result.error;
    toast(data?'Unfollowed':'Following'); await loadPeople($('#people-search')?.value||'');
  }
  async function openDm(peerId) {
    const me=await user(); if(peerId===me.id)throw new Error('You cannot message yourself.');
    const {data:peer,error:pe}=await db.from('profiles').select('id,display_name,avatar_url').eq('id',peerId).single(); if(pe)throw pe;
    const {data:blocks,error:be}=await db.from('user_blocks').select('blocker_id,blocked_id').or(`and(blocker_id.eq.${me.id},blocked_id.eq.${peerId}),and(blocker_id.eq.${peerId},blocked_id.eq.${me.id})`); if(be)throw be; if(blocks?.length)throw new Error('Messaging is unavailable because one of you has blocked the other.');
    state.activePeer=peer; await loadDm(); location.hash='#/dm/'+peerId;
  }
  async function loadDm() {
    if(!state.activePeer)return; const me=await user(),peer=state.activePeer;
    const {data,error}=await db.from('direct_messages').select('id,sender_id,recipient_id,body,created_at').or(`and(sender_id.eq.${me.id},recipient_id.eq.${peer.id}),and(sender_id.eq.${peer.id},recipient_id.eq.${me.id})`).order('created_at',{ascending:true}).limit(300); if(error)throw error;
    state.dmRows=data||[]; renderDm();
  }
  function renderDm() {
    if(!state.activePeer)return; const me=remote.user?.id;
    $('#dm-title').textContent=state.activePeer.display_name||'Conversation';
    $('#dm-log').innerHTML=state.dmRows.map(m=>`<div class="b ${m.sender_id===me?'me':''}">${esc(m.body)}<small>${new Date(m.created_at).toLocaleString()}</small></div>`).join('')||'<p class="m">Say hello and make a plan.</p>';
    $('#dm-log').scrollTop=$('#dm-log').scrollHeight;
  }
  async function sendDm() {
    const body=$('#dm-input').value.trim(); if(!body)return; if(body.length>4000)throw new Error('Message is too long.');
    const me=await user(); const {error}=await db.from('direct_messages').insert({sender_id:me.id,recipient_id:state.activePeer.id,body}); if(error)throw error;
    $('#dm-input').value=''; await loadDm();
  }
  async function loadInbox() {
    const me=await user();
    const {data,error}=await db.from('direct_messages').select('sender_id,recipient_id,body,created_at').or(`sender_id.eq.${me.id},recipient_id.eq.${me.id}`).order('created_at',{ascending:false}).limit(300); if(error)throw error;
    const last=new Map(); for(const m of data||[]){const id=m.sender_id===me.id?m.recipient_id:m.sender_id;if(!last.has(id))last.set(id,m)}
    const ids=[...last.keys()]; const {data:profiles,error:pe}=ids.length?await db.from('profiles').select('id,display_name,avatar_url').in('id',ids):{data:[],error:null}; if(pe)throw pe;
    const pm=new Map((profiles||[]).map(p=>[p.id,p]));
    $('#inbox-list').innerHTML=ids.length?ids.map(id=>{const m=last.get(id),p=pm.get(id)||{id,display_name:'PROGRAM member'};return `<button class="row" style="width:100%;padding:14px;border:0;border-bottom:1px solid var(--bd);background:transparent;text-align:left" data-next="dm" data-id="${id}">${avatar(p)}<span style="flex:1"><b>${esc(p.display_name)}</b><div class="m">${esc(m.body.slice(0,90))}</div></span><small class="m">${new Date(m.created_at).toLocaleDateString()}</small></button>`}).join(''):'<div class="empty"><h3>No conversations yet</h3><p>Discover someone and send the first message.</p><a class="btn p" href="#/people">Find people</a></div>';
  }
  async function loadReports() {
    const me=await user(); const {data:profile,error:pr}=await db.from('profiles').select('role').eq('id',me.id).single(); if(pr)throw pr;
    if(!['admin','moderator'].includes(profile.role))throw new Error('Admin/moderator access required.'); state.admin=true; state.role=profile.role;
    const {data,error}=await db.from('user_reports').select('*, reporter:profiles!user_reports_reporter_id_fkey(display_name), reported:profiles!user_reports_reported_user_id_fkey(display_name)').order('created_at',{ascending:false}).limit(200); if(error)throw error; state.reports=data||[]; renderReports();
  }
  function renderReports() {
    $('#report-list').innerHTML=state.reports.length?state.reports.map(r=>`<article class="box" style="margin:12px 0"><div class="row" style="justify-content:space-between"><b>${esc(r.reason.replaceAll('_',' '))}</b><span class="tag">${esc(r.status)}</span></div><p>${esc(r.details||'No additional details')}</p><p class="m">Reported by ${esc(r.reporter?.display_name||'User')} · ${new Date(r.created_at).toLocaleString()}</p><p class="m">Target: ${r.reported_user_id?'User '+esc(r.reported?.display_name||r.reported_user_id):r.trip_id?'Trip '+esc(r.trip_id):r.community_id?'Community '+esc(r.community_id):'Post '+esc(r.post_id)}</p>${state.role==='admin'?`<div class="row"><button class="btn s" data-next="reportstatus" data-id="${r.id}|reviewing">Reviewing</button><button class="btn s p" data-next="reportstatus" data-id="${r.id}|resolved">Resolve</button><button class="btn s" data-next="reportstatus" data-id="${r.id}|dismissed">Dismiss</button></div>`:'<p class="m">Moderator view · read-only</p>'}</article>`).join(''):'<div class="empty"><h3>All clear</h3><p>No reports in the moderation queue.</p></div>';
  }
  async function setReportStatus(value) {
    const [id,status]=value.split('|'); if(!['reviewing','resolved','dismissed'].includes(status))return;
    const me=await user(); const {data:p,error:pe}=await db.from('profiles').select('role').eq('id',me.id).single(); if(pe)throw pe; if(p.role!=='admin')throw new Error('Only admins can update report status.');
    const {error}=await db.from('user_reports').update({status}).eq('id',id); if(error)throw error; await loadReports(); toast('Report updated.');
  }
  async function resetPassword() {
    const email=$('#recovery-email').value.trim(); if(!/^\S+@\S+\.\S+$/.test(email))throw new Error('Enter a valid email address.');
    const {error}=await db.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname}); if(error)throw error; toast('Password reset email sent. Check your inbox.');
  }
  async function updatePassword() {
    const password=$('#new-password').value; if(password.length<10)throw new Error('Use at least 10 characters.');
    const {error}=await db.auth.updateUser({password}); if(error)throw error; toast('Password updated.'); location.hash='#/profile';
  }
  function pageShell(title,body){return `<div class="w"><div class="hd"><h1>${title}</h1></div>${body}</div>`}
  function peoplePage(){return pageShell('Find your kind of people.',`<p class="sub">Real PROGRAM members, ranked by shared interests. Search by name, city or college.</p><div class="fil"><input id="people-search" placeholder="Search people, city, college" aria-label="Search people"><button class="btn p" id="people-search-btn">Search</button></div><div id="people-results" class="grid"><div class="empty">Loading members…</div></div>`)}
  function inboxPage(){return pageShell('Your conversations',`<div id="inbox-list" class="box">Loading inbox…</div>`)}
  function dmPage(){return pageShell('Direct message',`<div class="box"><div class="row"><b id="dm-title">Conversation</b><span class="sp"></span><a href="#/inbox" class="btn s">All messages</a></div><div id="dm-log" class="log" style="height:52vh;overflow:auto;padding:16px"></div><form id="dm-form" class="row"><input id="dm-input" maxlength="4000" placeholder="Write a message…" required><button class="btn p">Send</button></form></div>`)}
  function adminPage(){return pageShell('Moderation dashboard',`<p class="sub">Private report queue. Only authorised moderators and admins can view reports; only admins can change status.</p><div id="report-list">Checking access…</div>`)}
  function recoveryPage(){return pageShell('Reset your password',`<div class="box" style="max-width:480px"><label>Email address</label><input id="recovery-email" type="email" autocomplete="email" placeholder="you@example.com"><button class="btn p" id="recovery-send" style="margin-top:12px">Send reset link</button></div>`)}
  function resetPage(){return pageShell('Choose a new password',`<div class="box" style="max-width:480px"><label>New password</label><input id="new-password" type="password" autocomplete="new-password" minlength="10"><button class="btn p" id="password-save" style="margin-top:12px">Update password</button></div>`)}
  const originalRender=window.render;
  window.render=function(){const h=location.hash.replace(/^#\/?/,'').split('/'),pg=h[0]||'home'; if(pg==='people')$('#app').innerHTML=peoplePage(); else if(pg==='inbox'||pg==='messages')$('#app').innerHTML=inboxPage(); else if(pg==='dm')$('#app').innerHTML=dmPage(); else if(pg==='admin')$('#app').innerHTML=adminPage(); else if(pg==='forgot-password')$('#app').innerHTML=recoveryPage(); else if(pg==='reset-password')$('#app').innerHTML=resetPage(); else return originalRender(); $('#lk').innerHTML=[['explore','Explore'],['people','Find people'],['communities','Communities'],['inbox','Inbox']].map(([k,v])=>`<a href="#/${k}" class="${pg===k?'on':''}">${v}</a>`).join(''); $('#nr').innerHTML=`<a class="btn" href="#/profile">Profile</a><a class="btn p" href="#/login">Account</a>`; $('#pn').innerHTML=''; $('#bn').innerHTML='';
    if(pg==='people')loadPeople().catch(fail); if(pg==='inbox'||pg==='messages')loadInbox().catch(fail); if(pg==='dm'){const id=h[1]; if(state.activePeer?.id===id)loadDm().catch(fail); else db.from('profiles').select('id,display_name,avatar_url').eq('id',id).single().then(({data,error})=>{if(error)throw error;state.activePeer=data;return loadDm()}).catch(fail)} if(pg==='admin')loadReports().catch(fail);
  };
  document.addEventListener('click',e=>{const b=e.target.closest('[data-next]');if(!b)return;const a=b.dataset.next,id=b.dataset.id; (async()=>{if(a==='follow')await follow(id);if(a==='dm')await openDm(id);if(a==='reportuser'){const reason=prompt('Reason: harassment, spam, fake_profile, unsafe_plan, inappropriate_content, other','other');if(!reason)return;const allowed=['harassment','spam','fake_profile','unsafe_plan','inappropriate_content','other'];if(!allowed.includes(reason))throw new Error('Invalid report reason.');const me=await user();const {error}=await db.from('user_reports').insert({reporter_id:me.id,reported_user_id:id,reason,details:''});if(error)throw error;toast('Report submitted.')}if(a==='reportstatus')await setReportStatus(id)})().catch(fail)});
  document.addEventListener('submit',e=>{if(e.target.id==='dm-form'){e.preventDefault();sendDm().catch(fail)}});
  document.addEventListener('click',e=>{if(e.target.id==='people-search-btn')loadPeople($('#people-search').value).catch(fail);if(e.target.id==='recovery-send')resetPassword().catch(fail);if(e.target.id==='password-save')updatePassword().catch(fail)});
  document.addEventListener('keydown',e=>{if(e.target.id==='people-search'&&e.key==='Enter')loadPeople(e.target.value).catch(fail)});
  let dmChannel=null;
  db.auth.onAuthStateChange((event,session)=>{if(event==='PASSWORD_RECOVERY'){location.hash='#/reset-password';return;}if(dmChannel){db.removeChannel(dmChannel);dmChannel=null;}if(session?.user){const id=session.user.id;dmChannel=db.channel('program-dm-'+id).on('postgres_changes',{event:'INSERT',schema:'public',table:'direct_messages',filter:`recipient_id=eq.${id}`},payload=>{if(state.activePeer&&(payload.new.sender_id===state.activePeer.id||payload.new.recipient_id===state.activePeer.id))loadDm().catch(fail);if(location.hash.startsWith('#/inbox'))loadInbox().catch(fail)}).subscribe();}});
  window.PROGRAM_NEXT=state;
})();

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Send, Hash, LogOut, ShieldCheck, Crown, Users, Search, Plus, Trash2, Reply, Pencil, Check, X, MessageCircle, Settings, Radio, Smile, Ban, BadgeCheck } from 'lucide-react';
import { supabase } from './supabase';
import './style.css';

function App() {
  const [session, setSession] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [isSignup, setIsSignup] = useState(false);
  const [profile, setProfile] = useState(null);
  const [profiles, setProfiles] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [room, setRoom] = useState(null);
  const [messages, setMessages] = useState([]);
  const [presence, setPresence] = useState([]);
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [adminSearch, setAdminSearch] = useState('');
  const [reply, setReply] = useState(null);
  const [editing, setEditing] = useState(null);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [panel, setPanel] = useState('chat');
  const endRef = useRef(null);
  const channelRef = useRef(null);
  const presenceTimer = useRef(null);
  const isAdmin = profile && profile.role === 'admin';
  const isStaff = profile && (profile.role === 'admin' || profile.role === 'moderator');

  useEffect(() => {
    if (!supabase) { setNotice('اتصال Supabase تنظیم نشده است.'); return; }
    supabase.auth.getSession().then(({ data, error }) => {
      if (error) setNotice(error.message);
      setSession(data ? data.session : null);
    });
    const listener = supabase.auth.onAuthStateChange((event, current) => setSession(current));
    return () => listener.data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session || !supabase) return;
    let active = true;
    async function boot() {
      const p = await supabase.from('profiles').select('*').eq('id', session.user.id).maybeSingle();
      if (p.error) setNotice(p.error.message);
      if (active) {
        setProfile(p.data || null);
        if (p.data) setUsername(p.data.username || '');
        if (p.data && p.data.is_banned) {
          setNotice('دسترسی این حساب توسط مدیریت مسدود شده است.');
          await supabase.auth.signOut();
          return;
        }
      }
      const r = await supabase.from('chat_rooms').select('*').order('created_at', { ascending: true });
      if (r.error) setNotice(r.error.message);
      if (!active) return;
      const vipActive = !!(p.data && p.data.vip_until && new Date(p.data.vip_until).getTime() > Date.now());
      const canEnterVip = !!(p.data && (p.data.role === 'admin' || vipActive));
      const availableRooms = (r.data || []).filter(x => x.is_public === true || (x.slug === 'vip-lounge' && canEnterVip));
      setRooms(availableRooms);
      setRoom(current => current && availableRooms.some(x => x.id === current.id) ? current : (availableRooms[0] || null));
      const list = await supabase.from('profiles').select('id,username,role,is_verified,vip_until,is_banned,created_at').order('created_at', { ascending: false }).limit(200);
      if (!list.error && active) setProfiles(list.data || []);
    }
    boot();
    const profileChannel = supabase.channel('nexor-profiles-live').on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, async () => {
      const list = await supabase.from('profiles').select('id,username,role,is_verified,vip_until,is_banned,created_at').order('created_at', { ascending: false }).limit(200);
      if (!list.error) setProfiles(list.data || []);
      const me = await supabase.from('profiles').select('*').eq('id', session.user.id).maybeSingle();
      if (!me.error) setProfile(me.data);
    }).subscribe();
    return () => { active = false; supabase.removeChannel(profileChannel); };
  }, [session]);

  useEffect(() => {
    if (!session || !room || !supabase) return;
    let active = true;
    async function load() {
      const result = await supabase.from('messages').select('*').eq('room_id', room.id).is('deleted_at', null).order('created_at', { ascending: true }).limit(250);
      if (result.error) { setNotice(result.error.message); return; }
      const rows = result.data || [];
      const ids = Array.from(new Set(rows.map(m => m.user_id).filter(Boolean)));
      let map = {};
      if (ids.length) {
        const people = await supabase.from('profiles').select('id,username,role,is_verified,vip_until').in('id', ids);
        if (!people.error) (people.data || []).forEach(p => map[p.id] = p);
      }
      if (active) setMessages(rows.map(m => Object.assign({}, m, { profile: map[m.user_id] || null })));
    }
    load();
    if (channelRef.current) supabase.removeChannel(channelRef.current);
    channelRef.current = supabase.channel('nexor-room-' + room.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages', filter: 'room_id=eq.' + room.id }, async payload => {
        if (payload.eventType === 'DELETE' || (payload.new && payload.new.deleted_at)) {
          setMessages(current => current.filter(m => m.id !== (payload.old.id || payload.new.id)));
          return;
        }
        const msg = payload.new;
        if (!msg || !msg.id) return;
        const pr = await supabase.from('profiles').select('id,username,role,is_verified,vip_until').eq('id', msg.user_id).maybeSingle();
        const item = Object.assign({}, msg, { profile: pr.data || null });
        setMessages(current => {
          const index = current.findIndex(m => m.id === item.id);
          if (index >= 0) return current.map(m => m.id === item.id ? item : m);
          return current.concat([item]).sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
        });
      }).subscribe();
    return () => { active = false; if (channelRef.current) { supabase.removeChannel(channelRef.current); channelRef.current = null; } };
  }, [session, room]);

  useEffect(() => {
    if (!session || !room || !supabase) return;
    let active = true;
    async function heartbeat() {
      await supabase.from('online_presence').upsert({ user_id: session.user.id, room_id: room.id, last_seen: new Date().toISOString(), is_online: true });
      const result = await supabase.from('online_presence').select('user_id,room_id,last_seen,is_online').eq('is_online', true).gte('last_seen', new Date(Date.now() - 120000).toISOString());
      if (active && !result.error) {
        const ids = (result.data || []).map(x => x.user_id);
        const people = ids.length ? await supabase.from('profiles').select('id,username,role,is_verified,vip_until').in('id', ids) : { data: [] };
        const map = {};
        (people.data || []).forEach(p => map[p.id] = p);
        setPresence((result.data || []).map(x => Object.assign({}, x, { profile: map[x.user_id] || null })));
      }
    }
    heartbeat();
    presenceTimer.current = window.setInterval(heartbeat, 30000);
    return () => {
      active = false;
      if (presenceTimer.current) window.clearInterval(presenceTimer.current);
      supabase.from('online_presence').update({ is_online: false, last_seen: new Date().toISOString() }).eq('user_id', session.user.id);
    };
  }, [session, room]);

  useEffect(() => { if (endRef.current) endRef.current.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  async function authenticate() {
    setNotice('');
    if (!email.trim() || !password || (isSignup && username.trim().length < 3)) {
      setNotice(isSignup ? 'نام کاربری حداقل ۳ حرف، ایمیل و رمز عبور را وارد کن.' : 'ایمیل و رمز عبور را وارد کن.');
      return;
    }
    setBusy(true);
    try {
      const result = isSignup
        ? await supabase.auth.signUp({ email: email.trim(), password, options: { data: { username: username.trim() } } })
        : await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (result.error) setNotice(result.error.message);
      else if (isSignup && !result.data.session) setNotice('حساب ساخته شد؛ اگر ورود خودکار انجام نشد، گزینه Confirm email را در تنظیمات Supabase خاموش کن و سپس وارد شو.');
      else setNotice(isSignup ? 'ثبت‌نام موفق بود؛ خوش آمدی!' : 'ورود موفق بود.');
    } catch (e) { setNotice('خطای اتصال: ' + (e.message || String(e))); }
    setBusy(false);
  }

  async function sendMessage() {
    if (!text.trim() || !session || !room || busy) return;
    const body = text.trim();
    setBusy(true);
    const result = editing
      ? await supabase.from('messages').update({ body: body, edited_at: new Date().toISOString() }).eq('id', editing.id)
      : await supabase.from('messages').insert({ room_id: room.id, user_id: session.user.id, body: body, reply_to: reply ? reply.id : null });
    if (result.error) { setNotice(result.error.message); }
    else { setText(''); setReply(null); setEditing(null); setNotice(''); }
    setBusy(false);
  }

  async function removeMessage(m) {
    if (!window.confirm('این پیام حذف شود؟')) return;
    const result = await supabase.from('messages').update({ deleted_at: new Date().toISOString() }).eq('id', m.id);
    if (result.error) setNotice(result.error.message);
    else setMessages(current => current.filter(x => x.id !== m.id));
  }

  async function moderate(person, action) {
    if (!isAdmin || person.id === session.user.id) {
      setNotice('این عملیات فقط برای مالک و روی حساب‌های دیگر مجاز است.');
      return;
    }
    let patch = {};
    if (action === 'verify') patch.is_verified = !person.is_verified;
    if (action === 'ban') patch.is_banned = !person.is_banned;
    if (action === 'vip_grant') {
      const currentExpiry = person.vip_until ? new Date(person.vip_until).getTime() : 0;
      patch.vip_until = new Date(Math.max(Date.now(), currentExpiry) + 30 * 86400000).toISOString();
    }
    if (action === 'vip_revoke') patch.vip_until = null;
    if (action === 'mod') patch.role = person.role === 'moderator' ? 'member' : 'moderator';
    if (!Object.keys(patch).length) return;
    setBusy(true);
    setNotice('در حال ذخیره تغییرات مدیریت…');
    try {
      // SELECT after UPDATE verifies the RLS policy actually allowed the profile change.
      const result = await supabase.from('profiles').update(patch).eq('id', person.id)
        .select('id,username,role,is_verified,vip_until,is_banned').maybeSingle();
      if (result.error) {
        setNotice('تغییر ذخیره نشد؛ دسترسی مدیریت یا سیاست RLS را بررسی کن: ' + result.error.message);
        return;
      }
      if (!result.data) {
        setNotice('هیچ پروفایلی تغییر نکرد. مالکیت اکانت یا سیاست RLS اجازه این عملیات را نداده.');
        return;
      }
      const auditAction = action === 'vip_grant' ? 'vip_grant' : action === 'vip_revoke' ? 'vip_revoke' : action === 'verify' ? 'verify' : action === 'ban' ? (patch.is_banned ? 'ban' : 'unban') : 'role_change';
      const audit = await supabase.from('moderation_actions').insert({
        target_user: person.id, moderator_id: session.user.id,
        action: auditAction, details: Object.assign({ operation: action }, patch)
      });
      setProfiles(current => current.map(p => p.id === person.id ? Object.assign({}, p, result.data) : p));
      if (profile && profile.id === person.id) setProfile(result.data);
      if (audit.error) setNotice('تغییر کاربر ذخیره شد، اما گزارش مدیریت ثبت نشد: ' + audit.error.message);
      else setNotice(action === 'vip_grant' ? 'کارت VIP برای ۳۰ روز اعطا/تمدید شد.' : action === 'vip_revoke' ? 'کارت VIP لغو شد.' : action === 'verify' ? (result.data.is_verified ? 'تیک آبی فعال شد.' : 'تیک آبی لغو شد.') : action === 'ban' ? (result.data.is_banned ? 'حساب مسدود شد.' : 'مسدودیت حساب برداشته شد.') : 'نقش ناظر به‌روزرسانی شد.');
    } catch (e) {
      setNotice('خطای مدیریت: ' + (e && e.message ? e.message : String(e)));
    } finally {
      setBusy(false);
    }
  }

  async function createRoom() {
    if (!isAdmin) return;
    const title = window.prompt('نام اتاق جدید:');
    if (!title || !title.trim()) return;
    const slug = 'room-' + Date.now();
    const result = await supabase.from('chat_rooms').insert({ title: title.trim(), slug, description: 'اتاق گفتگوی NEXOR', is_public: true, created_by: session.user.id }).select().single();
    if (result.error) setNotice(result.error.message);
    else { setRooms(current => current.concat([result.data])); setRoom(result.data); setPanel('chat'); }
  }

  async function deleteRoom(r) {
    if (!isAdmin || !window.confirm('اتاق ' + r.title + ' حذف شود؟')) return;
    const result = await supabase.from('chat_rooms').delete().eq('id', r.id);
    if (result.error) setNotice(result.error.message);
    else { const next = rooms.filter(x => x.id !== r.id); setRooms(next); setRoom(next[0] || null); }
  }

  const visibleMessages = useMemo(() => messages.filter(m => !search || (m.body || '').toLowerCase().includes(search.toLowerCase()) || (m.profile && m.profile.username.toLowerCase().includes(search.toLowerCase()))), [messages, search]);
  const topUsers = useMemo(() => {
    const counts = {};
    messages.forEach(m => { counts[m.user_id] = (counts[m.user_id] || 0) + 1; });
    return profiles.map(p => Object.assign({}, p, { count: counts[p.id] || 0 })).sort((a, b) => b.count - a.count).slice(0, 10);
  }, [messages, profiles]);

  if (!supabase) return <div className="auth"><div className="auth-card"><h1>NEXOR</h1><p>اتصال Supabase تنظیم نشده است.</p>{notice}</div></div>;
  if (!session) return <div className="auth"><div className="auth-card"><div className="brand-mark">N</div><h1>NEXOR <span>CHAT ROOM</span></h1><p>یک جامعه، گفتگوی زنده و بی‌وقفه</p>{isSignup && <input placeholder="نام کاربری" value={username} onChange={e => setUsername(e.target.value)} />}<input type="email" placeholder="ایمیل واقعی" value={email} onChange={e => setEmail(e.target.value)} /><input type="password" placeholder="گذرواژه" value={password} onChange={e => setPassword(e.target.value)} /><button className="primary full" disabled={busy} onClick={authenticate}>{busy ? 'لطفاً صبر کن…' : isSignup ? 'ساخت حساب کاربری' : 'ورود به چت‌روم'}</button><button className="ghost full" onClick={() => { setIsSignup(!isSignup); setNotice(''); }}>{isSignup ? 'قبلاً حساب داری؟ ورود' : 'حساب نداری؟ ثبت‌نام'}</button>{notice && <div className="notice">{notice}</div>}<small>ورود امن با ایمیل و گذرواژه</small></div></div>;

  return <div className="shell">
    <aside className="sidebar">
      <div className="logo"><div className="brand-mark small">N</div><div><b>NEXOR</b><small>CHAT ROOM</small></div></div>
      <div className="side-label">فضای گفتگو</div>
      <button className={'nav-item ' + (panel === 'chat' ? 'selected' : '')} onClick={() => setPanel('chat')}><MessageCircle size={17}/> چت‌روم <span className="live-dot"/></button>
      <button className={'nav-item ' + (panel === 'members' ? 'selected' : '')} onClick={() => setPanel('members')}><Users size={17}/> اعضا <span className="count">{profiles.length}</span></button>
      <button className={'nav-item ' + (panel === 'top' ? 'selected' : '')} onClick={() => setPanel('top')}><Crown size={17}/> برترین گفتگوها</button>
      {<button className={'nav-item ' + (panel === 'card' ? 'selected' : '')} onClick={() => setPanel('card')}><Crown size={17}/> کارت عضویت من</button>}{isAdmin && <><div className="side-label">مدیریت مالک</div><button className={'nav-item ' + (panel === 'admin' ? 'selected' : '')} onClick={() => setPanel('admin')}><Settings size={17}/> پنل مدیریت</button></>}
      <div className="room-heading"><span>اتاق‌ها</span>{isAdmin && <button className="icon-btn" onClick={createRoom}><Plus size={16}/></button>}</div>
      <div className="room-list">{rooms.map(r => <div className={'room-row ' + (room && room.id === r.id ? 'active' : '')} key={r.id}><button onClick={() => { setRoom(r); setPanel('chat'); }}><Hash size={15}/>{r.title}</button>{isAdmin && <button className="tiny-delete" onClick={() => deleteRoom(r)}><Trash2 size={13}/></button>}</div>)}</div>
      <div className="side-bottom"><div className="my-profile"><div className="avatar">{(profile && profile.username ? profile.username[0] : 'N').toUpperCase()}</div><div className="my-info"><b>{profile ? profile.username : session.user.email}</b><small>{isAdmin ? 'مالک NEXOR' : isStaff ? 'ناظر' : 'عضو'}</small></div><button className="icon-btn" title="خروج" onClick={() => supabase.auth.signOut()}><LogOut size={17}/></button></div></div>
    </aside>
    <main className="main">
      <header className="topbar"><div className="page-title"><span className="title-icon"><Hash size={19}/></span><div><b>{panel === 'chat' ? (room ? room.title : 'گفتگوی عمومی') : panel === 'members' ? 'اعضای NEXOR' : panel === 'top' ? 'برترین گفتگوها' : 'مدیریت NEXOR'}</b><small>{panel === 'chat' ? 'گفتگوی زنده جامعه NEXOR' : 'مدیریت و ارتباطات جامعه'}</small></div></div><div className="top-actions"><div className="online-pill"><span/> {presence.length} آنلاین</div><div className="owner-tag"><ShieldCheck size={14}/> {isAdmin ? 'OWNER' : 'COMMUNITY'}</div></div></header>
      {panel === 'chat' && <><div className="chat-toolbar"><div><b>{room ? room.title : 'گفتگوی عمومی'}</b><small>پیام‌ها به‌صورت زنده همگام می‌شوند</small></div><div className="searchbox"><Search size={16}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="جستجو در پیام‌ها"/></div></div><section className="feed">{visibleMessages.length === 0 && <div className="empty"><MessageCircle size={30}/><b>هنوز پیامی نیست</b><span>اولین پیام این اتاق را ارسال کن.</span></div>}{visibleMessages.map(m => { const p = m.profile; const admin = p && p.role === 'admin'; const staff = p && p.role === 'moderator'; const vip = p && p.vip_until && new Date(p.vip_until).getTime() > Date.now(); const mine = m.user_id === session.user.id; const parent = m.reply_to ? messages.find(x => x.id === m.reply_to) : null; return <article className={'message ' + (mine ? 'mine' : '') + (vip ? ' vip-message' : '')} key={m.id}><div className="avatar">{(p && p.username ? p.username[0] : 'U').toUpperCase()}</div><div className="message-body"><div className="message-meta"><b className={vip ? 'vip-name' : ''}>{p ? p.username : 'کاربر'}</b>{admin && <label className="admin-badge">مدیر <ShieldCheck size={12}/></label>}{staff && <label className="mod-badge">ناظر</label>}{p && p.is_verified && <label className="verified"><BadgeCheck size={13}/> تیک آبی</label>}{vip && <label className="vip"><Crown size={12}/> VIP</label>}<time>{m.created_at ? new Date(m.created_at).toLocaleTimeString('fa-IR', {hour:'2-digit',minute:'2-digit'}) : ''}{m.edited_at ? ' · ویرایش‌شده' : ''}</time></div>{parent && <div className="reply-quote">پاسخ به {parent.profile ? parent.profile.username : 'کاربر'}: {(parent.body || '').slice(0,100)}</div>}<p>{m.body}</p><div className="message-tools"><button onClick={() => { setReply(m); setEditing(null); }}><Reply size={13}/> پاسخ</button>{mine && <button onClick={() => { setEditing(m); setText(m.body); setReply(null); }}><Pencil size={13}/> ویرایش</button>}{(mine || isStaff) && <button onClick={() => removeMessage(m)}><Trash2 size={13}/> حذف</button>}</div></div></article>; })}<div ref={endRef}/></section><div className="composer-wrap">{reply && <div className="compose-context">پاسخ به {reply.profile ? reply.profile.username : 'کاربر'}: {reply.body.slice(0,80)}<button onClick={() => setReply(null)}><X size={15}/></button></div>}{editing && <div className="compose-context">در حال ویرایش پیام<button onClick={() => {setEditing(null);setText('');}}><X size={15}/></button></div>}<div className="composer"><input value={text} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); } }} placeholder="پیامت رو اینجا بنویس…"/><button className="emoji-btn" onClick={() => setText(text + ' 😊')}><Smile size={19}/></button><button className="send-btn" disabled={!text.trim() || busy} onClick={sendMessage}>{editing ? <Check size={18}/> : <Send size={18}/>}</button></div><small className="composer-hint">Enter برای ارسال · اتاق VIP فقط برای اعضای دارای اشتراک فعال نمایش داده می‌شود</small></div></>}
      {panel === 'members' && <section className="content-panel"><div className="section-head"><div><h2>اعضای جامعه</h2><p>کاربران ثبت‌نام‌شده در NEXOR</p></div><span className="stat-chip">{profiles.length} عضو</span></div><div className="member-grid">{profiles.map(p => <div className="member-card" key={p.id}><div className="avatar large">{(p.username || 'U')[0].toUpperCase()}</div><b>{p.username}</b><div className="member-tags">{p.role === 'admin' && <label className="admin-badge">مدیر</label>}{p.role === 'moderator' && <label className="mod-badge">ناظر</label>}{p.is_verified && <label className="verified">✓ تیک آبی</label>}{p.vip_until && new Date(p.vip_until) > new Date() && <label className="vip">VIP</label>}{p.is_banned && <label className="ban-badge">مسدود</label>}</div></div>)}</div></section>}
      {panel === 'card' && <section className="content-panel"><div className="section-head"><div><h2>کارت عضویت NEXOR</h2><p>وضعیت نشان‌ها و دسترسی‌های حساب تو</p></div></div><div className={'membership-card ' + (profile && profile.vip_until && new Date(profile.vip_until) > new Date() ? 'membership-vip' : '')}><div className="membership-top"><span>NEXOR</span><Crown size={24}/></div><div className="membership-user">{profile ? profile.username : 'NEXOR MEMBER'}</div><div className="membership-tags">{profile && profile.is_verified && <span className="verified"><BadgeCheck size={14}/> VERIFIED</span>}{profile && profile.vip_until && new Date(profile.vip_until) > new Date() ? <span className="vip"><Crown size={13}/> VIP MEMBER</span> : <span className="member-standard">STANDARD MEMBER</span>}</div><div className="membership-bottom"><span>MEMBER ID</span><b>{session.user.id.slice(0,8).toUpperCase()}</b></div>{profile && profile.vip_until && new Date(profile.vip_until) > new Date() && <small className="membership-expiry">اعتبار کارت تا {new Date(profile.vip_until).toLocaleDateString('fa-IR')}</small>}</div><p className="membership-note">نشان تیک آبی و کارت VIP فقط توسط مالک NEXOR از پنل مدیریت اعطا می‌شوند و وضعیت آن‌ها بین سایت و اپلیکیشن مشترک است.</p></section>}
      {panel === 'top' && <section className="content-panel"><div className="section-head"><div><h2>TOP CHATTERS</h2><p>بر اساس پیام‌های موجود در این اتاق</p></div></div><div className="leader-list">{topUsers.map((p,i) => <div className="leader-row" key={p.id}><strong>{String(i+1).padStart(2,'0')}</strong><div className="avatar">{(p.username || 'U')[0].toUpperCase()}</div><b>{p.username}</b><span>{p.count} پیام</span></div>)}</div></section>}
      {panel === 'admin' && isAdmin && <section className="content-panel"><div className="section-head"><div><h2>پنل مدیریت مالک</h2><p>مدیریت کاربران، نشان‌ها و دسترسی‌ها</p></div><span className="owner-tag"><ShieldCheck size={14}/> OWNER ACCESS</span></div><div className="admin-stats"><div><Users/><b>{profiles.length}</b><span>کل اعضا</span></div><div><Radio/><b>{presence.length}</b><span>آنلاین اکنون</span></div><div><MessageCircle/><b>{messages.length}</b><span>پیام‌های این اتاق</span></div></div><h3>اعطای تیک آبی و کارت VIP به کاربران</h3><p className="admin-explain">از این بخش می‌توانی نشان تأیید و کارت VIP را برای هر حساب فعال، تمدید یا لغو کنی. هر اعطا در سوابق مدیریت ثبت می‌شود.</p><div className="admin-search"><Search size={16}/><input value={adminSearch} onChange={e => setAdminSearch(e.target.value)} placeholder="جستجوی نام کاربری…"/></div><div className="admin-list">{profiles.filter(p => (p.username || '').toLowerCase().includes(adminSearch.toLowerCase())).map(p => <div className="admin-user" key={p.id}><div className="avatar">{(p.username || 'U')[0].toUpperCase()}</div><div className="admin-user-info"><b>{p.username}</b><small>{p.role} · {p.is_banned ? 'مسدود' : 'فعال'}</small><div className="member-tags">{p.is_verified && <label className="verified">تیک آبی فعال</label>}{p.vip_until && new Date(p.vip_until)>new Date() && <label className="vip">کارت VIP فعال</label>}</div></div>{p.id !== session.user.id && <div className="admin-controls admin-controls-wide"><button title={p.is_verified ? 'لغو تیک آبی' : 'اعطای تیک آبی'} className={p.is_verified ? 'control-on' : ''} onClick={() => moderate(p,'verify')}><BadgeCheck size={16}/><span>{p.is_verified ? 'لغو تیک' : 'تیک آبی'}</span></button><button title="اعطا یا تمدید کارت VIP برای ۳۰ روز" onClick={() => moderate(p,'vip_grant')}><Crown size={16}/><span>اعطای VIP ۳۰ روزه</span></button>{p.vip_until && new Date(p.vip_until)>new Date() && <button className="control-danger" title="لغو کارت VIP" onClick={() => moderate(p,'vip_revoke')}><X size={15}/><span>لغو VIP</span></button>}<button title="ناظر" className={p.role === 'moderator' ? 'control-on' : ''} onClick={() => moderate(p,'mod')}><ShieldCheck size={16}/><span>ناظر</span></button><button title="مسدودسازی" className={p.is_banned ? 'control-danger' : ''} onClick={() => moderate(p,'ban')}><Ban size={16}/><span>مسدود</span></button></div>}</div>)}</div></section>}
      {notice && <div className="toast" onClick={() => setNotice('')}>{notice}<X size={15}/></div>}
    </main>
  </div>;
}
createRoot(document.getElementById('root')).render(<App />);

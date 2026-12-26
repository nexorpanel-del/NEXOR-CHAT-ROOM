import React, { useEffect, useState, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { Send, Hash, LogOut, ShieldCheck, Crown } from 'lucide-react';
import { supabase } from './supabase';
import './style.css';

function App() {
  const [session, setSession] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('NEXOR user');
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [profile, setProfile] = useState(null);
  const [room, setRoom] = useState(null);
  const [notice, setNotice] = useState('');
  const [needsOtp, setNeedsOtp] = useState(false);
  const [otp, setOtp] = useState('');
  const endRef = useRef(null);
  const realtimeRef = useRef(null);

  useEffect(() => {
    if (!supabase) {
      setNotice('اتصال Supabase تنظیم نشده است.');
      return;
    }
    supabase.auth.getSession().then(({ data, error }) => {
      if (error) setNotice(error.message);
      setSession(data ? data.session : null);
    });
    const authListener = supabase.auth.onAuthStateChange((event, currentSession) => {
      setSession(currentSession);
    });
    return () => authListener.data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session || !supabase) return;
    let active = true;
    async function init() {
      const p = await supabase.from('profiles').select('*').eq('id', session.user.id).maybeSingle();
      if (p.error) setNotice(p.error.message);
      if (active) setProfile(p.data || null);

      const r = await supabase.from('chat_rooms').select('id,slug,title').eq('is_public', true).limit(1).maybeSingle();
      if (r.error) {
        setNotice(r.error.message);
        return;
      }
      if (!r.data) {
        setNotice('اتاق عمومی در دیتابیس پیدا نشد.');
        return;
      }
      if (active) setRoom(r.data);
      await loadMessages(r.data.id);
    }
    init();
    return () => {
      active = false;
      if (realtimeRef.current) {
        supabase.removeChannel(realtimeRef.current);
        realtimeRef.current = null;
      }
    };
  }, [session]);

  async function loadMessages(roomId) {
    const result = await supabase.from('messages').select('*').eq('room_id', roomId).is('deleted_at', null).order('created_at', { ascending: true }).limit(100);
    if (result.error) {
      setNotice(result.error.message);
      return;
    }
    const rows = result.data || [];
    const ids = Array.from(new Set(rows.map(m => m.user_id).filter(Boolean)));
    let profiles = {};
    if (ids.length) {
      const p = await supabase.from('profiles').select('id,username,role,is_verified,vip_until').in('id', ids);
      if (!p.error) (p.data || []).forEach(x => profiles[x.id] = x);
    }
    setMessages(rows.map(m => Object.assign({}, m, { profile: profiles[m.user_id] || null })));
    if (realtimeRef.current) supabase.removeChannel(realtimeRef.current);
    realtimeRef.current = supabase.channel('nexor-room-' + roomId)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: 'room_id=eq.' + roomId }, async payload => {
        const newMessage = payload.new;
        let userProfile = null;
        const pr = await supabase.from('profiles').select('id,username,role,is_verified,vip_until').eq('id', newMessage.user_id).maybeSingle();
        if (!pr.error) userProfile = pr.data;
        setMessages(current => current.some(m => m.id === newMessage.id) ? current : current.concat([Object.assign({}, newMessage, { profile: userProfile })]));
      }).subscribe();
  }

  useEffect(() => {
    if (endRef.current) endRef.current.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  async function authenticate(signUp) {
    setNotice('');
    if (!email.trim() || !password) {
      setNotice('ایمیل و رمز عبور را وارد کن.');
      return;
    }
    try {
      const result = signUp
        ? await supabase.auth.signUp({ email: email.trim(), password, options: { data: { username: username.trim() } } })
        : await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (result.error) {
        setNotice(result.error.message + (result.error.status ? ' (HTTP ' + result.error.status + ')' : ''));
      } else {
        if (signUp) {
          setNeedsOtp(true);
          setNotice('کد تأیید به ایمیلت ارسال شد؛ کد ۶ رقمی را وارد کن.');
        } else setNotice('ورود موفق بود.');
      }
    } catch (error) {
      const msg = error && error.message ? error.message : String(error);
      setNotice('خطای اتصال به Supabase: ' + msg + ' | اگر Failed to fetch می‌بینی، درخواست از مرورگر به سرور نرسیده؛ احتمال شبکه/VPN/DNS یا تنظیمات API است، نه رمز عبور.');
    }
  }


  async function verifyEmailCode() {
    setNotice('');
    if (!email.trim() || !otp.trim()) {
      setNotice('ایمیل و کد تأیید را وارد کن.');
      return;
    }
    try {
      const result = await supabase.auth.verifyOtp({ email: email.trim(), token: otp.trim(), type: 'signup' });
      if (result.error) setNotice(result.error.message + (result.error.status ? ' (HTTP ' + result.error.status + ')' : ''));
      else {
        setNeedsOtp(false);
        setNotice('ایمیل تأیید شد؛ ورود به چت‌روم انجام شد.');
      }
    } catch (error) {
      setNotice('خطا در بررسی کد: ' + (error && error.message ? error.message : String(error)));
    }
  }

  async function sendMessage() {
    if (!text.trim() || !session || !room) return;
    const body = text.trim();
    setText('');
    const result = await supabase.from('messages').insert({ room_id: room.id, user_id: session.user.id, body: body });
    if (result.error) {
      setNotice(result.error.message);
      setText(body);
    } else {
      setNotice('');
    }
  }

  if (!supabase) return <div className="auth"><h1>NEXOR CHAT ROOM</h1><p>اتصال Supabase تنظیم نشده است.</p>{notice}</div>;
  if (!session) return <div className="auth"><div className="panel"><h1>NEXOR <span>CHAT ROOM</span></h1><p>{needsOtp ? 'تأیید ایمیل با کد یک‌بارمصرف' : 'ورود به اجتماع زنده'}</p>{!needsOtp && <><input placeholder="نام کاربری (برای ثبت‌نام)" value={username} onChange={e => setUsername(e.target.value)} /><input placeholder="ایمیل" type="email" value={email} onChange={e => setEmail(e.target.value)} /><input type="password" placeholder="رمز عبور" value={password} onChange={e => setPassword(e.target.value)} /><button onClick={() => authenticate(false)}>ورود</button><button className="alt" onClick={() => authenticate(true)}>ثبت‌نام و دریافت کد</button></>}{needsOtp && <><input placeholder="کد ۶ رقمی ایمیل" inputMode="numeric" autoComplete="one-time-code" value={otp} onChange={e => setOtp(e.target.value)} /><button onClick={verifyEmailCode}>تأیید کد و ورود</button><button className="alt" onClick={() => setNeedsOtp(false)}>بازگشت</button></>}{notice}</div></div>;

  return <div className="app"><aside><h2>NEXOR<span>CHAT ROOM</span></h2><p>◈ {room ? room.title : 'اتاق عمومی'}</p><div className="user">{profile ? profile.username : session.user.email}<button onClick={() => supabase.auth.signOut()}><LogOut /></button></div></aside><main><header><Hash /><div><b>{room ? room.title : 'چت عمومی'}</b><small>گفتگوی زنده NEXOR</small></div><i>● LIVE</i></header><div className="welcome">به چت‌روم NEXOR خوش آمدی ✦</div><section className="feed">{messages.map((m, i) => { const p = m.profile; const admin = p && p.role === 'admin'; const staff = p && p.role === 'moderator'; const vip = p && p.vip_until && new Date(p.vip_until) > new Date(); return <article key={m.id || i}><b>{p ? p.username : 'کاربر'} {admin && <label>مدیر <ShieldCheck size={12} /></label>} {staff && <label>ناظر</label>} {p && p.is_verified && <label className="blue">✓ تیک آبی</label>} {vip && <label className="gold"><Crown size={12} /> VIP</label>}</b><p>{m.body}</p><small>{m.created_at ? new Date(m.created_at).toLocaleTimeString('fa-IR') : ''}</small></article>; })}<div ref={endRef} /></section><footer><input value={text} onChange={e => setText(e.target.value)} onKeyDown={e => e.key === 'Enter' && sendMessage()} placeholder="پیامت رو بنویس…" /><button onClick={sendMessage}><Send /></button></footer>{notice}</main></div>;
}
createRoot(document.getElementById('root')).render(<App />);

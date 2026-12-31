import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  BadgeCheck, Ban, Bell, Check, CheckCheck, ChevronLeft, Copy, Crown, Hash, Image as ImageIcon,
  Bot, Home, Link2, Lock, LogOut, MessageCircle, MoreVertical, Palette, Plus, Radio, Reply, Search, Send, Settings, Shield, ShieldCheck, Smile, SquareSlash, Trophy, UserRound, Users, X
} from 'lucide-react';
import { supabase } from './lib/supabase';

type Tab = 'inbox' | 'discover' | 'groups' | 'channels' | 'profile' | 'owner';
type Kind = 'dm' | 'group' | 'channel';
type Target = {
  id: string;
  kind: Kind;
  title: string;
  peerId?: string;
  isPublic?: boolean;
  joined?: boolean;
  role?: string;
  externalLink?: string | null;
  slug?: string;
  description?: string;
  avatarPath?: string | null;
  allowComments?: boolean;
};
type WarbotPlayer = {
  user_id: string;
  username: string;
  display_name: string;
  faction: string;
  resources: number;
  influence: number;
  research: number;
  stability: number;
  score: number;
  acted_this_round: boolean;
};
type WarbotSnapshot = {
  game: {
    id: string;
    status: 'lobby' | 'active' | 'finished';
    created_by: string;
    round_number: number;
    max_rounds: number;
    winner_user_id: string | null;
    world_event_title?: string;
    world_event_description?: string;
    world_event_action?: string;
  } | null;
  players: WarbotPlayer[];
  events: Array<{ id: string; event_type: string; message: string; created_at: string }>;
};
type Person = {
  id: string;
  username: string;
  display_name?: string;
  avatar_url?: string | null;
  bio?: string;
  role?: string;
  is_verified?: boolean;
  vip_until?: string | null;
  premium_until?: string | null;
  is_banned?: boolean;
  created_at?: string;
};
type ChatMessage = {
  id: string;
  sender_id: string;
  body: string;
  created_at: string;
  edited_at?: string | null;
  deleted_at?: string | null;
  attachment_path?: string | null;
  attachment_type?: string | null;
  attachment_url?: string | null;
  reply_to?: string | null;
  readByPeer?: boolean;
  seenCount?: number;
  profile?: Person | null;
};
type InboxEntry = {
  key: string; kind: Kind; title: string; preview: string;
  timestamp?: string | null; unread: number; person?: Person | null; target: Target;
};

const CHAT_THEMES = [
  { id: 'ocean', name: 'اقیانوسی', accent: '#229ed9', secondary: '#526bd5' },
  { id: 'violet', name: 'بنفش', accent: '#9b65f5', secondary: '#6943c6' },
  { id: 'emerald', name: 'زمردی', accent: '#16b889', secondary: '#167d78' },
  { id: 'ruby', name: 'قرمز', accent: '#f0445e', secondary: '#a92e4c' },
  { id: 'rose', name: 'صورتی', accent: '#e45ca7', secondary: '#a34b9e' },
  { id: 'amber', name: 'طلایی', accent: '#d79a36', secondary: '#9d6528' }
] as const;

const db: any = supabase;
const activeVip = (value?: string | null) => !!value && new Date(value).getTime() > Date.now();
const activePremium = (value?: string | null) => !!value && new Date(value).getTime() > Date.now();
const PREMIUM_STICKERS = ['🎯','🔥','⚡','🏆','🦅','🛡️','💥','👑','🚀','💎','😈','☠️'];
const HEADSHOT_STICKERS = [
  {id:'nexorhs:01',name:'HEADSHOT',col:0,row:0},
  {id:'nexorhs:02',name:'BOOYAH',col:1,row:0},
  {id:'nexorhs:03',name:'ONE TAP',col:3,row:2},
  {id:'nexorhs:04',name:'MVP',col:2,row:2},
  {id:'nexorhs:05',name:'NO MERCY',col:4,row:1},
  {id:'nexorhs:06',name:'CLUTCH',col:2,row:3},
  {id:'nexorhs:07',name:'GG',col:1,row:2},
  {id:'nexorhs:08',name:'RUSH',col:0,row:2},
  {id:'nexorhs:09',name:'LEGEND',col:5,row:3},
  {id:'nexorhs:10',name:'AIM LOCK',col:3,row:2},
  {id:'nexorhs:11',name:'WINNER',col:1,row:0},
  {id:'nexorhs:12',name:'NEXOR',col:5,row:1},
  {id:'nexorhs:13',name:'ELITE',col:2,row:0},
  {id:'nexorhs:14',name:'TOXIC',col:4,row:1},
  {id:'nexorhs:15',name:'ACE',col:0,row:1},
  {id:'nexorhs:16',name:'BEAST',col:0,row:3},
  {id:'nexorhs:17',name:'VICTORY',col:0,row:1},
  {id:'nexorhs:18',name:'HYPE',col:3,row:3},
  {id:'nexorhs:19',name:'KING',col:5,row:3},
  {id:'nexorhs:20',name:'TOP 1',col:1,row:3}
] as const;
const isHeadshotSticker = (value?: string | null) => !!value && HEADSHOT_STICKERS.some(sticker => sticker.id === value);
const isPremiumSticker = (value?: string | null) => PREMIUM_STICKERS.includes(value || '') || isHeadshotSticker(value);
function HeadshotSticker({ id, size = 64 }: { id: string; size?: number }) {
  const sticker = HEADSHOT_STICKERS.find(item => item.id === id);
  if (!sticker) return null;
  const asset = import.meta.env.BASE_URL + 'assets/nexor-premium-pack.webp';
  const x = sticker.col * 20;
  const y = sticker.row * (100 / 3);
  return <span role="img" aria-label={sticker.name} title={sticker.name} className="inline-block align-middle drop-shadow-[0_5px_12px_rgba(168,85,247,.28)]" style={{width:size,height:size,backgroundImage:'url('+asset+')',backgroundSize:'600% 400%',backgroundPosition:x+'% '+y+'%',backgroundRepeat:'no-repeat'}} />;
}
const CUSTOM_EMOJIS = [
  {token:':nx_headshot:',name:'هدشات',group:'gaming',col:0,row:0},
  {token:':nx_booyah:',name:'BOOYAH',group:'brand',col:1,row:0},
  {token:':nx_vip:',name:'VIP',group:'premium',col:2,row:0},
  {token:':nx_verified:',name:'تیک آبی',group:'premium',col:3,row:0},
  {token:':nx_cyrus:',name:'کوروش',group:'iran',col:4,row:0},
  {token:':nx_reza_shah:',name:'رضاشاه',group:'iran',col:5,row:0},
  {token:':nx_lion_sun:',name:'شیروخورشید',group:'iran',col:0,row:1},
  {token:':nx_faravahar:',name:'فروهر',group:'iran',col:1,row:1},
  {token:':nx_persepolis:',name:'تخت جمشید',group:'iran',col:2,row:1},
  {token:':nx_iran_flag:',name:'پرچم ایران',group:'iran',col:3,row:1},
  {token:':nx_skull:',name:'جمجمه',group:'gaming',col:4,row:1},
  {token:':nx_nexor:',name:'NEXOR',group:'brand',col:5,row:1},
  {token:':nx_ninja:',name:'نینجا',group:'gaming',col:0,row:2},
  {token:':nx_gg:',name:'GG',group:'brand',col:1,row:2},
  {token:':nx_mvp:',name:'MVP',group:'brand',col:2,row:2},
  {token:':nx_aim:',name:'ایم',group:'gaming',col:3,row:2},
  {token:':nx_heartbreak:',name:'قلب شکسته',group:'premium',col:4,row:2},
  {token:':nx_rose:',name:'رز مشکی',group:'premium',col:5,row:2},
  {token:':nx_wolf:',name:'گرگ',group:'gaming',col:0,row:3},
  {token:':nx_panther:',name:'پلنگ',group:'gaming',col:1,row:3},
  {token:':nx_masked:',name:'ماسک',group:'gaming',col:2,row:3},
  {token:':nx_love:',name:'LOVE',group:'premium',col:3,row:3},
  {token:':nx_diamond:',name:'الماس',group:'premium',col:4,row:3},
  {token:':nx_throne:',name:'تخت پادشاهی',group:'premium',col:5,row:3},
  {token:':nx_crown:',name:'تاج قدیمی',group:'premium',col:2,row:0,legacy:true},
  {token:':nx_iran_star:',name:'نشان ایران قدیمی',group:'iran',col:3,row:1,legacy:true},
  {token:':nx_silence:',name:'سکوت قدیمی',group:'gaming',col:2,row:3,legacy:true},
  {token:':nx_rush:',name:'راش قدیمی',group:'gaming',col:0,row:2,legacy:true},
  {token:':nx_fire:',name:'آتش قدیمی',group:'gaming',col:4,row:1,legacy:true},
  {token:':nx_shock:',name:'تعجب قدیمی',group:'premium',col:2,row:3,legacy:true}
] as const;
const hasPremiumEmoji = (value?: string | null) => !!value && CUSTOM_EMOJIS.some(emoji => value.includes(emoji.token));
function PremiumEmoji({ emoji, size = 28 }: { emoji: typeof CUSTOM_EMOJIS[number]; size?: number }) {
  const x = emoji.col * 20;
  const y = emoji.row * (100 / 3);
  const asset = import.meta.env.BASE_URL + 'assets/nexor-premium-pack.webp';
  return <span role="img" aria-label={emoji.name} title={emoji.name} className="inline-block align-middle mx-0.5" style={{width:size,height:size,backgroundImage:'url('+asset+')',backgroundSize:'600% 400%',backgroundPosition:x+'% '+y+'%',backgroundRepeat:'no-repeat',verticalAlign:'-0.32em'}} />;
}
function MessageRichText({ text }: { text: string }) {
  const parts = text.split(/(:nx_[a-z0-9_]+:)/gi);
  return <>{parts.map((part,index) => {
    const emoji = CUSTOM_EMOJIS.find(item => item.token === part);
    return emoji ? <PremiumEmoji key={index} emoji={emoji} size={28}/> : <React.Fragment key={index}>{part}</React.Fragment>;
  })}</>;
}
const initials = (name?: string) => (name || 'N').trim().slice(0, 1).toUpperCase();
const timeLabel = (value?: string) => value ? new Date(value).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }) : '';
const shortDate = (value?: string) => value ? new Date(value).toLocaleDateString('fa-IR') : '';
const normalizeNexorRoute = (hash: string) => {
  const match = hash.match(/^#\/NEXOR\/(GROUP|CHANNEL|INVITE|USER)\/(.*)$/i);
  return match ? '#/' + match[1].toLowerCase() + '/' + match[2] : hash;
};
const makeNexorLink = (path: string) => window.location.origin + import.meta.env.BASE_URL + '#/NEXOR/' + path.replace(/^\/+/, '');
const cacheKey = (userId: string, part: string) => 'nexor-chat:v4:' + userId + ':' + part;
const targetCacheKey = (userId: string, target: Target) => cacheKey(userId, 'messages:' + target.kind + ':' + target.id);
const activeTargetMatches = (left?: Target | null, right?: Target | null) =>
  !!left && !!right && left.kind === right.kind && left.id === right.id;
function readNexorCache<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) as T : fallback;
  } catch { return fallback; }
}
function writeNexorCache(key: string, value: unknown) {
  try { window.localStorage.setItem(key, JSON.stringify(value)); }
  catch {
    try {
      // Keep recent conversation history if the device storage is nearly full.
      window.localStorage.removeItem(key);
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch { /* local cache is an optimization; the server remains authoritative */ }
  }
}
function mergeChatMessages(current: ChatMessage[], incoming: ChatMessage[]) {
  const map = new Map<string, ChatMessage>();
  current.forEach(message => map.set(message.id, message));
  incoming.forEach(message => {
    const previous = map.get(message.id);
    map.set(message.id, {
      ...previous,
      ...message,
      profile: message.profile || previous?.profile || null,
      attachment_url: message.attachment_url || previous?.attachment_url || null,
      readByPeer: !!(message.readByPeer || previous?.readByPeer)
    });
  });
  return Array.from(map.values())
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
    .slice(-250);
}

function Avatar({ person, size = 42 }: { person?: Partial<Person> | null; size?: number }) {
  return <div className="avatar" style={{ width: size, height: size, borderRadius: Math.max(11, size * .32), fontSize: Math.max(13, size * .36) }}>
    {person?.avatar_url ? <img src={person.avatar_url} alt="" /> : initials(person?.display_name || person?.username)}
  </div>;
}

function SpaceAvatar({ path, kind, size = 42 }: { path?: string | null; kind: 'group' | 'channel'; size?: number }) {
  const Icon = kind === 'group' ? Users : Radio;
  const url = path ? supabase.storage.from('nexor-avatars').getPublicUrl(path).data.publicUrl : '';
  return <div className="grid flex-shrink-0 place-items-center overflow-hidden rounded-2xl border border-white/10 bg-violet-500/10 text-violet-200" style={{width:size,height:size}}>
    {url ? <img src={url} alt="" className="h-full w-full object-cover" /> : <Icon size={Math.max(16,size*.46)} />}
  </div>;
}

function UserBadges({ person }: { person?: Partial<Person> | null }) {
  if (!person) return null;
  return <span className="inline-flex flex-wrap items-center gap-1">
    {person.is_verified && <span className="badge-verified"><BadgeCheck size={11} /> تأییدشده</span>}
    {activeVip(person.vip_until) && <span className="badge-vip"><Crown size={10} /> VIP</span>}
    {activePremium(person.premium_until) && <span className="badge-premium">✦ PREMIUM</span>}
  </span>;
}

function MediaAttachment({ url, type }: { url?: string | null; type?: string | null }) {
  if (!url) return <div className="mt-2 text-xs muted">پیش‌نمایش فایل در دسترس نیست.</div>;
  if (type === 'image') return <a href={url} target="_blank" rel="noreferrer"><img src={url} loading="lazy" decoding="async" alt="attachment" className="mt-2 max-h-72 max-w-full rounded-xl border border-white/10 object-contain" /></a>;
  return <a className="mt-2 inline-flex items-center gap-2 text-sm text-sky-300 underline" href={url} target="_blank" rel="noreferrer">مشاهده فایل پیوست</a>;
}

function WarbotPanel({
  snapshot, loading, busy, userId, canLaunch, onAction
}: {
  snapshot: WarbotSnapshot | null;
  loading: boolean;
  busy: string | null;
  userId: string;
  canLaunch: boolean;
  onAction: (action: string) => void;
}) {
  const game = snapshot?.game || null;
  const players = snapshot?.players || [];
  const events = snapshot?.events || [];
  const me = players.find(player => player.user_id === userId);
  const winner = game?.winner_user_id ? players.find(player => player.user_id === game.winner_user_id) : null;
  const actedCount = players.filter(player => player.acted_this_round).length;
  const pendingCount = Math.max(0, players.length - actedCount);
  const actionButtons = [
    { id: 'economy', icon: '🏙️', title: 'جهش اقتصادی', detail: '+۳ منبع · +۲ امتیاز' },
    { id: 'diplomacy', icon: '🤝', title: 'پیمان دیپلماتیک', detail: '+۲ نفوذ · هزینه ۱ منبع' },
    { id: 'research', icon: '🔬', title: 'نوآوری علمی', detail: '+۲ پژوهش · +۳ امتیاز' },
    { id: 'stability', icon: '🏛️', title: 'بازسازی کشور', detail: '+۳ ثبات · هزینه ۱ منبع' },
    { id: 'culture', icon: '🎭', title: 'قدرت فرهنگی', detail: '+نفوذ و ثبات · هزینه ۱ منبع' },
    { id: 'relief', icon: '🧡', title: 'امداد مردمی', detail: '+۴ ثبات · هزینه ۱ منبع' }
  ];
  return <section className="warbot-card mb-4 flex-shrink-0" dir="rtl">
    <div className="warbot-head">
      <div className="flex min-w-0 items-center gap-3">
        <div className="warbot-logo"><Bot size={22}/></div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <strong>NEXOR WORLD WAR</strong>
            <span className="warbot-chip">فصل جنگ جهانی</span>
          </div>
          <p>تاریخ جایگزین · بازی خیالی ۸ دوری · تا ۱۸ کشور</p>
        </div>
      </div>
      {game && <span className={'warbot-status ' + (game.status === 'active' ? 'is-live' : game.status === 'finished' ? 'is-done' : '')}>
        {game.status === 'lobby' ? 'اتاق انتظار' : game.status === 'active' ? 'در حال بازی' : 'پایان بازی'}
      </span>}
    </div>
    <div className="warbot-reply">
      <div className="warbot-reply-avatar"><Bot size={17}/></div>
      <div><strong>ربات NEXOR پاسخ داد</strong><p>سلام! من مدیر بازی جهانی این گروه هستم. کشورت را بساز، با انتخاب‌های هوشمندانه امتیاز بگیر و در پایان فصل قهرمان شو.</p></div>
      <span className="warbot-reply-live">LIVE</span>
    </div>

    {loading ? <div className="warbot-empty">در حال دریافت وضعیت ربات…</div> : !game ? <>
      <div className="warbot-intro">
        <div className="warbot-globe">🌐</div>
        <div><strong>فرماندهی کشور خیالی خودت را بر عهده بگیر! 🌍</strong><p>یک کشور خیالی بساز، اتحاد تشکیل بده و با تصمیم‌های اقتصادی، فرهنگی و دیپلماتیک مسیر فصل جهانی را تغییر بده.</p></div>
      </div>
      <button className="warbot-primary" onClick={() => onAction('start')} disabled={!!busy}>
        {busy === 'start' ? 'در حال ساخت اتاق…' : '🚀 ساخت اتاق بازی'}
      </button>
      <p className="warbot-footnote">هر گروه یک جهان مستقل دارد؛ ۲ تا ۱۸ بازیکن، ۸ دور، رویدادهای تصادفی و یک قهرمان نهایی.</p>
    </> : <>
      <div className="warbot-world-event">
        <div className="warbot-world-event-icon">🌍</div>
        <div className="min-w-0 flex-1">
          <div className="warbot-world-event-kicker">رویداد زندهٔ این دور</div>
          <strong>{game.world_event_title || 'تحولات جهانی'}</strong>
          <p>{game.world_event_description || 'اتحادها برای یک فرصت تازه آماده می‌شوند.'}</p>
        </div>
        <span className="warbot-event-bonus">+۳<br/>امتیاز</span>
      </div>
      <div className="warbot-progress"><span style={{width: Math.min(100, (game.round_number / game.max_rounds) * 100) + '%'}}/></div>
      <div className="warbot-round-row">
        <div><span>بازیکن‌ها</span><b>{players.length} / ۱۸</b></div>
        {game.status === 'active' && <div><span>دور</span><b>{game.round_number} / {game.max_rounds}</b></div>}
        {game.status === 'active' && <div><span>اقدام‌های باقی‌مانده</span><b>{pendingCount}</b></div>}
        {game.status === 'lobby' && <div><span>وضعیت</span><b>آمادهٔ پیوستن</b></div>}
      </div>

      {game.status === 'lobby' && <div className="warbot-lobby">
        <p>بازیکن‌ها به اتاق بپیوندند؛ بعد از حضور دو نفر، سازنده یا مدیر گروه می‌تواند بازی را آغاز کند.</p>
        {!me
          ? <button className="warbot-primary" onClick={() => onAction('join')} disabled={!!busy}>{busy === 'join' ? 'در حال پیوستن…' : '🤝 پیوستن به بازی'}</button>
          : <div className="warbot-you">✅ تو در بازی هستی · {me.faction}</div>}
        {canLaunch && <button className="warbot-secondary" onClick={() => onAction('launch')} disabled={!!busy || players.length < 2}>
          {busy === 'launch' ? 'در حال شروع…' : '🌍 شروع بازی'}
        </button>}
      </div>}

      {game.status === 'active' && <>
        {me ? <div className="warbot-my-stats">
          <div className="warbot-you">اتحاد تو: <b>{me.faction}</b> {me.acted_this_round ? '· اقدام این دور ثبت شده' : '· نوبت توست'}</div>
          <div className="warbot-stat-grid">
            <div><span>منابع</span><b>⚡ {me.resources}</b></div>
            <div><span>نفوذ</span><b>🌐 {me.influence}</b></div>
            <div><span>پژوهش</span><b>🔬 {me.research}</b></div>
            <div><span>ثبات</span><b>🛡️ {me.stability}</b></div>
            <div><span>امتیاز</span><b>⭐ {me.score}</b></div>
          </div>
          <div className="warbot-achievements">
            {me.resources >= 12 && <span>🏦 اقتصاددان برتر</span>}
            {me.influence >= 5 && <span>🤝 دیپلمات برجسته</span>}
            {me.research >= 6 && <span>🔬 پیشگام علم</span>}
            {me.stability >= 11 && <span>🏛️ سازندهٔ ملی</span>}
            {me.score >= 15 && <span>⭐ ستارهٔ فصل</span>}
            {me.resources < 1 && <span className="is-warning">⚡ منابع کم؛ اقتصاد را تقویت کن</span>}
          </div>
          {!me.acted_this_round ? <div className="warbot-action-grid">
            {actionButtons.map(item => <button key={item.id} className={'warbot-action-button ' + (game.world_event_action === item.id ? 'is-event-bonus' : '')} onClick={() => onAction(item.id)} disabled={!!busy}>
              <span className="warbot-action-icon">{item.icon}</span>
              <span className="warbot-action-copy"><b>{item.title}</b><small>{item.detail}</small>{game.world_event_action === item.id && <em>پاداش رویداد این دور</em>}</span>
              {busy === item.id && <span className="warbot-spinner"/>}
            </button>)}
          </div> : <div className="warbot-wait">نوبتت ثبت شد؛ تا اقدام بقیه بازیکن‌ها منتظر بمان.</div>}
        </div> : <div className="warbot-wait">این بازی شروع شده و ثبت‌نام بازیکن تازه بسته است.</div>}
      </>}

      {game.status === 'finished' && <div className="warbot-winner">
        <Trophy size={28}/>
        <div><strong>بازی به پایان رسید</strong><p>برنده: {winner?.display_name || winner?.username || 'بازیکن برتر'} · {winner?.score || 0} امتیاز</p></div>
        <button className="warbot-primary" onClick={() => onAction('start')} disabled={!!busy}>{busy === 'start' ? 'در حال ساخت…' : '🔄 بازی جدید'}</button>
      </div>}

      {players.length > 0 && <div className="warbot-leaderboard">
        <div className="warbot-section-title"><span>🏆 جدول اتحادها</span><small>رتبه‌بندی زنده</small></div>
        {players.map((player, index) => <div className="warbot-player-row" key={player.user_id}>
          <span className="warbot-rank">{index + 1}</span>
          <div className="min-w-0 flex-1"><b>{player.display_name || '@' + player.username}</b><small>{player.faction}</small></div>
          <span className="warbot-score">{player.score} امتیاز</span>
          {game.status === 'active' && <span className={'warbot-turn ' + (player.acted_this_round ? 'done' : '')}>{player.acted_this_round ? '✓' : '…'}</span>}
        </div>)}
      </div>}
      {events.length > 0 && <div className="warbot-events">
        <div className="warbot-section-title"><span>📣 گزارش ربات</span><small>آخرین رویدادها</small></div>
        {events.slice(-4).map(event => <div className="warbot-event" key={event.id}>{event.message}</div>)}
      </div>}
    </>}
  </section>;
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [booting, setBooting] = useState(true);
  const [authUsername, setAuthUsername] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authRegister, setAuthRegister] = useState(true);
  const [legacyLogin, setLegacyLogin] = useState(false);
  const [legacyEmail, setLegacyEmail] = useState('');
  const [legacyPassword, setLegacyPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [profile, setProfile] = useState<Person | null>(null);
  const [isOwner, setIsOwner] = useState(false);
  const [tab, setTab] = useState<Tab>('inbox');
  const [target, setTarget] = useState<Target | null>(null);
  const [theme, setTheme] = useState<string>(() => readNexorCache<string>('nexor-theme', 'ocean'));
  const [replyTarget, setReplyTarget] = useState<ChatMessage | null>(null);
  const [reportBotTarget, setReportBotTarget] = useState<ChatMessage | null>(null);
  const [reactionMap, setReactionMap] = useState<Record<string, Array<{ emoji: string; count: number; reacted: boolean }>>>({});
  const [activeReactionMessageId, setActiveReactionMessageId] = useState<string | null>(null);
  const [inboxFilter, setInboxFilter] = useState<'all' | 'dm' | 'group' | 'channel'>('all');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [dms, setDms] = useState<any[]>([]);
  const [groups, setGroups] = useState<any[]>([]);
  const [channels, setChannels] = useState<any[]>([]);
  const [onlineCount, setOnlineCount] = useState(0);
  const [compose, setCompose] = useState('');
  const [showStickerPicker, setShowStickerPicker] = useState(false);
  const [stickerPack, setStickerPack] = useState<'nexor' | 'headshot' | 'iran' | 'premium'>('nexor');
  const [file, setFile] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [searchUsers, setSearchUsers] = useState<Person[]>([]);
  const [searchGroups, setSearchGroups] = useState<any[]>([]);
  const [searchChannels, setSearchChannels] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [adminUsers, setAdminUsers] = useState<Person[]>([]);
  const [adminStats, setAdminStats] = useState<Record<string, number>>({});
  const [reports, setReports] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [adminAnnouncements, setAdminAnnouncements] = useState<any[]>([]);
  const [adminGroups, setAdminGroups] = useState<any[]>([]);
  const [adminChannels, setAdminChannels] = useState<any[]>([]);
  const [spaceMembers, setSpaceMembers] = useState<any[]>([]);
  const [showMembers, setShowMembers] = useState(false);
  const [warbotData, setWarbotData] = useState<WarbotSnapshot | null>(null);
  const [warbotLoading, setWarbotLoading] = useState(false);
  const [warbotBusy, setWarbotBusy] = useState<string | null>(null);
  const [warbotOpen, setWarbotOpen] = useState(false);
  const [spaceEditorOpen, setSpaceEditorOpen] = useState(false);
  const [spaceEditorName, setSpaceEditorName] = useState('');
  const [spaceEditorSlug, setSpaceEditorSlug] = useState('');
  const [spaceEditorDescription, setSpaceEditorDescription] = useState('');
  const [spaceEditorLink, setSpaceEditorLink] = useState('');
  const [spaceEditorPublic, setSpaceEditorPublic] = useState(true);
  const [spaceEditorComments, setSpaceEditorComments] = useState(true);
  const [spaceAvatarFile, setSpaceAvatarFile] = useState<File | null>(null);
  const [spaceSaving, setSpaceSaving] = useState(false);
  const [publicProfile, setPublicProfile] = useState<Person | null>(null);
  const [adminQuery, setAdminQuery] = useState('');
  const messageEnd = useRef<HTMLDivElement | null>(null);
  const activeChannel = useRef<any>(null);
  const activeTargetRef = useRef<Target | null>(null);
  const messageLoadId = useRef(0);
  const profileCache = useRef<Record<string, Person>>({});
  const cacheReadyUserRef = useRef<string | null>(null);
  const messageCursorRef = useRef<Record<string, string>>({});
  const messageSeenIdsRef = useRef<Record<string, Set<string>>>({});
  const messagesTargetKeyRef = useRef<string | null>(null);
  const toastTimer = useRef<number | null>(null);

  const setToast = (message: string) => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    setNotice(message);
    toastTimer.current = window.setTimeout(() => {
      setNotice('');
      toastTimer.current = null;
    }, 4200);
  };

  useEffect(() => {
    document.documentElement.dataset.nexorTheme = theme;
    writeNexorCache('nexor-theme', theme);
  }, [theme]);

  useEffect(() => {
    setReplyTarget(null);
    setReportBotTarget(null);
    setCompose('');
  }, [target?.id, target?.kind]);

  useEffect(() => () => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    messageLoadId.current += 1;
  }, []);

  const refreshLists = useCallback(async (userId: string) => {
    try {
      const [memberRows, groupRows, channelRows, convRows, channelMembers, noticeRows, groupRecentRows, channelRecentRows] = await Promise.all([
        db.from('group_members').select('group_id,role,last_read_at').eq('user_id', userId),
        db.from('groups').select('id,name,slug,description,is_public,owner_id,external_link,avatar_path,created_at').order('created_at', { ascending: false }).limit(100),
        db.from('channels').select('id,name,slug,description,is_public,owner_id,external_link,avatar_path,allow_comments,created_at').order('created_at', { ascending: false }).limit(100),
        db.from('conversation_members').select('conversation_id,last_read_at').eq('user_id', userId),
        db.from('channel_members').select('channel_id,role,last_read_at').eq('user_id', userId),
        db.from('announcements').select('id,title,body,created_at').eq('is_published', true).order('created_at', { ascending: false }).limit(5),
        db.from('group_messages').select('id,group_id,sender_id,body,created_at').is('deleted_at', null).order('created_at', { ascending: false }).limit(1000),
        db.from('channel_messages').select('id,channel_id,sender_id,body,created_at').is('deleted_at', null).order('created_at', { ascending: false }).limit(1000)
      ]);

      if (!memberRows.error && !groupRows.error) {
        const membershipMap: Record<string, any> = {};
        (memberRows.data || []).forEach((row: any) => { membershipMap[row.group_id] = row; });
        const latestByGroup: Record<string, any> = {};
        (groupRecentRows.data || []).forEach((message: any) => {
          if (!latestByGroup[message.group_id]) latestByGroup[message.group_id] = message;
        });
        setGroups(current => {
          const previousById: Record<string, any> = {};
          current.forEach(group => { previousById[group.id] = group; });
          return (groupRows.data || []).map((group: any) => {
            const previous = previousById[group.id];
            const latest = latestByGroup[group.id] || previous?.last_message || null;
            return {
              ...group,
              membership: membershipMap[group.id] || null,
              last_message: latest,
              last_activity_at: latest?.created_at || previous?.last_activity_at || group.created_at
            };
          });
        });
      } else console.warn('NEXOR groups were kept from local cache:', memberRows.error || groupRows.error);

      if (!channelRows.error && !channelMembers.error) {
        const membershipMap: Record<string, any> = {};
        (channelMembers.data || []).forEach((row: any) => { membershipMap[row.channel_id] = row; });
        const latestByChannel: Record<string, any> = {};
        (channelRecentRows.data || []).forEach((message: any) => {
          if (!latestByChannel[message.channel_id]) latestByChannel[message.channel_id] = message;
        });
        setChannels(current => {
          const previousById: Record<string, any> = {};
          current.forEach(channel => { previousById[channel.id] = channel; });
          return (channelRows.data || []).map((channel: any) => {
            const previous = previousById[channel.id];
            const latest = latestByChannel[channel.id] || previous?.last_message || null;
            return {
              ...channel,
              membership: membershipMap[channel.id] || null,
              last_message: latest,
              last_activity_at: latest?.created_at || previous?.last_activity_at || channel.created_at
            };
          });
        });
      } else console.warn('NEXOR channels were kept from local cache:', channelRows.error || channelMembers.error);

      if (!noticeRows.error) setAnnouncements(noticeRows.data || []);
      else console.warn('NEXOR announcements were kept from local cache:', noticeRows.error);
      if (convRows.error) {
        console.warn('NEXOR conversations were kept from local cache:', convRows.error);
        return;
      }

      const memberships = convRows.data || [];
      const conversationIds = memberships.map((row: any) => row.conversation_id);
      if (!conversationIds.length) {
        setDms([]);
        return;
      }

      const conversationsResult = await db.from('private_conversations')
        .select('id,participant_a,participant_b,updated_at')
        .in('id', conversationIds).order('updated_at', { ascending: false });
      if (conversationsResult.error) {
        console.warn('NEXOR private conversations were kept from local cache:', conversationsResult.error);
        return;
      }

      const conversations = conversationsResult.data || [];
      const peerIds = Array.from(new Set(conversations.map((conversation: any) =>
        conversation.participant_a === userId ? conversation.participant_b : conversation.participant_a
      )));
      const [peopleResult, recentResult] = await Promise.all([
        peerIds.length
          ? db.from('profiles').select('id,username,display_name,avatar_url,is_verified,vip_until,premium_until,bio').in('id', peerIds)
          : Promise.resolve({ data: [], error: null }),
        db.from('private_messages')
          .select('id,conversation_id,sender_id,body,created_at,attachment_type')
          .in('conversation_id', conversationIds)
          .order('created_at', { ascending: false }).limit(2000)
      ]);

      const peopleMap: Record<string, Person> = {};
      (peopleResult.data || []).forEach((person: Person) => { peopleMap[person.id] = person; });
      const membershipMap: Record<string, any> = {};
      memberships.forEach((membership: any) => { membershipMap[membership.conversation_id] = membership; });

      const lastMessageMap: Record<string, any> = {};
      const unreadMap: Record<string, number> = {};
      if (!recentResult.error) {
        (recentResult.data || []).forEach((message: any) => {
          if (!lastMessageMap[message.conversation_id]) lastMessageMap[message.conversation_id] = message;
          const membership = membershipMap[message.conversation_id];
          if (message.sender_id !== userId &&
              (!membership?.last_read_at || new Date(message.created_at).getTime() > new Date(membership.last_read_at).getTime())) {
            unreadMap[message.conversation_id] = (unreadMap[message.conversation_id] || 0) + 1;
          }
        });
      } else console.warn('NEXOR message previews were kept from local cache:', recentResult.error);

      const items = conversations.map((conversation: any) => {
        const peerId = conversation.participant_a === userId ? conversation.participant_b : conversation.participant_a;
        return {
          ...conversation,
          peerId,
          peer: peopleMap[peerId] || null,
          last_message: lastMessageMap[conversation.id] || null,
          unread: unreadMap[conversation.id] || 0
        };
      });
      setDms(current => {
        const previousById: Record<string, any> = {};
        current.forEach(item => { previousById[item.id] = item; });
        return items.map((item: any) => {
          const previous = previousById[item.id];
          return {
            ...item,
            peer: item.peer || previous?.peer || { id: item.peerId, username: 'user' },
            last_message: item.last_message || previous?.last_message || null,
            unread: recentResult.error ? Number(previous?.unread || 0) : item.unread
          };
        });
      });
    } catch (error: any) {
      console.warn('NEXOR list refresh failed; existing cached lists were preserved:', error);
    }
  }, []);

  const loadProfile = useCallback(async (userId: string) => {
    const cached = readNexorCache<any>(cacheKey(userId, 'app'), null);
    if (cached && cached.userId === userId) {
      if (cached.profile) {
        setProfile(cached.profile);
        profileCache.current[cached.profile.id] = cached.profile;
        setDisplayName(cached.profile.display_name || '');
        setBio(cached.profile.bio || '');
        setNewUsername(cached.profile.username || '');
      }
      setIsOwner(!!cached.isOwner);
      setDms(Array.isArray(cached.dms) ? cached.dms : []);
      (cached.dms || []).forEach((dm: any) => {
        if (dm.peer?.id) profileCache.current[dm.peer.id] = dm.peer as Person;
      });
      setGroups(Array.isArray(cached.groups) ? cached.groups : []);
      setChannels(Array.isArray(cached.channels) ? cached.channels : []);
      setAnnouncements(Array.isArray(cached.announcements) ? cached.announcements : []);
    }
    cacheReadyUserRef.current = userId;

    const [profileResult, ownerResult] = await Promise.all([
      db.from('profiles').select('id,username,display_name,avatar_url,bio,role,is_verified,vip_until,premium_until,is_banned,created_at')
        .eq('id', userId).maybeSingle(),
      db.from('admin_roles').select('user_id').eq('user_id', userId).maybeSingle(),
      refreshLists(userId)
    ]);
    const { data, error } = profileResult;
    if (error) {
      console.warn('NEXOR profile refresh failed; showing cached profile:', error);
      if (!cached?.profile) setToast('پروفایل بارگذاری نشد: ' + error.message);
      return;
    }
    if (data?.is_banned) {
      await db.auth.signOut();
      setToast('این حساب توسط مدیریت محدود شده است.');
      return;
    }
    setProfile(data || null);
    if (data?.id) profileCache.current[data.id] = data as Person;
    setDisplayName(data?.display_name || '');
    setBio(data?.bio || '');
    setNewUsername(data?.username || '');
    if (!ownerResult.error) setIsOwner(!!ownerResult.data);
  }, [refreshLists]);

  useEffect(() => {
    const userId = session?.user.id;
    if (!userId || cacheReadyUserRef.current !== userId) return;
    writeNexorCache(cacheKey(userId, 'app'), {
      userId, profile, isOwner, dms, groups, channels, announcements, savedAt: Date.now()
    });
  }, [session?.user.id, profile, isOwner, dms, groups, channels, announcements]);

  useEffect(() => {
    const userId = session?.user.id;
    if (!userId || !target) return;
    const key = targetCacheKey(userId, target);
    if (messagesTargetKeyRef.current !== key) return;
    const stored = messages.slice(-250).map(message => ({ ...message, attachment_url: null }));
    writeNexorCache(key, stored);
    const newest = stored[stored.length - 1];
    if (newest?.created_at) messageCursorRef.current[key] = newest.created_at;
  }, [session?.user.id, target?.id, target?.kind, messages]);

  const loadMessages = useCallback(async (selected: Target, mode: 'initial' | 'delta' = 'initial') => {
    const userId = session?.user.id;
    if (!userId) return;
    const key = targetCacheKey(userId, selected);
    const table = selected.kind === 'dm' ? 'private_messages'
      : selected.kind === 'group' ? 'group_messages' : 'channel_messages';
    const column = selected.kind === 'dm' ? 'conversation_id'
      : selected.kind === 'group' ? 'group_id' : 'channel_id';
    const cursor = messageCursorRef.current[key];
    if (mode === 'delta' && !cursor) mode = 'initial';

    let messageQuery = db.from(table).select('*').eq(column, selected.id).is('deleted_at', null);
    if (mode === 'delta' && cursor) {
      messageQuery = messageQuery.gte('created_at', cursor).order('created_at', { ascending: true }).limit(100);
    } else {
      messageQuery = messageQuery.order('created_at', { ascending: false }).limit(250);
    }
    const peerRequest = selected.kind === 'dm' && mode === 'initial'
      ? db.from('conversation_members').select('user_id,last_read_at')
          .eq('conversation_id', selected.id).neq('user_id', userId).maybeSingle()
      : Promise.resolve({ data: null, error: null });
    const [messageResult, peerResult] = await Promise.all([messageQuery, peerRequest]);
    if (messageResult.error) {
      console.warn('NEXOR message sync failed:', messageResult.error);
      if (activeTargetMatches(activeTargetRef.current, selected) && mode === 'initial') {
        setToast('پیام‌ها از حافظه نمایش داده می‌شوند؛ همگام‌سازی سرور ناموفق بود.');
      }
      return;
    }

    const rows = mode === 'initial' ? (messageResult.data || []).slice().reverse() : (messageResult.data || []);
    const existing = mode === 'initial' ? readNexorCache<ChatMessage[]>(key, []) : [];
    const knownIds = mode === 'initial'
      ? new Set(existing.map((message: ChatMessage) => message.id))
      : (messageSeenIdsRef.current[key] || new Set<string>());
    const newRows = rows.filter((message: any) => !knownIds.has(message.id));
    if (mode === 'delta' && newRows.length === 0) return;
    const rowsToEnrich = mode === 'initial' ? rows : newRows;
    const senderIds: string[] = Array.from(new Set<string>(
      rowsToEnrich.map((message: any) => String(message.sender_id || '')).filter((id: string) => id.length > 0)
    )).filter((id: string) => !profileCache.current[id]);
    const attachmentPaths = Array.from(new Set(newRows.map((message: any) => message.attachment_path).filter(Boolean)));
    const [peopleResult, signedResult] = await Promise.all([
      senderIds.length
        ? db.from('profiles').select('id,username,display_name,avatar_url,role,is_verified,vip_until,premium_until').in('id', senderIds)
        : Promise.resolve({ data: [], error: null }),
      attachmentPaths.length
        ? db.storage.from('nexor-media').createSignedUrls(attachmentPaths, 3600)
        : Promise.resolve({ data: [], error: null })
    ]);
    (peopleResult.data || []).forEach((person: Person) => { profileCache.current[person.id] = person; });
    const signedMap: Record<string, string> = {};
    (signedResult.data || []).forEach((item: any) => {
      if (item.path && item.signedUrl) signedMap[item.path] = item.signedUrl;
    });
    const peerLastReadAt = peerResult.data?.last_read_at || null;
    const enriched = rowsToEnrich.map((message: any) => ({
      ...message,
      profile: profileCache.current[message.sender_id] || null,
      attachment_url: message.attachment_path ? signedMap[message.attachment_path] || message.attachment_url || null : null,
      readByPeer: !!peerLastReadAt && message.sender_id === userId &&
        new Date(peerLastReadAt).getTime() >= new Date(message.created_at).getTime()
    }));
    if (!activeTargetMatches(activeTargetRef.current, selected)) return;

    const merged = mode === 'initial' ? mergeChatMessages(existing, enriched) : enriched;
    setMessages((current: ChatMessage[]) => mergeChatMessages(current, merged));
    const newest = [...merged].sort((a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    )[0];
    if (newest?.created_at) {
      messageCursorRef.current[key] =
        !cursor || new Date(newest.created_at).getTime() > new Date(cursor).getTime() ? newest.created_at : cursor;
    } else if (mode === 'initial' && !messageCursorRef.current[key]) {
      // Mark an empty conversation as initially loaded so the 1-second sync never repeats the full history query.
      messageCursorRef.current[key] = '1970-01-01T00:00:00.000Z';
    }
    if (!messageSeenIdsRef.current[key]) messageSeenIdsRef.current[key] = new Set<string>();
    newRows.forEach((message: any) => messageSeenIdsRef.current[key].add(message.id));

    if (selected.kind === 'dm' && rows.length) {
      const newestIncoming = rows.filter((row: any) => row.sender_id !== userId)
        .sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())[0];
      if (newestIncoming) {
        setDms((items: any[]) => items.map(item => item.id === selected.id ? {
          ...item, last_message: newestIncoming, updated_at: newestIncoming.created_at, unread: 0
        } : item));
      }
    }

    if (rows.length || mode === 'initial') {
      const readTable = selected.kind === 'dm' ? 'conversation_members'
        : selected.kind === 'group' ? 'group_members' : 'channel_members';
      const readColumn = selected.kind === 'dm' ? 'conversation_id'
        : selected.kind === 'group' ? 'group_id' : 'channel_id';
      db.from(readTable).update({ last_read_at: new Date().toISOString() })
        .eq(readColumn, selected.id).eq('user_id', userId)
        .then(({ error }: any) => { if (error) console.warn('NEXOR read receipt update failed:', error.message); });
    }
  }, [session?.user.id]);

  useEffect(() => {
    const userId = session?.user.id;
    if (!userId || !target) return;
    const key = targetCacheKey(userId, target);
    activeTargetRef.current = target;
    messagesTargetKeyRef.current = key;
    const cached = readNexorCache<ChatMessage[]>(key, []);
    if (cached.length) {
      cached.forEach(message => {
        if (message.profile?.id) profileCache.current[message.profile.id] = message.profile;
      });
      setMessages(cached.map(message => ({ ...message, attachment_url: null })));
      messageCursorRef.current[key] = cached[cached.length - 1].created_at;
      messageSeenIdsRef.current[key] = new Set(cached.map(message => message.id));
      const paths = Array.from(new Set(cached.map(message => message.attachment_path).filter(Boolean))) as string[];
      if (paths.length) {
        db.storage.from('nexor-media').createSignedUrls(paths, 3600).then(({ data, error }: any) => {
          if (error || !activeTargetMatches(activeTargetRef.current, target)) return;
          const signed: Record<string, string> = {};
          (data || []).forEach((item: any) => { if (item.path && item.signedUrl) signed[item.path] = item.signedUrl; });
          setMessages(items => items.map(message => message.attachment_path && signed[message.attachment_path]
            ? { ...message, attachment_url: signed[message.attachment_path] } : message));
        });
      }
    } else {
      setMessages([]);
      delete messageCursorRef.current[key];
      messageSeenIdsRef.current[key] = new Set<string>();
    }
    if (activeChannel.current) db.removeChannel(activeChannel.current);

    const table = target.kind === 'dm' ? 'private_messages'
      : target.kind === 'group' ? 'group_messages' : 'channel_messages';
    const column = target.kind === 'dm' ? 'conversation_id'
      : target.kind === 'group' ? 'group_id' : 'channel_id';
    let pollBusy = false;
    const syncNewOnly = async () => {
      if (pollBusy || !activeTargetMatches(activeTargetRef.current, target)) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      pollBusy = true;
      try {
        if (!messageCursorRef.current[key]) await loadMessages(target, 'initial');
        else await loadMessages(target, 'delta');
      } finally { pollBusy = false; }
    };

    const applyMessageEvent = async (payload: any) => {
      if (!activeTargetMatches(activeTargetRef.current, target)) return;
      const row = payload.eventType === 'DELETE' ? payload.old : payload.new;
      if (!row?.id) return;
      if (payload.eventType === 'DELETE' || row.deleted_at) {
        setMessages((items: ChatMessage[]) => items.filter(item => item.id !== row.id));
        return;
      }
      let author = profileCache.current[row.sender_id] || null;
      if (!author && row.sender_id) {
        const lookup = await db.from('profiles')
          .select('id,username,display_name,avatar_url,role,is_verified,vip_until,premium_until')
          .eq('id', row.sender_id).maybeSingle();
        if (lookup.data) { author = lookup.data as Person; profileCache.current[row.sender_id] = author; }
      }
      let attachmentUrl: string | null = null;
      if (row.attachment_path) {
        const signed = await db.storage.from('nexor-media').createSignedUrl(row.attachment_path, 3600);
        attachmentUrl = signed.data?.signedUrl || null;
      }
      if (!activeTargetMatches(activeTargetRef.current, target)) return;
      const nextMessage: ChatMessage = { ...row, profile: author, attachment_url: attachmentUrl, readByPeer: false };
      setMessages((items: ChatMessage[]) => {
        const merged = mergeChatMessages(items, [nextMessage]);
        return merged;
      });
      const currentCursor = messageCursorRef.current[key];
      if (!currentCursor || new Date(row.created_at).getTime() > new Date(currentCursor).getTime()) {
        messageCursorRef.current[key] = row.created_at;
      }
      if (!messageSeenIdsRef.current[key]) messageSeenIdsRef.current[key] = new Set<string>();
      messageSeenIdsRef.current[key].add(row.id);
      if (target.kind === 'dm') {
        setDms((items: any[]) => items.map(item => item.id === target.id ? {
          ...item, last_message: row, updated_at: row.created_at, unread: 0
        } : item));
      }
    };
    let liveChannel = db.channel('nexor-' + target.kind + '-' + target.id)
      .on('postgres_changes', { event: '*', schema: 'public', table, filter: column + '=eq.' + target.id }, applyMessageEvent);
    if (target.kind === 'dm') {
      liveChannel = liveChannel.on('postgres_changes', {
        event: 'UPDATE', schema: 'public', table: 'conversation_members', filter: 'conversation_id=eq.' + target.id
      }, (payload: any) => {
        if (payload.new?.user_id === session.user.id || !payload.new?.last_read_at) return;
        const readAt = new Date(payload.new.last_read_at).getTime();
        setMessages((items: ChatMessage[]) => items.map(item =>
          item.sender_id === session.user.id && new Date(item.created_at).getTime() <= readAt ? { ...item, readByPeer: true } : item
        ));
      });
    }
    activeChannel.current = liveChannel.subscribe((status: string) => {
      if (status === 'SUBSCRIBED') syncNewOnly();
      else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') setToast('اتصال لحظه‌ای قطع شد؛ دریافت پیام جدید هر ثانیه ادامه دارد.');
    });
    const pollTimer = window.setInterval(syncNewOnly, 1000);
    window.addEventListener('online', syncNewOnly);
    const onVisible = () => {
      if (document.visibilityState === 'visible') syncNewOnly();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(pollTimer);
      window.removeEventListener('online', syncNewOnly);
      document.removeEventListener('visibilitychange', onVisible);
      messageLoadId.current += 1;
      if (activeChannel.current) { db.removeChannel(activeChannel.current); activeChannel.current = null; }
      if (activeTargetMatches(activeTargetRef.current, target)) activeTargetRef.current = null;
    };
  }, [target?.id, target?.kind, session?.user.id, loadMessages]);

  useEffect(() => {
    if (!session || !target || target.kind !== 'group' || !target.joined) {
      setWarbotData(null);
      setWarbotLoading(false);
      setWarbotOpen(false);
      return;
    }
    if (!warbotOpen) { setWarbotLoading(false); return; }
    let active = true;
    const refreshWarbot = async () => {
      const { data, error } = await db.rpc('group_warbot_status', { p_group_id: target.id });
      if (!active) return;
      if (error) {
        console.warn('NEXOR WARBOT status unavailable:', error.message);
        setWarbotData(null);
        setWarbotLoading(false);
        return;
      }
      setWarbotData(data as WarbotSnapshot);
      setWarbotLoading(false);
    };
    setWarbotLoading(true);
    refreshWarbot();
    const gameChannel = db.channel('nexor-warbot-' + target.id)
      .on('postgres_changes', {
        event: '*', schema: 'public', table: 'group_warbot_games', filter: 'group_id=eq.' + target.id
      }, () => { refreshWarbot(); })
      .subscribe();
    return () => {
      active = false;
      db.removeChannel(gameChannel);
    };
  }, [target?.id, target?.kind, target?.joined, session?.user.id, warbotOpen]);

  const actWarbot = async (action: string) => {
    if (!target || target.kind !== 'group' || !session || warbotBusy) return;
    setWarbotBusy(action);
    try {
      const { data, error } = await db.rpc('group_warbot_action', {
        p_group_id: target.id, p_action: action
      });
      if (error) throw error;
      setWarbotData(data as WarbotSnapshot);
    } catch (error: any) {
      setToast('ربات NEXOR: ' + (error?.message || 'انجام عملیات ناموفق بود.'));
    } finally {
      setWarbotBusy(null);
    }
  };

  const openWarbot = () => {
    if (!target || target.kind !== 'group' || !target.joined) return;
    setWarbotOpen(true);
    actWarbot('start');
  };

  useEffect(() => {
    if (!target || !session || !messages.length) {
      setReactionMap({});
      return;
    }
    const ids = messages.map(message => message.id).filter(id => !id.startsWith('pending-'));
    if (!ids.length) {
      setReactionMap({});
      return;
    }
    let active = true;
    const refresh = async () => {
      const { data, error } = await db.from('message_reactions')
        .select('target_message_id,emoji,user_id')
        .eq('target_type', target.kind).in('target_message_id', ids);
      if (!active || error) return;
      const grouped: Record<string, Record<string, { emoji: string; count: number; reacted: boolean }>> = {};
      (data || []).forEach((row: any) => {
        if (!grouped[row.target_message_id]) grouped[row.target_message_id] = {};
        if (!grouped[row.target_message_id][row.emoji]) {
          grouped[row.target_message_id][row.emoji] = { emoji: row.emoji, count: 0, reacted: false };
        }
        grouped[row.target_message_id][row.emoji].count += 1;
        if (row.user_id === session.user.id) grouped[row.target_message_id][row.emoji].reacted = true;
      });
      const next: Record<string, Array<{ emoji: string; count: number; reacted: boolean }>> = {};
      Object.keys(grouped).forEach(id => { next[id] = Object.values(grouped[id]); });
      setReactionMap(next);
    };
    refresh();
    const timer = window.setInterval(refresh, 7000);
    return () => { active = false; window.clearInterval(timer); };
  }, [target?.id, target?.kind, session?.user.id, messages.map(message => message.id).join('|')]);

  useEffect(() => {
    if (!target || target.kind !== 'channel' || !session?.user.id) return;
    let active = true;
    const refreshSeen = async () => {
      const ids = messages.filter(message => message.sender_id === session.user.id && !message.id.startsWith('pending-')).map(message => message.id);
      if (!ids.length) return;
      const { data, error } = await db.rpc('channel_seen_counts', { p_channel_id: target.id, p_message_ids: ids });
      if (!active || error) return;
      const counts: Record<string, number> = {};
      (data || []).forEach((row: any) => { counts[row.message_id] = Number(row.seen_count || 0); });
      setMessages(current => current.map(message => counts[message.id] === undefined ? message : { ...message, seenCount: counts[message.id] }));
    };
    refreshSeen();
    const timer = window.setInterval(refreshSeen, 5000);
    return () => { active = false; window.clearInterval(timer); };
  }, [target?.id, target?.kind, session?.user.id, messages.map(message => message.id).join('|')]);

  const loadSpaceMembers = useCallback(async (selected: Target | null) => {
    if (!selected || selected.kind === 'dm') { setSpaceMembers([]); return; }
    const userId = session?.user.id;
    const memberCacheKey = userId ? cacheKey(userId, 'members:' + selected.kind + ':' + selected.id) : '';
    if (memberCacheKey) {
      const cached = readNexorCache<any[]>(memberCacheKey, []);
      if (cached.length) setSpaceMembers(cached);
    }
    const table = selected.kind === 'group' ? 'group_members' : 'channel_members';
    const column = selected.kind === 'group' ? 'group_id' : 'channel_id';
    const result = await db.from(table).select('user_id,role,joined_at').eq(column, selected.id).order('joined_at', { ascending: true });
    if (result.error) {
      console.warn('NEXOR members refresh failed; cached members remain visible:', result.error);
      return;
    }
    const ids = (result.data || []).map((row: any) => row.user_id);
    const people = ids.length ? await db.from('profiles')
      .select('id,username,display_name,avatar_url,is_verified,vip_until,premium_until,role').in('id', ids) : { data: [] };
    const map: Record<string, Person> = {};
    (people.data || []).forEach((p: Person) => { map[p.id] = p; });
    const items = (result.data || []).map((row: any) => ({
      ...(map[row.user_id] || { id: row.user_id, username: 'user' }),
      memberRole: row.role,
      joinedAt: row.joined_at
    }));
    setSpaceMembers(items);
    if (memberCacheKey) writeNexorCache(memberCacheKey, items);
  }, [session?.user.id]);

  const manageSpaceMember = async (person: any, action: 'remove' | 'role', role?: string) => {
    if (!target || (target.kind !== 'group' && target.kind !== 'channel')) return;
    const fn = target.kind === 'group' ? 'manage_group_member' : 'manage_channel_member';
    const args = target.kind === 'group'
      ? { p_group_id: target.id, p_user_id: person.id, p_action: action, p_role: role || 'member' }
      : { p_channel_id: target.id, p_user_id: person.id, p_action: action, p_role: role || 'subscriber' };
    const { error } = await db.rpc(fn, args);
    if (error) setToast('مدیریت عضو انجام نشد: ' + error.message);
    else {
      setToast(action === 'remove' ? 'عضو حذف شد.' : 'نقش عضو تغییر کرد.');
      loadSpaceMembers(target);
      if (session?.user.id) refreshLists(session.user.id);
    }
  };

  const copySpacePublicLink = async () => {
    if (!target || (target.kind !== 'group' && target.kind !== 'channel')) return;
    const item = target.kind === 'group' ? groups.find((x: any) => x.id === target.id) : channels.find((x: any) => x.id === target.id);
    if (!target.isPublic || !item?.slug) { setToast('این فضا خصوصی است؛ از لینک دعوت استفاده کن.'); return; }
    const link = makeNexorLink(target.kind.toUpperCase() + '/' + encodeURIComponent(item.slug));
    await navigator.clipboard.writeText(link);
    setToast('لینک عمومی کپی شد.');
  };

  const publishAnnouncement = async () => {
    const title = window.prompt('عنوان اطلاعیه');
    if (!title || title.trim().length < 2) return;
    const body = window.prompt('متن اطلاعیه');
    if (!body || body.trim().length < 2) return;
    await ownerAction('owner_save_announcement', {
      p_title: title.trim(), p_body: body.trim(), p_is_published: true,
      p_starts_at: null, p_ends_at: null, p_announcement_id: null
    }, 'اطلاعیه منتشر شد.');
  };

  useEffect(() => {
    if (!target || target.kind === 'dm') { setSpaceMembers([]); setShowMembers(false); return; }
    loadSpaceMembers(target);
  }, [target?.id, target?.kind, loadSpaceMembers]);

  useEffect(() => {
    let alive = true;
    let sessionReceived = false;
    const bootTimeout = window.setTimeout(() => {
      if (!alive || sessionReceived) return;
      // Never leave the app on an endless startup screen if session storage is delayed.
      setBooting(false);
      setNotice('بازیابی نشست زمان‌بر شده است؛ صفحه ورود نمایش داده شد. اتصال اینترنت را بررسی کن.');
    }, 10000);

    const finishSession = (next: Session | null) => {
      if (!alive) return;
      sessionReceived = true;
      window.clearTimeout(bootTimeout);
      setSession(next);
      setBooting(false);
    };

    db.auth.getSession().then(({ data, error }: any) => {
      if (!alive) return;
      finishSession(data?.session || null);
      if (error) setNotice('بازیابی نشست ناموفق بود: ' + error.message);
    }).catch((error: any) => {
      if (!alive) return;
      finishSession(null);
      setNotice('خطا در بازیابی نشست: ' + (error?.message || 'خطای نامشخص'));
    });

    const { data } = db.auth.onAuthStateChange((_event: string, next: Session | null) => finishSession(next));
    return () => {
      alive = false;
      window.clearTimeout(bootTimeout);
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!session?.user.id) {
      setProfile(null); setIsOwner(false); setTarget(null); setMessages([]);
      return;
    }
    loadProfile(session.user.id);
  }, [session?.user.id, loadProfile]);

  useEffect(() => {
    if (!session?.user.id) return;
    const heartbeat = async () => {
      await db.from('online_presence').upsert({
        user_id: session.user.id, room_id: null, last_seen: new Date().toISOString(), is_online: true
      }, { onConflict: 'user_id' });
      const { count } = await db.from('online_presence').select('user_id', { count: 'exact', head: true })
        .eq('is_online', true).gte('last_seen', new Date(Date.now() - 120000).toISOString());
      setOnlineCount(count || 0);
    };
    heartbeat();
    const timer = window.setInterval(heartbeat, 30000);
    return () => {
      window.clearInterval(timer);
      db.from('online_presence').update({ is_online: false, last_seen: new Date().toISOString() }).eq('user_id', session.user.id);
    };
  }, [session?.user.id]);

  useEffect(() => {
    const userId = session?.user.id;
    if (!userId) return;
    let refreshTimer: number | null = null;
    const scheduleListRefresh = () => {
      if (refreshTimer !== null) window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(() => {
        refreshTimer = null;
        refreshLists(userId);
      }, 250);
    };
    const inboxChannel = db.channel('nexor-inbox-live-' + userId)
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'private_messages'
      }, (payload: any) => {
        const row = payload.new;
        if (!row?.conversation_id) return;
        setDms((items: any[]) => {
          const active = activeTargetMatches(activeTargetRef.current, {
            id: row.conversation_id, kind: 'dm', title: ''
          });
          const next = items.map(item => {
            if (item.id !== row.conversation_id) return item;
            const isIncoming = row.sender_id !== userId;
            return {
              ...item,
              last_message: row,
              updated_at: row.created_at || item.updated_at,
              unread: active ? 0 : item.unread + (isIncoming ? 1 : 0)
            };
          });
          return next.sort((a, b) =>
            new Date(b.last_message?.created_at || b.updated_at || 0).getTime() -
            new Date(a.last_message?.created_at || a.updated_at || 0).getTime()
          );
        });
      })
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'group_messages'
      }, (payload: any) => {
        const row = payload.new;
        if (!row?.group_id) return;
        setGroups(items => items.map(group => group.id === row.group_id
          ? { ...group, last_message: row, last_activity_at: row.created_at } : group));
      })
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'channel_messages'
      }, (payload: any) => {
        const row = payload.new;
        if (!row?.channel_id) return;
        setChannels(items => items.map(channel => channel.id === row.channel_id
          ? { ...channel, last_message: row, last_activity_at: row.created_at } : channel));
      })
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'conversation_members', filter: 'user_id=eq.' + userId
      }, scheduleListRefresh)
      .on('postgres_changes', {
        event: 'DELETE', schema: 'public', table: 'conversation_members'
      }, scheduleListRefresh)
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'group_members', filter: 'user_id=eq.' + userId
      }, scheduleListRefresh)
      .on('postgres_changes', {
        event: 'DELETE', schema: 'public', table: 'group_members'
      }, scheduleListRefresh)
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'channel_members', filter: 'user_id=eq.' + userId
      }, scheduleListRefresh)
      .on('postgres_changes', {
        event: 'DELETE', schema: 'public', table: 'channel_members'
      }, scheduleListRefresh)
      .subscribe((status: string) => {
        if (status === 'SUBSCRIBED') scheduleListRefresh();
        else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.warn('NEXOR inbox realtime reconnecting; cached lists stay visible.');
        }
      });
    return () => {
      if (refreshTimer !== null) window.clearTimeout(refreshTimer);
      db.removeChannel(inboxChannel);
    };
  }, [session?.user.id, refreshLists]);

  // Conversation synchronization is handled by the cached delta-sync effect above.


  useEffect(() => {
    const raw = normalizeNexorRoute(window.location.hash);
    if (!session || !raw.startsWith('#/invite/')) return;
    const token = decodeURIComponent(raw.slice('#/invite/'.length));
    if (token.length < 24) return;
    db.rpc('accept_invitation', { p_token: token }).then(({ data, error }: any) => {
      if (error) setToast('لینک دعوت نامعتبر یا منقضی شده است: ' + error.message);
      else {
        setToast('عضویت با موفقیت انجام شد.');
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
        refreshLists(session.user.id);
        if (data?.entity_type === 'group') setTarget({ id: data.entity_id, kind: 'group', title: 'گروه جدید', joined: true });
        if (data?.entity_type === 'channel') setTarget({ id: data.entity_id, kind: 'channel', title: 'کانال جدید', joined: true });
      }
    });
  }, [session?.user.id, refreshLists]);

  useEffect(() => {
    if (!session?.user.id) return;
    const raw = normalizeNexorRoute(window.location.hash);
    if (raw.startsWith('#/user/')) {
      const handle = decodeURIComponent(raw.slice('#/user/'.length)).replace(/^@/, '').toLowerCase();
      db.from('profiles').select('id,username,display_name,avatar_url,bio,is_verified,vip_until,premium_until')
        .eq('username', handle).maybeSingle().then(({ data, error }: any) => {
          if (error || !data) setToast('این پروفایل پیدا نشد.');
          else setPublicProfile(data);
        });
      return;
    }
    const openPublicSpace = async (kind: 'group' | 'channel', slug: string) => {
      const table = kind === 'group' ? 'groups' : 'channels';
      const memberTable = kind === 'group' ? 'group_members' : 'channel_members';
      const key = kind === 'group' ? 'group_id' : 'channel_id';
      const { data, error } = await db.from(table)
        .select('id,name,slug,description,is_public,owner_id,external_link')
        .eq('slug', slug).maybeSingle();
      if (error || !data) {
        setToast('این فضا خصوصی است یا لینک آن معتبر نیست. برای فضای خصوصی از لینک دعوت استفاده کن.');
        return;
      }
      const membership = await db.from(memberTable).select('role').eq(key, data.id).eq('user_id', session.user.id).maybeSingle();
      const platformOwner = isOwner;
      if (!data.is_public && !membership.data && data.owner_id !== session.user.id && !platformOwner) {
        setToast('این فضا خصوصی است؛ برای ورود به لینک دعوت معتبر نیاز داری.');
        return;
      }
      const joined = !!membership.data || data.owner_id === session.user.id || platformOwner;
      setTarget({
        id: data.id, kind, title: data.name, isPublic: data.is_public,
        joined, role: membership.data?.role || (joined ? 'owner' : undefined)
      });
      setTab(kind === 'group' ? 'groups' : 'channels');
    };
    if (raw.startsWith('#/group/')) {
      openPublicSpace('group', decodeURIComponent(raw.slice('#/group/'.length)));
    } else if (raw.startsWith('#/channel/')) {
      openPublicSpace('channel', decodeURIComponent(raw.slice('#/channel/'.length)));
    }
  }, [session?.user.id, isOwner]);

  useEffect(() => {
    messageEnd.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const authEmailFromUsername = (value: string) => value.trim().toLowerCase() + '@login.nexor-chat.invalid';

  const submitUsernameAuth = async () => {
    const username = authUsername.trim().toLowerCase();
    if (!/^[a-z0-9_]{3,24}$/.test(username)) {
      setToast('شناسه باید ۳ تا ۲۴ نویسه و شامل حروف انگلیسی، عدد یا زیرخط باشد.');
      return;
    }
    if (authPassword.length < 8) {
      setToast('رمز عبور باید حداقل ۸ نویسه داشته باشد.');
      return;
    }

    setAuthBusy(true);
    try {
      const email = authEmailFromUsername(username);
      if (authRegister) {
        const { data: existing } = await db.from('profiles')
          .select('id').eq('username', username).maybeSingle();
        if (existing) {
          setToast('این شناسه قبلاً انتخاب شده است. شناسه دیگری وارد کن.');
          return;
        }
        const { data, error } = await db.auth.signUp({
          email,
          password: authPassword,
          options: { data: { username, display_name: username } }
        });
        if (error) {
          const message = /already registered|already exists/i.test(error.message)
            ? 'این شناسه قبلاً ثبت شده است؛ از بخش ورود استفاده کن.'
            : error.message;
          setToast('ثبت‌نام کامل نشد: ' + message);
        } else if (!data.session) {
          setToast('حساب ثبت شد؛ برای ورود بدون ایمیل باید تأیید ایمیل در تنظیمات حساب غیرفعال باشد.');
        } else {
          setToast('حساب شما آماده است. به NEXOR خوش آمدی.');
        }
      } else {
        const { error } = await db.auth.signInWithPassword({ email, password: authPassword });
        if (error) setToast('ورود انجام نشد؛ شناسه و رمز عبور را بررسی کن.');
        else setToast('ورود موفق بود. خوش آمدی.');
      }
    } catch (error: any) {
      setToast('ارتباط با سرویس ورود برقرار نشد: ' + (error?.message || 'خطای نامشخص'));
    } finally {
      setAuthBusy(false);
    }
  };

  const signInLegacy = async () => {
    if (!legacyEmail.trim() || !legacyPassword) { setToast('ایمیل و رمز حساب قبلی را وارد کن.'); return; }
    setAuthBusy(true);
    try {
      const { error } = await db.auth.signInWithPassword({ email: legacyEmail.trim(), password: legacyPassword });
      if (error) setToast('ورود حساب قبلی ناموفق بود: ' + error.message);
      else setToast('حساب قبلی وارد شد؛ پروفایل و دسترسی مالک حفظ می‌شود.');
    } catch (error: any) {
      setToast('ارتباط با سرویس ورود برقرار نشد: ' + (error?.message || 'خطای نامشخص'));
    } finally { setAuthBusy(false); }
  };

  const openDm = async (person: Person) => {
    if (!session) return;
    const { data, error } = await db.rpc('create_private_conversation', { p_other_user: person.id });
    if (error) { setToast('ساخت گفتگوی خصوصی ناموفق بود: ' + error.message); return; }
    setTarget({ id: data, kind: 'dm', title: person.display_name || '@' + person.username, peerId: person.id });
    setTab('inbox');
    await refreshLists(session.user.id);
  };

  const doSearch = async () => {
    const q = searchText.trim();
    if (q.length < 2) { setToast('برای جستجو حداقل دو حرف وارد کن.'); return; }
    const safe = q.replace(/[%,()]/g, ' ').trim();
    if (safe.length < 2) { setToast('عبارت جستجو معتبر نیست.'); return; }
    setSearching(true);
    try {
      const [byUsername, byName, groupRows, channelRows] = await Promise.all([
        db.from('profiles').select('id,username,display_name,avatar_url,bio,is_verified,vip_until,premium_until,role').ilike('username', '%' + safe + '%').limit(25),
        db.from('profiles').select('id,username,display_name,avatar_url,bio,is_verified,vip_until,premium_until,role').ilike('display_name', '%' + safe + '%').limit(25),
        db.from('groups').select('id,name,slug,description,is_public,owner_id,external_link,avatar_path').eq('is_public', true).ilike('name', '%' + safe + '%').limit(20),
        db.from('channels').select('id,name,slug,description,is_public,owner_id,external_link,avatar_path,allow_comments').eq('is_public', true).ilike('name', '%' + safe + '%').limit(20)
      ]);
      const firstError = byUsername.error || byName.error || groupRows.error || channelRows.error;
      if (firstError) throw firstError;
      const peopleMap: Record<string, Person> = {};
      [...(byUsername.data || []), ...(byName.data || [])].forEach((p: Person) => { peopleMap[p.id] = p; });
      setSearchUsers(Object.values(peopleMap));
      setSearchGroups(groupRows.data || []);
      setSearchChannels(channelRows.data || []);
    } catch (error: any) {
      setToast('جستجو انجام نشد: ' + (error?.message || 'خطای نامشخص'));
    } finally { setSearching(false); }
  };

  const createSpace = async (kind: 'group' | 'channel') => {
    const name = window.prompt(kind === 'group' ? 'نام گروه جدید' : 'نام کانال جدید');
    if (!name?.trim()) return;
    const description = window.prompt('توضیحات کوتاه (اختیاری)') || '';
    const visibility = window.confirm('این فضا عمومی باشد؟\nOK = عمومی / Cancel = خصوصی');
    const fn = kind === 'group' ? 'create_group' : 'create_channel';
    const { data, error } = await db.rpc(fn, {
      p_name: name.trim(), p_description: description, p_is_public: visibility
    });
    if (error) { setToast('ساخت فضا ناموفق بود: ' + error.message); return; }
    await refreshLists(session!.user.id);
    setTarget({ id: data, kind, title: name.trim(), isPublic: visibility, joined: true, role: 'owner' });
    setTab(kind === 'group' ? 'groups' : 'channels');
    setToast(kind === 'group' ? 'گروه ساخته شد.' : 'کانال ساخته شد.');
  };

  const joinSpace = async (kind: 'group' | 'channel', id: string) => {
    const fn = kind === 'group' ? 'join_public_group' : 'join_public_channel';
    const { error } = await db.rpc(fn, kind === 'group' ? { p_group_id: id } : { p_channel_id: id });
    if (error) { setToast('عضویت ناموفق بود: ' + error.message); return; }
    await refreshLists(session!.user.id);
    const list = kind === 'group' ? groups : channels;
    const found = list.find((r: any) => r.id === id);
    setTarget({ id, kind, title: found?.name || 'فضای NEXOR', isPublic: true, joined: true, role: 'member', externalLink: found?.external_link || null });
  };

  const copyInvite = async () => {
    if (!target) return;
    const { data, error } = await db.rpc('create_invitation', {
      p_entity_type: target.kind, p_entity_id: target.id,
      p_expires_at: new Date(Date.now() + 7 * 86400000).toISOString(), p_max_uses: null
    });
    if (error) { setToast('ساخت لینک دعوت ناموفق بود: ' + error.message); return; }
    const link = makeNexorLink('INVITE/' + encodeURIComponent(data));
    await navigator.clipboard.writeText(link);
    setToast('لینک دعوت ۷ روزه کپی شد.');
  };

  const sendMessage = async () => {
    if (!target || !session || sending) return;
    const textToSend = compose.trim();
    if (replyTarget && !reportBotTarget && ['گزارش ربات', '/report', '@reportbot'].includes(textToSend.toLowerCase())) {
      setReportBotTarget(replyTarget);
      setReplyTarget(null);
      setCompose('');
      setToast('🤖 ربات گزارش: لطفاً متن خود را بنویسید.');
      return;
    }
    if (reportBotTarget) {
      if (!textToSend) return;
      if (textToSend.length < 3 || textToSend.length > 1000) {
        setToast('متن گزارش باید بین ۳ تا ۱۰۰۰ نویسه باشد.');
        return;
      }
      setSending(true);
      const reportType = target.kind === 'dm' ? 'private_message' : target.kind === 'group' ? 'group_message' : 'channel_message';
      try {
        const { error } = await db.from('reports').insert({
          reporter_id: session.user.id,
          target_type: reportType,
          target_id: reportBotTarget.id,
          reason: textToSend,
          details: 'ارسال‌شده از ربات گزارش NEXOR · متن پیام: ' + (reportBotTarget.body || '').slice(0, 700)
        });
        if (error) throw error;
        setReportBotTarget(null);
        setCompose('');
        setFile(null);
        setToast('گزارش به مالک ارسال شد. ممنون از اطلاع‌رسانی شما.');
      } catch (error: any) {
        setToast('ارسال گزارش ناموفق بود: ' + (error?.message || 'خطای نامشخص'));
      } finally {
        setSending(false);
      }
      return;
    }
    if (!textToSend && !file) return;
    if (target.kind === 'channel' && !['owner','admin'].includes(target.role || '')) {
      setToast('فقط مدیران کانال اجازه انتشار پست دارند.');
      return;
    }
    if (file && !activePremium(profile?.premium_until)) {
      setToast('ارسال عکس و فایل فقط برای کاربران پرمیوم فعال است.');
      return;
    }
    setSending(true);
    const selected = target;
    const body = compose.trim();
    if ((isPremiumSticker(body) || hasPremiumEmoji(body)) && !activePremium(profile?.premium_until)) {
      setToast('ارسال استیکرهای ویژه فقط برای اعضای پرمیوم فعال است.');
      setSending(false);
      return;
    }
    const selectedFile = file;
    const pendingId = 'pending-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
    const optimisticMessage: ChatMessage = {
      id: pendingId, sender_id: session.user.id, body, created_at: new Date().toISOString(), profile, readByPeer: false
    };
    if (!selectedFile) setMessages((items: ChatMessage[]) => [...items, optimisticMessage]);
    let attachmentPath: string | null = null;
    let attachmentType: string | null = null;
    try {
      if (selectedFile) {
        const folder = selected.kind === 'dm' ? 'dm' : selected.kind === 'group' ? 'groups' : 'channels';
        const safeName = selectedFile.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-90);
        attachmentPath = folder + '/' + selected.id + '/' + session.user.id + '/' + Date.now() + '-' + safeName;
        const upload = await db.storage.from('nexor-media').upload(attachmentPath, selectedFile, {
          upsert: false, contentType: selectedFile.type || 'application/octet-stream'
        });
        if (upload.error) throw upload.error;
        attachmentType = selectedFile.type.startsWith('image/') ? 'image' : selectedFile.type.startsWith('video/') ? 'video' : selectedFile.type.startsWith('audio/') ? 'audio' : 'file';
      }
      const table = selected.kind === 'dm' ? 'private_messages' : selected.kind === 'group' ? 'group_messages' : 'channel_messages';
      const column = selected.kind === 'dm' ? 'conversation_id' : selected.kind === 'group' ? 'group_id' : 'channel_id';
      const payload: any = { [column]: selected.id, sender_id: session.user.id, body };
      if (replyTarget) payload.reply_to = replyTarget.id;
      if (attachmentPath) { payload.attachment_path = attachmentPath; payload.attachment_type = attachmentType; }
      const { data: savedMessage, error } = await db.from(table).insert(payload).select('*').single();
      if (error) throw error;
      let attachmentUrl: string | null = null;
      if (attachmentPath) {
        const signed = await db.storage.from('nexor-media').createSignedUrl(attachmentPath, 3600);
        attachmentUrl = signed.data?.signedUrl || null;
      }
      const confirmed: ChatMessage = {
        ...(savedMessage || payload), id: savedMessage?.id || pendingId,
        sender_id: session.user.id, body, created_at: savedMessage?.created_at || optimisticMessage.created_at,
        profile, attachment_url: attachmentUrl, readByPeer: false
      };
      if (activeTargetMatches(activeTargetRef.current, selected)) {
        setMessages((items: ChatMessage[]) => {
          const withoutPending = items.filter(item => item.id !== pendingId);
          const existing = withoutPending.findIndex(item => item.id === confirmed.id);
          if (existing >= 0) {
            const updated = withoutPending.slice();
            updated[existing] = { ...updated[existing], ...confirmed, profile };
            return updated;
          }
          return [...withoutPending, confirmed].sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()).slice(-250);
        });
        setCompose(''); setFile(null); setReplyTarget(null);
        const input = document.getElementById('attachment-input') as HTMLInputElement | null;
        if (input) input.value = '';
      }
    } catch (e: any) {
      if (activeTargetMatches(activeTargetRef.current, selected)) {
        setMessages((items: ChatMessage[]) => items.filter(item => item.id !== pendingId));
      }
      if (attachmentPath) await db.storage.from('nexor-media').remove([attachmentPath]).catch(() => undefined);
      setToast('ارسال پیام انجام نشد: ' + (e?.message || 'خطای نامشخص'));
    } finally { setSending(false); }
  };

  const saveProfile = async () => {
    if (!session) return;
    const handle = newUsername.trim().toLowerCase();
    if (!/^[a-z0-9_]{3,24}$/.test(handle)) {
      setToast('نام کاربری باید ۳ تا ۲۴ حرف انگلیسی، عدد یا زیرخط باشد.');
      return;
    }

    const previousHandle = (profile?.username || '').toLowerCase();
    if (handle !== previousHandle) {
      const { data: duplicate, error: lookupError } = await db.from('profiles')
        .select('id').eq('username', handle).neq('id', session.user.id).maybeSingle();
      if (lookupError) { setToast('بررسی شناسه انجام نشد: ' + lookupError.message); return; }
      if (duplicate) { setToast('این شناسه قبلاً انتخاب شده است.'); return; }
    }

    let avatarUrl = profile?.avatar_url || null;
    if (avatarFile && !activePremium(profile?.premium_until)) {
      setToast('تغییر عکس پروفایل فقط برای کاربران پرمیوم فعال است.');
      return;
    }
    if (avatarFile) {
      const ext = (avatarFile.name.split('.').pop() || 'jpg').replace(/[^a-z0-9]/gi, '');
      const path = session.user.id + '/avatar-' + Date.now() + '.' + ext;
      const upload = await db.storage.from('nexor-avatars').upload(path, avatarFile, {
        upsert: false, contentType: avatarFile.type
      });
      if (upload.error) { setToast('بارگذاری تصویر ناموفق بود: ' + upload.error.message); return; }
      avatarUrl = db.storage.from('nexor-avatars').getPublicUrl(path).data.publicUrl;
    }

    const usernameLogin = (session.user.email || '').toLowerCase().endsWith('@login.nexor-chat.invalid');
    let authEmailChanged = false;
    if (usernameLogin && handle !== previousHandle) {
      const { error: authError } = await db.auth.updateUser({ email: authEmailFromUsername(handle) });
      if (authError) {
        setToast('به‌روزرسانی شناسه ورود انجام نشد: ' + authError.message);
        return;
      }
      authEmailChanged = true;
    }

    const { error } = await db.from('profiles').update({
      username: handle, display_name: displayName.trim().slice(0, 60),
      bio: bio.trim().slice(0, 250), avatar_url: avatarUrl
    }).eq('id', session.user.id);

    if (error) {
      if (authEmailChanged && previousHandle) {
        await db.auth.updateUser({ email: authEmailFromUsername(previousHandle) });
      }
      setToast('ذخیره پروفایل ناموفق بود: ' + error.message);
    } else {
      setAvatarFile(null);
      await loadProfile(session.user.id);
      setToast('پروفایل ذخیره شد.');
    }
  };

  const reportMessage = async (message: ChatMessage) => {
    if (!session || !target) return;
    setReplyTarget(null);
    setReportBotTarget(message);
    setCompose('');
    setToast('🤖 ربات گزارش: لطفاً متن خود را بنویسید.');
  };

  const setSpaceExternalLink = async () => {
    if (!target || target.kind === 'dm' || !['owner', 'admin'].includes(target.role || '')) return;
    const entered = window.prompt('لینک بیرونی گروه یا کانال را وارد کن. برای حذف، کادر را خالی بگذار.', target.externalLink || '');
    if (entered === null) return;
    let link: string | null = null;
    if (entered.trim()) {
      try {
        const parsed = new URL(entered.trim());
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') throw new Error('protocol');
        link = parsed.toString();
      } catch {
        setToast('لینک معتبر نیست؛ آدرس باید با https:// یا http:// شروع شود.');
        return;
      }
    }
    const table = target.kind === 'group' ? 'groups' : 'channels';
    const { error } = await db.from(table).update({ external_link: link }).eq('id', target.id);
    if (error) {
      setToast('ذخیره لینک ناموفق بود: ' + error.message);
      return;
    }
    setTarget({ ...target, externalLink: link });
    if (target.kind === 'group') setGroups(items => items.map(item => item.id === target.id ? { ...item, external_link: link } : item));
    else setChannels(items => items.map(item => item.id === target.id ? { ...item, external_link: link } : item));
    setToast(link ? 'لینک گروه/کانال ذخیره شد.' : 'لینک حذف شد.');
  };

  const openSpaceEditor = () => {
    if (!target || target.kind === 'dm' || !['owner','admin'].includes(target.role || '')) {
      setToast('فقط مالک یا مدیر همین فضا می‌تواند مشخصات آن را ویرایش کند.');
      return;
    }
    const item = target.kind === 'group'
      ? groups.find((row: any) => row.id === target.id)
      : channels.find((row: any) => row.id === target.id);
    if (!item) { setToast('اطلاعات فضا پیدا نشد؛ فهرست را تازه‌سازی کن.'); return; }
    setTarget({
      ...target,
      title: item.name || target.title,
      slug: item.slug || '',
      description: item.description || '',
      avatarPath: item.avatar_path || null,
      externalLink: item.external_link || null,
      isPublic: !!item.is_public,
      allowComments: item.allow_comments
    });
    setSpaceEditorName(item.name || target.title || '');
    setSpaceEditorSlug(item.slug || '');
    setSpaceEditorDescription(item.description || '');
    setSpaceEditorLink(item.external_link || '');
    setSpaceEditorPublic(!!item.is_public);
    setSpaceEditorComments(target.kind === 'channel' ? item.allow_comments !== false : true);
    setSpaceAvatarFile(null);
    setSpaceEditorOpen(true);
  };

  const saveSpaceEditor = async () => {
    if (!target || target.kind === 'dm' || !session || !['owner','admin'].includes(target.role || '')) return;
    const name = spaceEditorName.trim();
    const slug = spaceEditorSlug.trim().toLowerCase();
    const description = spaceEditorDescription.trim();
    if (name.length < 2 || name.length > 60) { setToast('نام گپ یا کانال باید بین ۲ تا ۶۰ نویسه باشد.'); return; }
    if (!/^[a-z0-9_-]{3,48}$/.test(slug)) { setToast('شناسه باید ۳ تا ۴۸ حرف انگلیسی، عدد، خط تیره یا زیرخط باشد.'); return; }
    if (description.length > 500) { setToast('توضیحات حداکثر ۵۰۰ نویسه باشد.'); return; }
    let externalLink: string | null = null;
    if (spaceEditorLink.trim()) {
      try {
        const parsed = new URL(spaceEditorLink.trim());
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') throw new Error('protocol');
        externalLink = parsed.toString();
      } catch { setToast('لینک بیرونی معتبر نیست؛ از https:// یا http:// استفاده کن.'); return; }
    }
    if (spaceAvatarFile && !activePremium(profile?.premium_until)) {
      setToast('تغییر عکس گروه یا کانال فقط برای کاربران پرمیوم فعال است.');
      return;
    }
    setSpaceSaving(true);
    let uploadedAvatarPath: string | null = null;
    try {
      const table = target.kind === 'group' ? 'groups' : 'channels';
      const duplicate = await db.from(table).select('id').eq('slug', slug).neq('id', target.id).maybeSingle();
      if (duplicate.error) throw duplicate.error;
      if (duplicate.data) { setToast('این شناسه قبلاً برای یک فضا ثبت شده است.'); return; }

      let avatarPath: string | null | undefined;
      if (spaceAvatarFile) {
        const allowed = ['image/jpeg','image/png','image/webp','image/gif'];
        if (!allowed.includes(spaceAvatarFile.type)) throw new Error('فرمت تصویر باید JPG، PNG، WEBP یا GIF باشد.');
        if (spaceAvatarFile.size > 10 * 1024 * 1024) throw new Error('حجم تصویر حداکثر ۱۰ مگابایت باشد.');
        const ext = spaceAvatarFile.type === 'image/jpeg' ? 'jpg' : spaceAvatarFile.type.split('/')[1];
        uploadedAvatarPath = session.user.id + '/space-' + target.kind + '-' + target.id + '-' + Date.now() + '.' + ext;
        const upload = await db.storage.from('nexor-avatars').upload(uploadedAvatarPath, spaceAvatarFile, {
          upsert: false, contentType: spaceAvatarFile.type
        });
        if (upload.error) throw upload.error;
        avatarPath = uploadedAvatarPath;
      }

      const payload: any = {
        name, slug, description, is_public: spaceEditorPublic,
        external_link: externalLink, updated_at: new Date().toISOString()
      };
      if (avatarPath !== undefined) payload.avatar_path = avatarPath;
      if (target.kind === 'channel') payload.allow_comments = spaceEditorComments;
      const saved = await db.from(table).update(payload).eq('id', target.id).select('*').single();
      if (saved.error) throw saved.error;
      const row = saved.data;
      const updatedTarget = {
        ...target, title: row.name, isPublic: row.is_public, externalLink: row.external_link,
        slug: row.slug, description: row.description, avatarPath: row.avatar_path || null,
        allowComments: row.allow_comments
      };
      setTarget(updatedTarget);
      if (target.kind === 'group') setGroups((items: any[]) => items.map(item => item.id === target.id ? { ...item, ...row } : item));
      else setChannels((items: any[]) => items.map(item => item.id === target.id ? { ...item, ...row } : item));
      setSpaceAvatarFile(null);
      setSpaceEditorOpen(false);
      setToast('مشخصات فضا با موفقیت ذخیره شد.');
    } catch (error: any) {
      if (uploadedAvatarPath) await db.storage.from('nexor-avatars').remove([uploadedAvatarPath]).catch(() => undefined);
      setToast('ذخیره مشخصات فضا ناموفق بود: ' + (error?.message || 'خطای نامشخص'));
    } finally {
      setSpaceSaving(false);
    }
  };

  const toggleReaction = async (message: ChatMessage, emoji: string) => {
    if (!session || !target || message.id.startsWith('pending-')) return;
    const lookup = await db.from('message_reactions').select('id')
      .eq('target_type', target.kind).eq('target_message_id', message.id)
      .eq('user_id', session.user.id).eq('emoji', emoji).maybeSingle();
    if (lookup.error) {
      setToast('واکنش بارگذاری نشد: ' + lookup.error.message);
      return;
    }
    const result = lookup.data
      ? await db.from('message_reactions').delete().eq('id', lookup.data.id)
      : await db.from('message_reactions').insert({
          target_type: target.kind, target_message_id: message.id, user_id: session.user.id, emoji
        });
    if (result.error) {
      setToast('ثبت واکنش ناموفق بود: ' + result.error.message);
      return;
    }
    const refreshed = await db.from('message_reactions').select('emoji,user_id')
      .eq('target_type', target.kind).eq('target_message_id', message.id);
    if (!refreshed.error) {
      const grouped: Record<string, { emoji: string; count: number; reacted: boolean }> = {};
      (refreshed.data || []).forEach((row: any) => {
        if (!grouped[row.emoji]) grouped[row.emoji] = { emoji: row.emoji, count: 0, reacted: false };
        grouped[row.emoji].count += 1;
        if (row.user_id === session.user.id) grouped[row.emoji].reacted = true;
      });
      setReactionMap(current => ({ ...current, [message.id]: Object.values(grouped) }));
    }
  };

  const deleteOwnMessage = async (message: ChatMessage) => {
    if (!target || !session || message.sender_id !== session.user.id) return;
    const table = target.kind === 'dm' ? 'private_messages' : target.kind === 'group' ? 'group_messages' : 'channel_messages';
    const { error } = await db.from(table).update({ deleted_at: new Date().toISOString(), body: 'پیام حذف شد' }).eq('id', message.id);
    if (error) setToast('حذف پیام انجام نشد: ' + error.message);
    else setMessages(items => items.filter(item => item.id !== message.id));
  };

  const loadAdmin = useCallback(async () => {
    if (!isOwner) return;
    const cutoff = new Date(Date.now() - 120000).toISOString();
    const [users, reportRows, logs, announcementRows, groupRows, channelRows, userCount, groupCount, channelCount, dmCount, activeCount] = await Promise.all([
      db.from('profiles').select('id,username,display_name,avatar_url,role,is_verified,vip_until,premium_until,is_banned,created_at').order('created_at', { ascending: false }).limit(300),
      db.from('reports').select('*').order('created_at', { ascending: false }).limit(100),
      db.from('admin_audit_logs').select('*').order('created_at', { ascending: false }).limit(50),
      db.from('announcements').select('*').order('created_at', { ascending: false }).limit(50),
      db.from('groups').select('id,name,slug,is_public,created_at').order('created_at', { ascending: false }).limit(100),
      db.from('channels').select('id,name,slug,is_public,created_at').order('created_at', { ascending: false }).limit(100),
      db.from('profiles').select('id', { count: 'exact', head: true }),
      db.from('groups').select('id', { count: 'exact', head: true }),
      db.from('channels').select('id', { count: 'exact', head: true }),
      db.from('private_conversations').select('id', { count: 'exact', head: true }),
      db.from('online_presence').select('user_id', { count: 'exact', head: true }).eq('is_online', true).gte('last_seen', cutoff)
    ]);
    if (!users.error) setAdminUsers(users.data || []);
    if (!reportRows.error) setReports(reportRows.data || []);
    if (!logs.error) setAuditLogs(logs.data || []);
    if (!announcementRows.error) setAdminAnnouncements(announcementRows.data || []);
    if (!groupRows.error) setAdminGroups(groupRows.data || []);
    if (!channelRows.error) setAdminChannels(channelRows.data || []);
    setAdminStats({
      users: userCount.count || 0, groups: groupCount.count || 0,
      channels: channelCount.count || 0, dms: dmCount.count || 0,
      active: activeCount.count || 0
    });
  }, [isOwner]);

  useEffect(() => { if (tab === 'owner' && isOwner) loadAdmin(); }, [tab, isOwner, loadAdmin]);

  const ownerAction = async (name: string, args: Record<string, any>, success: string) => {
    const { error } = await db.rpc(name, args);
    if (error) {
      setToast('عملیات مدیریت ناموفق بود: ' + error.message);
      return;
    }
    setToast(success);
    await loadAdmin();
    if (session?.user.id && args.p_user_id === session.user.id) {
      const { data: mine, error: mineError } = await db.from('profiles')
        .select('id,username,display_name,avatar_url,bio,role,is_verified,vip_until,premium_until,is_banned,created_at')
        .eq('id', session.user.id).maybeSingle();
      if (!mineError && mine) {
        setProfile(mine);
        profileCache.current[mine.id] = mine as Person;
      }
    }
  };

  const reviewReport = async (reportId: string, status: string) => {
    const { error } = await db.rpc('owner_review_report', { p_report_id: reportId, p_status: status });
    if (error) setToast('به‌روزرسانی گزارش ناموفق بود: ' + error.message);
    else { setToast('وضعیت گزارش ذخیره و در تاریخچه مالک ثبت شد.'); loadAdmin(); }
  };

  const matchingUsers = adminUsers.filter(p =>
    !adminQuery || (p.username + ' ' + (p.display_name || '')).toLowerCase().includes(adminQuery.toLowerCase())
  );

  const copyProfileLink = async () => {
    if (!profile) return;
    const link = makeNexorLink('USER/@' + encodeURIComponent(profile.username));
    await navigator.clipboard.writeText(link);
    setToast('لینک پروفایل کپی شد.');
  };

  const openTarget = (next: Target, nextTab: Tab) => {
    setTarget(next); setTab(nextTab);
  };

  if (booting) return <div className="min-h-screen grid place-items-center text-violet-200"><div className="glass rounded-3xl p-8 text-center"><div className="text-3xl font-black tracking-[.3em]">NEXOR</div><p className="mt-3 text-sm muted">در حال اتصال امن به سرور…</p></div></div>;

  if (!session) return <div className="auth-shell min-h-screen px-5 py-10">
    <div className="auth-layout mx-auto grid w-full max-w-5xl items-stretch gap-5 lg:grid-cols-[1.05fr_.95fr]">
      <section className="auth-brand-panel glass flex flex-col justify-between rounded-[28px] p-7 sm:p-10">
        <div>
          <div className="brand-kicker">NEXOR · COMMUNICATION PLATFORM</div>
          <div className="brand-mark mt-8">N</div>
          <h1 className="mt-7 text-3xl font-black leading-tight sm:text-4xl">ارتباطاتت را<br/><span className="brand-accent">یکپارچه مدیریت کن.</span></h1>
          <p className="mt-5 max-w-lg text-sm leading-8 text-slate-300">
            گفت‌وگوهای خصوصی، گروه‌های اختصاصی و کانال‌های اطلاع‌رسانی؛ در محیطی منظم و یکپارچه برای ارتباط روزمره.
          </p>
          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            <div className="auth-feature"><MessageCircle size={18}/><div><strong>گفت‌وگوی مستقیم</strong><span>ارتباط ساده و بی‌واسطه</span></div></div>
            <div className="auth-feature"><Users size={18}/><div><strong>گروه‌های اختصاصی</strong><span>همراهی و تبادل نظر</span></div></div>
            <div className="auth-feature"><Radio size={18}/><div><strong>کانال‌های اطلاع‌رسانی</strong><span>محتوا در یک فضای متمرکز</span></div></div>
            <div className="auth-feature"><ShieldCheck size={18}/><div><strong>حساب شخصی</strong><span>ورود با شناسه و رمز عبور</span></div></div>
          </div>
        </div>
        <div className="mt-9 border-t border-white/10 pt-5 text-[11px] tracking-wide text-slate-400">NEXOR CHAT <span className="mx-2 text-slate-600">/</span> ارتباط، ساده‌تر و منسجم‌تر</div>
      </section>

      <section className="auth-card glass rounded-[28px] p-6 sm:p-9">
        <div className="flex items-center justify-between gap-3">
          <div><div className="text-xs font-bold tracking-[.22em] text-violet-200">NEXOR ACCOUNT</div><div className="mt-2 text-xl font-extrabold">ورود به فضای کاربری</div></div>
          <div className="auth-mini-mark">N</div>
        </div>
        {!legacyLogin ? <>
          <div className="mt-7 grid grid-cols-2 gap-2 rounded-2xl bg-black/20 p-1.5">
            <button className={authRegister?'auth-tab active':'auth-tab'} onClick={()=>setAuthRegister(true)}>ایجاد حساب</button>
            <button className={!authRegister?'auth-tab active':'auth-tab'} onClick={()=>setAuthRegister(false)}>ورود</button>
          </div>
          <p className="mt-5 text-sm leading-7 text-slate-300">{authRegister?'شناسه دلخواهت را انتخاب کن و حساب خود را بساز.':'با شناسه کاربری و رمز عبور وارد حساب خود شو.'}</p>
          <form className="mt-5 space-y-4" onSubmit={e=>{e.preventDefault();submitUsernameAuth();}}>
            <div><label className="mb-2 block text-xs font-semibold text-slate-300">شناسه کاربری</label><input className="input text-left" dir="ltr" value={authUsername} onChange={e=>setAuthUsername(e.target.value)} placeholder="your_username" autoComplete="username" maxLength={24} required /></div>
            <div><label className="mb-2 block text-xs font-semibold text-slate-300">رمز عبور</label><input className="input text-left" dir="ltr" type="password" value={authPassword} onChange={e=>setAuthPassword(e.target.value)} placeholder="حداقل ۸ نویسه" autoComplete={authRegister?'new-password':'current-password'} minLength={8} required /></div>
            <button type="submit" className="btn-primary w-full py-3" disabled={authBusy}>{authBusy?'در حال بررسی…':authRegister?'ایجاد حساب و ادامه':'ورود به NEXOR CHAT'}</button>
          </form>
          <button className="mt-4 w-full text-center text-xs text-slate-400 transition hover:text-violet-200" onClick={()=>setLegacyLogin(true)}>ورود با ایمیل برای حساب‌های قبلی</button>
          <div className="auth-note mt-6">ورود کاربران جدید با شناسه و رمز انجام می‌شود؛ نیازی به شماره موبایل نیست.</div>
        </> : <>
          <p className="mt-5 text-sm leading-7 text-slate-300">برای ورود به حسابی که پیش‌تر با ایمیل ساخته شده، اطلاعات همان حساب را وارد کن.</p>
          <div className="mt-5 space-y-4">
            <div><label className="mb-2 block text-xs font-semibold text-slate-300">ایمیل حساب</label><input className="input text-left" dir="ltr" type="email" value={legacyEmail} onChange={e=>setLegacyEmail(e.target.value)} placeholder="name@example.com" autoComplete="username"/></div>
            <div><label className="mb-2 block text-xs font-semibold text-slate-300">رمز عبور</label><input className="input text-left" dir="ltr" type="password" value={legacyPassword} onChange={e=>setLegacyPassword(e.target.value)} placeholder="رمز عبور حساب" autoComplete="current-password"/></div>
            <button className="btn-primary w-full py-3" disabled={authBusy} onClick={signInLegacy}>{authBusy?'در حال ورود…':'ورود به حساب موجود'}</button>
            <button className="btn-soft w-full" onClick={()=>setLegacyLogin(false)}>بازگشت</button>
          </div>
        </>}
        <div className="mt-7 border-t border-white/10 pt-5 text-center text-[10px] tracking-wide text-slate-500">NEXOR CHAT · YOUR SPACE TO CONNECT</div>
      </section>
    </div>
    {notice && <div className="fixed bottom-5 left-5 right-5 z-50 mx-auto max-w-xl rounded-xl border border-violet-400/30 bg-[#171b30] p-3 text-sm shadow-xl">{notice}</div>}
  </div>;

  const isVip = activeVip(profile?.vip_until);
  const isPremium = activePremium(profile?.premium_until);
  const isStaff = profile?.role === 'admin' || profile?.role === 'moderator';
  const isChannelWriter = target?.kind !== 'channel' || ['owner','admin'].includes(target.role || '');
  const targetMessages = target?.kind === 'dm' ? messages : messages;
  const navItems: { id: Tab; title: string; icon: React.ReactNode }[] = [
    { id: 'inbox', title: 'پیام‌ها', icon: <MessageCircle size={19} /> },
    { id: 'discover', title: 'جستجو', icon: <Search size={19} /> },
    { id: 'groups', title: 'گروه‌ها', icon: <Users size={19} /> },
    { id: 'channels', title: 'کانال‌ها', icon: <Radio size={19} /> },
    { id: 'profile', title: 'پروفایل', icon: <Settings size={19} /> }
  ];
  const inboxEntries: InboxEntry[] = (() => {
    const entries: InboxEntry[] = [];
    dms.forEach((dm: any) => entries.push({
      key: 'dm-' + dm.id, kind: 'dm', title: dm.peer?.display_name || '@' + (dm.peer?.username || 'کاربر'),
      preview: dm.last_message?.body || (dm.unread > 0 ? 'پیام جدید داری' : 'گفتگوی خصوصی'), timestamp: dm.last_message?.created_at || dm.updated_at,
      unread: Number(dm.unread || 0), person: dm.peer || null,
      target: { id: dm.id, kind: 'dm', peerId: dm.peerId, title: dm.peer?.display_name || '@' + (dm.peer?.username || 'کاربر') }
    }));
    groups.forEach((g: any) => entries.push({
      key: 'group-' + g.id, kind: 'group', title: g.name,
      preview: g.last_message?.body || g.description || (g.membership ? 'گروه گفتگوی NEXOR' : 'گروه عمومی'),
      timestamp: g.last_activity_at || g.last_message?.created_at || g.created_at, unread: 0,
      target: { id: g.id, kind: 'group', title: g.name, isPublic: g.is_public, joined: !!g.membership, role: g.membership?.role, externalLink: g.external_link }
    }));
    channels.forEach((c: any) => entries.push({
      key: 'channel-' + c.id, kind: 'channel', title: c.name,
      preview: c.last_message?.body || c.description || (c.membership ? 'کانال اطلاع‌رسانی' : 'کانال عمومی'),
      timestamp: c.last_activity_at || c.last_message?.created_at || c.created_at, unread: 0,
      target: { id: c.id, kind: 'channel', title: c.name, isPublic: c.is_public, joined: !!c.membership, role: c.membership?.role, externalLink: c.external_link }
    }));
    return entries.filter(item => inboxFilter === 'all' || item.kind === inboxFilter)
      .sort((a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime());
  })();
  const filteredInboxEntries = inboxEntries.filter(item => {
    const q = searchText.trim().toLowerCase();
    return !q || (item.title + ' ' + item.preview).toLowerCase().includes(q);
  });
  const mobileNavigate = (next: Tab) => {
    setTab(next);
    setTarget(null);
    if (next === 'inbox') setInboxFilter('all');
  };

  return <div className={'telegram-app-shell theme-' + theme + ' app-grid grid min-h-screen grid-cols-[280px_minmax(0,1fr)]' + (target ? ' tg-chat-open' : '')}>
    <aside className="glass sticky top-0 flex h-screen min-h-0 flex-col border-y-0 border-r-0 p-4">
      <div className="flex items-center gap-3 px-1 pb-6 pt-2">
        <div className="grid h-11 w-11 place-items-center rounded-2xl border border-violet-200/30 bg-gradient-to-br from-violet-600 to-blue-700 text-xl font-black shadow-neon">N</div>
        <div className="sidebar-copy min-w-0"><div className="font-black tracking-[.18em]">NEXOR CHAT</div><div className="text-[10px] tracking-[.25em] text-violet-300/70">PRIVATE MESSAGING</div></div>
      </div>
      <div className="sidebar-label mb-2 px-2 text-[10px] font-bold tracking-widest text-slate-500">منوی اصلی</div>
      <nav className="space-y-1">
        {navItems.map(item => <button key={item.id} onClick={() => { setTab(item.id); if (item.id !== 'inbox') setTarget(null); }}
          className={'sidebar-item flex w-full items-center gap-3 rounded-xl border px-3 py-3 text-right text-sm transition ' + (tab === item.id ? 'border-violet-400/30 bg-violet-500/15 text-white shadow-neon' : 'border-transparent text-slate-400 hover:bg-white/5 hover:text-white')}>
          {item.icon}<span className="sidebar-copy">{item.title}</span>
        </button>)}
        {isOwner && <button onClick={() => { setTab('owner'); setTarget(null); }}
          className={'sidebar-item mt-3 flex w-full items-center gap-3 rounded-xl border px-3 py-3 text-right text-sm ' + (tab === 'owner' ? 'border-amber-300/30 bg-amber-400/10 text-amber-100' : 'border-transparent text-amber-200/80 hover:bg-amber-400/10')}>
          <ShieldCheck size={19} /><span className="sidebar-copy">پنل مدیریت مالک</span>
        </button>}
      </nav>
      <div className="sidebar-label mb-2 mt-7 flex items-center justify-between px-2 text-[10px] font-bold tracking-widest text-slate-500">
        <span>گفتگوهای اخیر</span><span className="text-violet-300">{dms.length}</span>
      </div>
      <div className="scrollbar min-h-0 flex-1 space-y-1 overflow-y-auto">
        {dms.map(dm => <button key={dm.id} onClick={() => openTarget({
          id: dm.id, kind: 'dm', peerId: dm.peerId,
          title: dm.peer?.display_name || '@' + (dm.peer?.username || 'user')
        }, 'inbox')} className={'sidebar-item flex w-full items-center gap-2 rounded-xl p-2 text-right ' + (target?.id === dm.id ? 'bg-violet-500/15' : 'hover:bg-white/5')}>
          <Avatar person={dm.peer} size={35} />
          <span className="sidebar-copy min-w-0 flex-1 truncate text-xs">{dm.peer?.display_name || '@' + dm.peer?.username}</span>
          {dm.unread > 0 && <span className="rounded-full bg-violet-500 px-1.5 py-0.5 text-[9px] font-bold text-white">{dm.unread > 99 ? '99+' : dm.unread}</span>}
          {dm.peer?.is_verified && <BadgeCheck size={13} className="text-sky-300" />}
        </button>)}
        <div className="sidebar-label mt-5 px-2 text-[10px] font-bold tracking-widest text-slate-500">گروه‌ها</div>
        {groups.slice(0, 12).map(g => <button key={g.id} onClick={() => openTarget({ id:g.id,kind:'group',title:g.name,isPublic:g.is_public,joined:!!g.membership,role:g.membership?.role,externalLink:g.external_link },'groups')}
          className={'sidebar-item flex w-full items-center gap-2 rounded-xl p-2 text-right text-xs ' + (target?.id===g.id?'bg-violet-500/15':'hover:bg-white/5')}>
          <span className="grid h-8 w-8 place-items-center rounded-xl bg-indigo-500/15 text-indigo-200"><Users size={15}/></span>
          <span className="sidebar-copy flex-1 truncate">{g.name}</span>
          {!g.is_public && <Shield size={12} className="text-slate-500"/>}
        </button>)}
        <div className="sidebar-label mt-5 px-2 text-[10px] font-bold tracking-widest text-slate-500">کانال‌ها</div>
        {channels.slice(0, 12).map(c => <button key={c.id} onClick={() => openTarget({ id:c.id,kind:'channel',title:c.name,isPublic:c.is_public,joined:!!c.membership,role:c.membership?.role,externalLink:c.external_link },'channels')}
          className={'sidebar-item flex w-full items-center gap-2 rounded-xl p-2 text-right text-xs ' + (target?.id===c.id?'bg-violet-500/15':'hover:bg-white/5')}>
          <span className="grid h-8 w-8 place-items-center rounded-xl bg-sky-500/15 text-sky-200"><Radio size={15}/></span>
          <span className="sidebar-copy flex-1 truncate">{c.name}</span>
          {!c.is_public && <Shield size={12} className="text-slate-500"/>}
        </button>)}
      </div>
      <div className="mt-4 border-t border-white/10 pt-4">
        <div className="flex items-center gap-2">
          <Avatar person={profile} size={38}/>
          <div className="sidebar-copy min-w-0 flex-1">
            <div className="truncate text-xs font-bold">{profile?.display_name || profile?.username}</div>
            <div className="mt-1 flex flex-wrap gap-1"><UserBadges person={profile}/>{isOwner && <span className="text-[9px] text-amber-200">OWNER</span>}</div>
          </div>
          <button className="rounded-lg p-2 text-slate-400 hover:bg-white/5 hover:text-white" title="خروج" onClick={() => db.auth.signOut()}><LogOut size={17}/></button>
        </div>
      </div>
    </aside>

    <main className="flex min-w-0 flex-col">
      {!target && tab === 'inbox' && <div className="tg-mobile-header">
        <div className="tg-brand-row" dir="ltr">
          <div className="tg-brand-mark">N</div><div className="tg-brand-word">NEXOR</div>
          <span className="tg-online"><i/> {onlineCount} آنلاین</span>
          <button className="tg-more" aria-label="بیشتر" onClick={() => isOwner ? (setTab('owner'), setTarget(null)) : setTab('profile')}><MoreVertical size={22}/></button>
        </div>
        <label className="tg-searchbar" dir="rtl"><Search size={19}/>
          <input value={searchText} onChange={e => setSearchText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { setTab('discover'); doSearch(); } }} placeholder="جستجوی گفتگوها و کاربران"/>
          {searchText && <button type="button" onClick={() => setSearchText('')} aria-label="پاک کردن"><X size={16}/></button>}
        </label>
        <div className="tg-filter-strip" dir="rtl">
          <button className={inboxFilter === 'all' ? 'active' : ''} onClick={() => setInboxFilter('all')}>همه گفتگوها <b>{dms.length + groups.length + channels.length}</b></button>
          <button className={inboxFilter === 'dm' ? 'active' : ''} onClick={() => setInboxFilter('dm')}>خصوصی <b>{dms.length}</b></button>
          <button className={inboxFilter === 'group' ? 'active' : ''} onClick={() => setInboxFilter('group')}>گروه‌ها <b>{groups.length}</b></button>
          <button className={inboxFilter === 'channel' ? 'active' : ''} onClick={() => setInboxFilter('channel')}>کانال‌ها <b>{channels.length}</b></button>
        </div>
        {announcements.length > 0 && <div className="tg-announcement" dir="rtl">
          <div className="tg-announcement-icon"><Bell size={18}/></div>
          <div className="tg-announcement-copy"><strong>{announcements[0].title}</strong><span>{announcements[0].body}</span></div>
        </div>}
      </div>}
      <header className={'tg-standard-header flex h-[76px] flex-shrink-0 items-center justify-between border-b border-white/10 bg-[#0a0b18]/75 px-4 sm:px-7' + (!target && tab === 'inbox' ? ' tg-home-standard-header' : '')}>
        <div className="flex min-w-0 items-center gap-3">
          <div className="grid h-10 w-10 flex-shrink-0 place-items-center rounded-xl border border-violet-300/20 bg-violet-500/10 text-violet-200">
            {target?.kind === 'dm' ? <MessageCircle size={19}/> : target?.kind === 'group' ? <SpaceAvatar path={target.avatarPath} kind="group" size={40}/> : target?.kind === 'channel' ? <SpaceAvatar path={target.avatarPath} kind="channel" size={40}/> : <Hash size={19}/>}
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-bold">{target?.title || (tab==='owner'?'مدیریت مالک':tab==='discover'?'جستجوی سراسری':tab==='groups'?'گروه‌های NEXOR':tab==='channels'?'کانال‌های NEXOR':tab==='profile'?'پروفایل من':'پیام‌رسان NEXOR')}</div>
            <div className="mt-1 text-[10px] muted">{target ? (target.kind==='dm'?'گفتگوی خصوصی دونفره':target.kind==='group'?'گفتگوی گروهی':'کانال انتشار محتوا') : 'گفت‌وگو، گروه و کانال در یک فضای یکپارچه'}</div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/5 px-3 py-2 text-[10px] text-emerald-200 sm:flex"><span className="online-dot"/>{onlineCount} آنلاین</div>
          {isVip && <span className="badge-vip hidden sm:inline-flex"><Crown size={12}/> عضویت VIP</span>}
          {isPremium && <span className="badge-premium hidden sm:inline-flex">✦ PREMIUM</span>}
          {target && <button className="btn-soft inline-flex items-center gap-2 text-[10px] sm:text-xs" onClick={() => mobileNavigate('inbox')} title="بازگشت به صفحه اصلی"><Home size={15}/> صفحه اصلی</button>}
          <a className="btn-soft inline-flex items-center gap-2 text-[10px] sm:text-xs" href="https://github.com/nexorpanel-del/NEXOR-CHAT-ROOM/releases/latest/download/NEXOR-CHAT.apk" target="_blank" rel="noreferrer" title="دانلود نسخه اندروید NEXOR CHAT">⬇ دانلود APK</a>
          {target?.externalLink && <a className="btn-soft inline-flex items-center gap-1 text-[10px] sm:text-xs" href={target.externalLink} target="_blank" rel="noreferrer"><Link2 size={14}/> لینک بیرونی</a>}
          {target && (target.kind === 'group' || target.kind === 'channel') && target.joined && (target.isPublic || target.role === 'owner' || target.role === 'admin') && <button className="btn-soft hidden items-center gap-2 sm:flex" onClick={target.isPublic ? copySpacePublicLink : copyInvite}><Copy size={14}/> {target.isPublic ? 'لینک اختصاصی NEXOR' : 'لینک دعوت'}</button>}
        </div>
      </header>

      {target ? <section className="flex min-h-0 flex-1 flex-col">
        <div className="flex flex-shrink-0 items-center justify-between border-b border-white/5 px-4 py-3 sm:px-7">
          <div className="flex items-center gap-2 text-xs muted">
            {target.kind==='dm' ? <><span className="online-dot"/><span>گفت‌وگوی خصوصی دونفره</span></> : target.kind==='group' ? <><Users size={14}/><span>{target.isPublic?'گروه عمومی':'گروه خصوصی'}</span></> : <><Radio size={14}/><span>{target.isPublic?'کانال عمومی':'کانال خصوصی'}</span></>}
          </div>
          {target.kind!=='dm' && !target.joined && <button className="btn-primary text-xs" onClick={() => target.isPublic && joinSpace(target.kind as 'group'|'channel',target.id)}>عضویت در فضا</button>}
          {target.kind!=='dm' && target.joined && <div className="flex items-center gap-2">
            <button className="btn-soft flex items-center gap-2 text-xs" onClick={()=>setShowMembers(!showMembers)}><Users size={13}/> اعضا ({spaceMembers.length})</button>
            {(target.role==='owner'||target.role==='admin') && <button className="btn-soft flex items-center gap-2 text-xs" onClick={copyInvite}><Copy size={13}/> دعوت</button>}
            {target.isPublic && <button className="btn-soft hidden items-center gap-2 text-xs sm:flex" onClick={copySpacePublicLink}><Radio size={13}/> لینک عمومی</button>}
            {(target.role === 'owner' || target.role === 'admin') && <button className="btn-soft flex items-center gap-1 text-xs" onClick={openSpaceEditor}><Settings size={13}/> ویرایش مشخصات</button>}
            {(target.role === 'owner' || target.role === 'admin') && <button className="btn-soft flex items-center gap-1 text-xs" onClick={setSpaceExternalLink}><Link2 size={13}/> {target.externalLink ? 'ویرایش لینک' : 'افزودن لینک'}</button>}
            {target.externalLink && <a className="btn-soft flex items-center gap-1 text-xs" href={target.externalLink} target="_blank" rel="noreferrer"><Link2 size={13}/> باز کردن لینک</a>}
          </div>}
        </div>
        {showMembers && target.kind!=='dm' && target.joined && <div className="max-h-56 flex-shrink-0 overflow-y-auto border-b border-white/10 bg-[#111225]/80 px-4 py-3 sm:px-7">
          <div className="mb-2 text-xs font-bold">اعضای فضا · {spaceMembers.length}</div>
          <div className="flex flex-wrap gap-2">
            {spaceMembers.map(member=><div key={member.id} className="panel-row flex items-center gap-2 p-2">
              <Avatar person={member} size={28}/>
              <div className="min-w-0"><div className="text-[10px] font-bold">{member.display_name||'@'+member.username}</div><div className="text-[9px] muted">{member.memberRole}</div></div>
              {(target.role==='owner'||target.role==='admin') && member.memberRole!=='owner' && member.id!==session.user.id && <div className="flex gap-1">
                <button className="btn-soft text-[9px]" onClick={()=>manageSpaceMember(member,'role',member.memberRole==='admin'?(target.kind==='group'?'member':'subscriber'):'admin')}>{member.memberRole==='admin'?'حذف مدیریت':'مدیر کردن'}</button>
                <button className="btn-danger text-[9px]" onClick={()=>manageSpaceMember(member,'remove')}>حذف</button>
              </div>}
            </div>)}
          </div>
        </div>}
        {target.kind === 'group' && target.joined && warbotOpen && <WarbotPanel
          snapshot={warbotData}
          loading={warbotLoading}
          busy={warbotBusy}
          userId={session.user.id}
          canLaunch={!!warbotData?.game && (warbotData.game.created_by === session.user.id || ['owner','admin'].includes(target.role || ''))}
          onAction={actWarbot}
        />}
        <div className="scrollbar flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-7">
          {targetMessages.length===0 && <div className="grid h-full min-h-48 place-items-center text-center"><div><div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-violet-500/10 text-violet-200"><MessageCircle size={25}/></div><div className="mt-3 text-sm font-bold">هنوز پیامی وجود ندارد</div><div className="mt-1 text-xs muted">اولین پیام این گفتگو را ارسال کن.</div></div></div>}
          {targetMessages.map(message => {
            const mine = message.sender_id===session.user.id;
            const author = message.profile;
            const repliedMessage = message.reply_to ? targetMessages.find(item => item.id === message.reply_to) : null;
            const reactions = reactionMap[message.id] || [];
            return <div key={message.id} className={'flex items-start gap-2.5 ' + (mine?'justify-start':'justify-start')}>
              <Avatar person={author} size={35}/>
              <div className={'message-bubble ' + (mine?'message-mine':'') + (activeVip(author?.vip_until)?' message-vip':'')}>
                <div className="flex flex-wrap items-center gap-2">
                  <b className="text-xs">{author?.display_name || '@'+(author?.username||'کاربر')}</b>
                  <UserBadges person={author}/>
                  <time className="text-[9px] muted">{timeLabel(message.created_at)}</time>
                  {mine && (target?.kind === 'channel' ? <span className="inline-flex items-center gap-1 text-[9px] text-emerald-300">✓✓ {message.seenCount || 0}</span> : <span className="text-[9px] text-violet-300">{message.readByPeer ? <CheckCheck size={12}/> : <Check size={12}/>}</span>)}
                </div>
                {message.reply_to && <div className="mt-2 rounded-lg border-r-2 border-violet-400/70 bg-black/10 px-2 py-1.5 text-[10px]">
                  <div className="font-bold text-violet-300">پاسخ به پیام</div>
                  <div className="mt-1 line-clamp-2">{repliedMessage?.body || 'پیام اصلی'}</div>
                </div>}
                {message.body && (isHeadshotSticker(message.body) ? <div className="mt-2"><HeadshotSticker id={message.body} size={64}/></div> : isPremiumSticker(message.body) ? <div className="mt-2 text-5xl leading-tight" aria-label="استیکر NEXOR">{message.body}</div> : <p className="mt-2 whitespace-pre-wrap text-xs leading-7 text-slate-100"><MessageRichText text={message.body}/></p>)}
                {message.attachment_path && <MediaAttachment url={message.attachment_url} type={message.attachment_type}/>}
                <div className="mt-2 flex items-center gap-3 text-[9px] text-slate-500">
                  {message.edited_at && <span>ویرایش‌شده</span>}
                  <button onClick={() => setReplyTarget(message)} className="inline-flex items-center gap-1 hover:text-violet-300"><Reply size={12}/> پاسخ</button>
                  {mine && <button onClick={()=>deleteOwnMessage(message)} className="hover:text-rose-300">حذف پیام</button>}
                  {!mine && <button onClick={()=>reportMessage(message)} className="hover:text-amber-200">گزارش با ربات</button>}
                  <button onClick={() => setActiveReactionMessageId(current => current === message.id ? null : message.id)}
                    className={'inline-flex items-center gap-1 ' + (activeReactionMessageId === message.id ? 'text-violet-300' : 'hover:text-violet-300')}>
                    <Smile size={12}/> واکنش
                  </button>
                </div>
                {activeReactionMessageId === message.id && <div className="mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-violet-400/20 bg-black/20 p-2">
                  <span className="w-full text-[9px] muted">واکنش خودت را انتخاب کن</span>
                  {['👍','❤️','😂','😮','🔥','👏'].map(emoji => {
                    const item = reactions.find(reaction => reaction.emoji === emoji);
                    return <button key={emoji} onClick={() => { toggleReaction(message, emoji); setActiveReactionMessageId(null); }}
                      aria-label={'واکنش ' + emoji}
                      className={'grid h-9 w-9 place-items-center rounded-full border text-base transition ' + (item?.reacted ? 'border-violet-400/60 bg-violet-500/20' : 'border-white/10 bg-white/5 hover:bg-white/10')}>
                      {emoji}
                    </button>;
                  })}
                </div>}
                {reactions.length > 0 && <div className="mt-2 flex flex-wrap gap-1">
                  {reactions.map(item => <button key={item.emoji} onClick={() => toggleReaction(message, item.emoji)}
                    className={'rounded-full border px-2 py-1 text-[10px] transition ' + (item.reacted ? 'border-violet-400/50 bg-violet-500/15' : 'border-white/10 bg-black/5 hover:bg-white/10')}>
                    {item.emoji} {item.count}
                  </button>)}
                </div>}
              </div>
            </div>;
          })}
          <div ref={messageEnd}/>
        </div>
        <div className="border-t border-white/10 bg-[#0d0f1e]/85 p-3 sm:px-7 sm:py-4">
          {!target.joined && target.kind!=='dm' ? <div className="rounded-xl border border-amber-300/15 bg-amber-300/5 p-3 text-center text-xs text-amber-100/80">برای ارسال پیام ابتدا عضو این فضا شو.</div> :
          !isChannelWriter ? <div className="rounded-xl border border-sky-300/15 bg-sky-300/5 p-3 text-center text-xs text-sky-100/80">فقط مالک یا مدیر کانال می‌تواند پست منتشر کند.</div> :
          <>
          {replyTarget && <div className="mb-2 flex flex-wrap items-center gap-2 rounded-xl border border-violet-300/20 bg-violet-500/10 p-2 text-[11px]">
            <span className="min-w-0 flex-1 truncate">↩ پاسخ به: {replyTarget.profile?.display_name || '@' + (replyTarget.profile?.username || 'کاربر')}</span>
            <button className="btn-soft text-[10px]" onClick={() => { setReportBotTarget(replyTarget); setReplyTarget(null); setCompose(''); setToast('🤖 ربات گزارش: لطفاً متن خود را بنویسید.'); }}><Bot size={13}/> ربات گزارش</button>
            <button onClick={() => setReplyTarget(null)} aria-label="لغو پاسخ"><X size={14}/></button>
          </div>}
          {reportBotTarget && <div className="mb-2 flex items-center gap-2 rounded-xl border border-amber-300/20 bg-amber-300/10 p-2 text-[11px] text-amber-100">
            <Bot size={16}/><span className="flex-1">ربات گزارش NEXOR: لطفاً متن خود را بنویسید تا برای مالک ارسال شود.</span>
            <button onClick={() => setReportBotTarget(null)} aria-label="لغو گزارش"><X size={14}/></button>
          </div>}
          {showStickerPicker && <div className="mb-2 rounded-2xl border border-amber-300/20 bg-amber-300/5 p-3">
            <div className="mb-3 flex items-center justify-between"><b className="text-xs text-amber-200">✦ بسته‌های استیکر پرمیوم</b><button className="text-xs muted" onClick={()=>setShowStickerPicker(false)}>بستن</button></div>
            <div className="mb-3 grid grid-cols-4 gap-1.5">
              <button type="button" onClick={()=>setStickerPack('nexor')} className={'rounded-xl border px-2 py-2 text-[10px] '+(stickerPack==='nexor'?'border-amber-200/40 bg-amber-200/15 text-amber-100':'border-white/10 bg-black/20 muted')}>✦ NEXOR</button>
              <button type="button" onClick={()=>setStickerPack('headshot')} className={'rounded-xl border px-2 py-2 text-[10px] '+(stickerPack==='headshot'?'border-rose-300/40 bg-rose-500/15 text-rose-100':'border-white/10 bg-black/20 muted')}>🎯 هدشات</button>
              <button type="button" onClick={()=>setStickerPack('iran')} className={'rounded-xl border px-2 py-2 text-[10px] '+(stickerPack==='iran'?'border-amber-300/40 bg-amber-400/15 text-amber-100':'border-white/10 bg-black/20 muted')}>🇮🇷 ایران</button>
              <button type="button" onClick={()=>setStickerPack('premium')} className={'rounded-xl border px-2 py-2 text-[10px] '+(stickerPack==='premium'?'border-violet-300/40 bg-violet-500/15 text-violet-100':'border-white/10 bg-black/20 muted')}>👑 ویژه</button>
            </div>
            <div className="grid grid-cols-5 gap-2">{CUSTOM_EMOJIS.filter(item=>!('legacy' in item && item.legacy) && item.group===(stickerPack==='headshot'?'gaming':stickerPack==='nexor'?'brand':stickerPack)).map(emoji=><button key={emoji.token} type="button" title={emoji.name} className="grid min-h-[72px] place-items-center rounded-xl border border-violet-300/20 bg-[#171324] p-1 hover:border-rose-300/50 hover:bg-[#21152f]" onClick={()=>{setCompose(current=>emoji.token+(current.trim()?' '+current.trimStart():' '));setShowStickerPicker(false);}}><PremiumEmoji emoji={emoji} size={36}/><span className="text-[9px] font-bold text-slate-200">{emoji.name}</span></button>)}</div>
            
          </div>}
          <div className="flex items-end gap-2 rounded-2xl border border-violet-300/15 bg-[#151528] p-2">
            {isPremium ? <label className="grid h-10 w-10 flex-shrink-0 cursor-pointer place-items-center rounded-xl text-amber-200 hover:bg-amber-300/10" title="افزودن تصویر یا فایل پرمیوم">
              <ImageIcon size={18}/><input id="attachment-input" type="file" className="hidden" accept="image/*,video/mp4,audio/mpeg,audio/mp4,application/pdf" onChange={e=>setFile(e.target.files?.[0]||null)}/>
            </label> : <button type="button" className="grid h-10 w-10 flex-shrink-0 place-items-center rounded-xl border border-amber-300/20 bg-amber-300/5 text-amber-200/80" title="ویژه کاربران پرمیوم" onClick={()=>setToast('برای ارسال عکس و فایل، عضویت پرمیوم لازم است.')}><Lock size={17}/></button>}
            {isPremium && <button type="button" className="grid h-10 w-10 flex-shrink-0 place-items-center rounded-xl border border-amber-300/20 bg-amber-300/10 text-amber-200" title="استیکرهای ویژه پرمیوم" onClick={()=>setShowStickerPicker(v=>!v)}>✦</button>}
            {target.kind === 'group' && target.joined && <button type="button" className={'warbot-launch-button ' + (warbotOpen ? 'is-active' : '')} title="فعال‌سازی ربات جنگ جهانی" onClick={()=>warbotOpen ? setWarbotOpen(false) : openWarbot()} aria-label="ربات جنگ جهانی"><SquareSlash size={19}/><span>ربات جنگ جهانی</span></button>}
            <div className="min-w-0 flex-1">
              {file && <div className="mb-1 flex items-center gap-2 text-[10px] text-violet-200">{file.name}<button onClick={()=>setFile(null)}><X size={12}/></button></div>}
              <textarea rows={1} className="max-h-28 min-h-10 w-full resize-y bg-transparent px-2 py-2 text-xs text-white outline-none placeholder:text-slate-600" value={compose} onChange={e=>setCompose(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();sendMessage();}}} placeholder={reportBotTarget ? 'متن گزارش را بنویس…' : replyTarget ? 'پاسخ خود را بنویس…' : 'پیام خود را بنویس…'}/>
            </div>
            <button className="btn-primary grid h-10 w-11 flex-shrink-0 place-items-center p-0" onClick={sendMessage} disabled={sending || (reportBotTarget ? !compose.trim() : (!compose.trim() && !file))}><Send size={17}/></button>
          </div>
          </>}
          <div className="mt-2 text-center text-[9px] muted">پیام‌های گفتگو به‌صورت پیوسته همگام‌سازی می‌شوند.</div>
        </div>
      </section> : <section className="scrollbar flex-1 overflow-y-auto p-4 sm:p-7">
        {tab==='inbox' && <>
          <div className="tg-desktop-inbox mx-auto flex min-h-full max-w-3xl flex-col items-center justify-center text-center">
            <div className="grid h-24 w-24 place-items-center rounded-[30px] border border-violet-300/20 bg-gradient-to-br from-violet-500/20 to-blue-500/10 text-violet-200 shadow-neon"><MessageCircle size={42}/></div>
            <h2 className="mt-6 text-2xl font-black">فضای ارتباطی NEXOR</h2>
            {announcements.length>0 && <div className="mt-5 w-full space-y-2 text-right">{announcements.map(a=><div key={a.id} className="glass rounded-xl border border-sky-300/20 p-3"><div className="flex items-center gap-2 text-xs font-bold text-sky-100"><Bell size={14}/>{a.title}</div><p className="mt-1 whitespace-pre-wrap text-xs leading-6 text-slate-300">{a.body}</p></div>)}</div>}
            <p className="mt-3 max-w-lg text-sm leading-8 muted">گفت‌وگوی تازه‌ای را آغاز کن، به گروه‌های موردعلاقه بپیوند یا کانال خودت را بساز. همه ابزارهای ارتباطی در یک فضای یکپارچه در دسترس تو هستند.</p>
            <button className="btn-primary mt-6 flex items-center gap-2" onClick={()=>setTab('discover')}><Search size={16}/> پیدا کردن کاربران</button>
            <div className="mt-10 grid w-full grid-cols-2 gap-3 sm:grid-cols-4">{[['گفتگوها',dms.length],['گروه‌ها',groups.length],['کانال‌ها',channels.length],['آنلاین',onlineCount]].map(x=><div key={x[0]} className="glass rounded-2xl p-4"><div className="text-2xl font-black text-violet-200">{x[1]}</div><div className="mt-1 text-[10px] muted">{x[0]}</div></div>)}</div>
          </div>
          <div className="tg-mobile-chat-list" dir="rtl">
            {filteredInboxEntries.length === 0 ? <div className="tg-empty-list"><MessageCircle size={34}/><strong>{searchText ? 'نتیجه‌ای پیدا نشد' : 'هنوز گفتگویی نداری'}</strong><span>{searchText ? 'عبارت دیگری را جستجو کن.' : 'از دکمهٔ + برای پیدا کردن کاربران و شروع گفتگو استفاده کن.'}</span></div> : filteredInboxEntries.map(entry => <button key={entry.key} className="tg-chat-row" onClick={() => openTarget(entry.target, entry.kind === 'dm' ? 'inbox' : entry.kind === 'group' ? 'groups' : 'channels')}>
              <div className={'tg-chat-avatar ' + (entry.kind === 'group' ? 'group' : entry.kind === 'channel' ? 'channel' : '')}>{entry.kind === 'dm' ? <Avatar person={entry.person} size={54}/> : entry.kind === 'group' ? <Users size={24}/> : <Radio size={24}/>}</div>
              <div className="tg-chat-content"><div className="tg-chat-line"><strong>{entry.title}</strong><time>{timeLabel(entry.timestamp || undefined) || shortDate(entry.timestamp || undefined)}</time></div>
                <div className="tg-chat-preview"><span>{entry.preview}</span>{entry.unread > 0 ? <b className="tg-unread">{entry.unread > 99 ? '99+' : entry.unread}</b> : entry.kind === 'dm' ? <Check size={15} className="tg-read-check"/> : null}</div>
              </div>
            </button>)}
          </div>
        </>}

        {tab==='discover' && <div className="mx-auto max-w-4xl">
          <div className="glass rounded-2xl p-4 sm:p-5">
            <h2 className="text-lg font-bold">جستجوی سراسری</h2>
            <p className="mt-1 text-xs muted">افراد، گروه‌ها و کانال‌های عمومی را جست‌وجو کن.</p>
            <div className="mt-4 flex gap-2"><input className="input" value={searchText} onChange={e=>setSearchText(e.target.value)} onKeyDown={e=>e.key==='Enter'&&doSearch()} placeholder="نام کاربری یا نام نمایشی…"/><button className="btn-primary" onClick={doSearch} disabled={searching}><Search size={17}/></button></div>
          </div>
          <div className="mt-7">
            <h3 className="mb-3 text-sm font-bold">کاربران</h3>
            <div className="grid gap-2 sm:grid-cols-2">
              {searchUsers.map(person=><div key={person.id} className="panel-row flex items-center gap-3 p-3"><Avatar person={person}/><div className="min-w-0 flex-1"><div className="truncate text-xs font-bold">{person.display_name||person.username}</div><div className="mt-1 text-[10px] muted">@{person.username}</div><UserBadges person={person}/></div><button className="btn-soft text-[10px]" onClick={()=>openDm(person)}>پیام</button></div>)}
            </div>
          </div>
          <div className="mt-7 grid gap-7 md:grid-cols-2">
            <div><h3 className="mb-3 text-sm font-bold">گروه‌های عمومی</h3>{searchGroups.map(g=><div key={g.id} className="panel-row mb-2 flex items-center gap-2 p-3"><Users size={17} className="text-violet-300"/><div className="min-w-0 flex-1"><div className="truncate text-xs font-bold">{g.name}</div><div className="truncate text-[10px] muted">{g.description}</div></div><button className="btn-soft text-[10px]" onClick={()=>joinSpace('group',g.id)}>عضویت</button></div>)}</div>
            <div><h3 className="mb-3 text-sm font-bold">کانال‌های عمومی</h3>{searchChannels.map(c=><div key={c.id} className="panel-row mb-2 flex items-center gap-2 p-3"><Radio size={17} className="text-sky-300"/><div className="min-w-0 flex-1"><div className="truncate text-xs font-bold">{c.name}</div><div className="truncate text-[10px] muted">{c.description}</div></div><button className="btn-soft text-[10px]" onClick={()=>joinSpace('channel',c.id)}>اشتراک</button></div>)}</div>
          </div>
        </div>}

        {tab==='groups' && <div className="mx-auto max-w-4xl">
          <div className="mb-5 flex items-center justify-between"><div><h2 className="text-lg font-bold">گروه‌های گفتگو</h2><p className="mt-1 text-xs muted">فضای گفت‌وگوی خودت را ایجاد کن و اعضا را دعوت کن.</p></div><button className="btn-primary flex items-center gap-2 text-xs" onClick={()=>createSpace('group')}><Plus size={15}/> ساخت گروه</button></div>
          <div className="grid gap-3 sm:grid-cols-2">
            {groups.map(g=><div key={g.id} className="glass rounded-2xl p-4"><div className="flex items-start gap-3"><div className="grid h-11 w-11 place-items-center rounded-2xl bg-violet-500/15 text-violet-200"><Users size={20}/></div><div className="min-w-0 flex-1"><div className="truncate text-sm font-bold">{g.name}</div><div className="mt-1 text-[10px] muted">{g.is_public?'عمومی':'خصوصی'} · {g.membership?.role||'غیرعضو'}</div></div>{!g.is_public&&<Shield size={15} className="text-slate-500"/>}</div><p className="mt-3 min-h-10 text-xs leading-6 muted">{g.description||'بدون توضیحات'}</p><div className="mt-3 flex gap-2">{g.membership?<button className="btn-primary flex-1 text-xs" onClick={()=>openTarget({id:g.id,kind:'group',title:g.name,isPublic:g.is_public,joined:true,role:g.membership.role,externalLink:g.external_link},'groups')}>باز کردن گفتگو</button>:g.is_public?<button className="btn-soft flex-1 text-xs" onClick={()=>joinSpace('group',g.id)}>عضویت</button>:<span className="flex-1 text-center text-[10px] muted">نیازمند لینک دعوت</span>}</div></div>)}
          </div>
        </div>}

        {tab==='channels' && <div className="mx-auto max-w-4xl">
          <div className="mb-5 flex items-center justify-between"><div><h2 className="text-lg font-bold">کانال‌ها</h2><p className="mt-1 text-xs muted">کانال اختصاصی ایجاد کن و اطلاع‌رسانی منظم داشته باش.</p></div><button className="btn-primary flex items-center gap-2 text-xs" onClick={()=>createSpace('channel')}><Plus size={15}/> ساخت کانال</button></div>
          <div className="grid gap-3 sm:grid-cols-2">
            {channels.map(c=><div key={c.id} className="glass rounded-2xl p-4"><div className="flex items-start gap-3"><div className="grid h-11 w-11 place-items-center rounded-2xl bg-sky-500/15 text-sky-200"><Radio size={20}/></div><div className="min-w-0 flex-1"><div className="truncate text-sm font-bold">{c.name}</div><div className="mt-1 text-[10px] muted">{c.is_public?'عمومی':'خصوصی'} · {c.membership?.role||'غیرمشترک'}</div></div>{!c.is_public&&<Shield size={15} className="text-slate-500"/>}</div><p className="mt-3 min-h-10 text-xs leading-6 muted">{c.description||'بدون توضیحات'}</p><div className="mt-3 flex gap-2">{c.membership?<button className="btn-primary flex-1 text-xs" onClick={()=>openTarget({id:c.id,kind:'channel',title:c.name,isPublic:c.is_public,joined:true,role:c.membership.role,externalLink:c.external_link},'channels')}>مشاهده کانال</button>:c.is_public?<button className="btn-soft flex-1 text-xs" onClick={()=>joinSpace('channel',c.id)}>اشتراک</button>:<span className="flex-1 text-center text-[10px] muted">نیازمند دعوت</span>}</div></div>)}
          </div>
        </div>}

        {tab === 'profile' && (
          <div className="mx-auto max-w-2xl">
            {isOwner && <button className="mb-4 flex w-full items-center gap-3 rounded-2xl border border-amber-300/25 bg-amber-400/10 p-4 text-right text-amber-100 transition hover:bg-amber-400/15" onClick={() => mobileNavigate('owner')}>
              <ShieldCheck size={22}/><span className="flex-1"><strong className="block text-sm">ورود به پنل مدیریت</strong><span className="mt-1 block text-[10px] text-amber-100/65">مدیریت کاربران، تیک آبی، VIP و پیام‌های سایت</span></span><span className="text-xs">←</span>
            </button>}
            <div className="glass rounded-3xl p-5 sm:p-7">
              <div className="flex items-center gap-4">
                <Avatar person={profile} size={68} />
                <div>
                  <h2 className="text-lg font-bold">{profile?.display_name || profile?.username}</h2>
                  <div className="mt-1 text-xs muted">@{profile?.username}</div>
                  <div className="mt-2 flex gap-1"><UserBadges person={profile} /></div>
                </div>
              </div>
              <div className="mt-6 grid gap-3">
                <label className="text-xs muted">نام نمایشی</label>
                <input className="input" value={displayName} onChange={e => setDisplayName(e.target.value)} maxLength={60} />
                <label className="text-xs muted">نام کاربری (۳ تا ۲۴ کاراکتر)</label>
                <input className="input text-left" dir="ltr" value={newUsername} onChange={e => setNewUsername(e.target.value)} maxLength={24} />
                <label className="text-xs muted">بیوگرافی</label>
                <textarea className="input min-h-24 resize-y" value={bio} onChange={e => setBio(e.target.value)} maxLength={250} />
                <label className="text-xs muted">عکس پروفایل</label>
                {isPremium
                  ? <input className="input text-xs" type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={e => setAvatarFile(e.target.files?.[0] || null)} />
                  : <div className="flex items-center gap-2 rounded-xl border border-amber-300/20 bg-amber-300/5 p-3 text-xs text-amber-100/90"><Lock size={15}/><span>آپلود و تغییر عکس پروفایل مخصوص کاربران پرمیوم است.</span></div>}
                <div className="flex flex-wrap gap-2">
                  <button className="btn-primary" onClick={saveProfile}>ذخیره تغییرات</button>
                  <button className="btn-soft flex items-center gap-2" onClick={copyProfileLink}><Copy size={14} /> کپی لینک پروفایل</button>
                </div>
              </div>
              <div className="mt-7 border-t border-white/10 pt-5">
                <div className="mb-3 flex items-center gap-2"><Palette size={17}/><h3 className="text-sm font-bold">انتخاب تم برنامه</h3></div>
                <p className="mb-3 text-[10px] muted">رنگ دلخواهت را انتخاب کن؛ تنظیم فقط برای همین دستگاه و حساب مرورگر ذخیره می‌شود.</p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {CHAT_THEMES.map(item => <button key={item.id} onClick={() => setTheme(item.id)}
                    className={'theme-option flex items-center gap-2 rounded-xl border p-3 text-right text-xs ' + (theme === item.id ? 'is-active' : '')}>
                    <span className="h-6 w-6 rounded-full border border-white/30" style={{ background: 'linear-gradient(135deg,' + item.accent + ',' + item.secondary + ')' }}/>
                    <span className="flex-1">{item.name}</span>
                    {theme === item.id && <Check size={14}/>}
                  </button>)}
                </div>
              </div>
            </div>
          </div>
        )}

        {tab==='owner' && <div className="mx-auto max-w-5xl">
          {!isOwner ? <div className="glass rounded-2xl p-8 text-center"><Shield size={30} className="mx-auto text-rose-300"/><h2 className="mt-3 font-bold">دسترسی غیرمجاز</h2></div> : <>
            <div className="mb-5 flex items-center gap-3"><ShieldCheck className="text-amber-200"/><div><h2 className="text-lg font-bold">پنل مدیریت مالک</h2><p className="text-xs muted">عملیات مدیریتی با توابع امن و RLS در دیتابیس کنترل می‌شوند.</p></div></div>
            <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
              {Object.entries({users:'کاربران',active:'آنلاین',groups:'گروه‌ها',channels:'کانال‌ها',dms:'گفتگوهای خصوصی'}).map(([key,title])=><div key={key} className="glass rounded-2xl p-4"><div className="text-2xl font-black text-violet-200">{adminStats[key]||0}</div><div className="mt-1 text-[10px] muted">{title}</div></div>)}
            </div>
            <section className="mb-6 overflow-hidden rounded-2xl border border-sky-300/20 bg-gradient-to-br from-sky-500/10 via-[#171528] to-amber-400/10 p-4 sm:p-5">
              <div className="mb-4 flex flex-wrap items-center gap-3">
                <div className="grid h-11 w-11 place-items-center rounded-xl border border-sky-200/25 bg-sky-300/10 text-xl text-sky-200"><ShieldCheck size={22}/></div>
                <div className="min-w-0 flex-1"><h3 className="font-bold text-sky-100">امتیازات حساب مالک</h3><p className="mt-1 text-[10px] muted">مدیریت تیک آبی و VIP برای حساب خودت</p></div>
                <span className="rounded-lg border border-amber-200/20 bg-amber-200/10 px-2 py-1 text-[9px] text-amber-100">OWNER</span>
              </div>
              {profile && session && <div className="flex flex-wrap items-center gap-3 rounded-xl border border-white/10 bg-black/20 p-3">
                <Avatar person={profile} size={44}/>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-bold">{profile.display_name || profile.username}</div>
                  <div className="mt-1 text-[10px] muted">@{profile.username}</div>
                  <div className="mt-2"><UserBadges person={profile}/></div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button className="btn-soft flex items-center gap-1 text-[10px]" onClick={()=>ownerAction('owner_set_verified',{p_user_id:session.user.id,p_verified:!profile.is_verified,p_note:'Owner self-service'},profile.is_verified?'تیک آبی حساب مالک برداشته شد.':'تیک آبی به حساب مالک داده شد.')}><BadgeCheck size={13}/>{profile.is_verified?'برداشتن تیک آبی':'گرفتن تیک آبی'}</button>
                  <button className="btn-soft flex items-center gap-1 text-[10px]" onClick={()=>{const days=window.prompt('چند روز VIP برای حساب مالک فعال شود؟','30');if(days===null)return;const n=Number(days);if(!Number.isInteger(n)||n<1||n>3650){setToast('مدت VIP باید بین ۱ تا ۳۶۵۰ روز باشد.');return;}ownerAction('owner_set_vip',{p_user_id:session.user.id,p_days:n},'VIP حساب مالک به مدت '+n+' روز فعال شد.');}}><Crown size={13}/>گرفتن / تمدید VIP</button>
                </div>
              </div>}
            </section>
            <section className="mb-6 overflow-hidden rounded-2xl border border-amber-300/20 bg-gradient-to-br from-amber-400/10 via-[#171528] to-violet-500/10 p-4 sm:p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3"><div className="grid h-11 w-11 place-items-center rounded-xl border border-amber-200/25 bg-amber-300/10 text-xl text-amber-200">✦</div><div><h3 className="font-bold text-amber-100">مدیریت عضویت پرمیوم</h3><p className="mt-1 text-[10px] muted">فعال‌سازی، تمدید و لغو اشتراک کاربران</p></div></div>
                <div className="rounded-xl border border-amber-200/20 bg-black/20 px-3 py-2 text-center"><div className="text-xl font-black text-amber-200">{adminUsers.filter(p=>activePremium(p.premium_until)).length}</div><div className="text-[9px] muted">پرمیوم فعال</div></div>
              </div>
              <div className="mb-3 text-[11px] font-semibold text-slate-300">کاربران دارای پرمیوم</div>
              <div className="space-y-2">
                {adminUsers.filter(p=>activePremium(p.premium_until)).length===0 ? <div className="rounded-xl border border-dashed border-white/10 p-4 text-center text-xs muted">فعلاً هیچ کاربری پرمیوم فعال ندارد.</div> : adminUsers.filter(p=>activePremium(p.premium_until)).map(p=><div key={p.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-200/10 bg-black/15 p-3">
                  <Avatar person={p} size={35}/>
                  <div className="min-w-0 flex-1"><div className="truncate text-xs font-bold">{p.display_name||p.username} <span className="muted">@{p.username}</span></div><div className="mt-1 text-[10px] text-amber-200">✦ تا {new Date(p.premium_until!).toLocaleDateString('fa-IR')}</div></div>
                  <button className="btn-soft text-[10px]" onClick={()=>{const days=window.prompt('چند روز به پرمیوم اضافه شود؟','30');if(days===null)return;const n=Number(days);if(!Number.isInteger(n)||n<1||n>3650){setToast('عدد باید بین ۱ تا ۳۶۵۰ باشد.');return;}ownerAction('owner_set_premium',{p_user_id:p.id,p_days:n},'پرمیوم تمدید شد.');}}>تمدید</button>
                  <button className="btn-danger text-[10px]" onClick={()=>{if(window.confirm('پرمیوم این کاربر لغو شود؟'))ownerAction('owner_set_premium',{p_user_id:p.id,p_days:0},'پرمیوم کاربر لغو شد.');}}>لغو</button>
                </div>)}
              </div>
              <p className="mt-3 text-[10px] muted">برای اعطای پرمیوم به کاربر جدید، در بخش مدیریت کاربران، دکمه «پرمیوم» کنار نام او را بزن.</p>
            </section>
            <div className="glass rounded-2xl p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h3 className="font-bold">مدیریت کاربران</h3><input className="input max-w-xs" value={adminQuery} onChange={e=>setAdminQuery(e.target.value)} placeholder="جستجوی کاربر…"/></div>
              <div className="space-y-2">
                {matchingUsers.map(p=><div key={p.id} className="panel-row flex flex-wrap items-center gap-3 p-3">
                  <Avatar person={p} size={38}/><div className="min-w-0 flex-1"><div className="truncate text-xs font-bold">{p.display_name||p.username} <span className="muted">@{p.username}</span></div><div className="mt-1 flex flex-wrap gap-1"><UserBadges person={p}/>{p.is_banned&&<span className="rounded-md bg-rose-500/10 px-2 py-0.5 text-[9px] text-rose-300">مسدود</span>}</div></div>
                  <div className="flex flex-wrap gap-1">
                    <button className="btn-soft flex items-center gap-1 text-[10px]" onClick={()=>ownerAction('owner_set_verified',{p_user_id:p.id,p_verified:!p.is_verified,p_note:'Owner panel'},p.is_verified?'تیک آبی برداشته شد.':'تیک آبی فعال شد.')}><BadgeCheck size={13}/>{p.is_verified?'لغو تیک':'تیک آبی'}</button>
                    <button className="btn-soft flex items-center gap-1 text-[10px]" onClick={()=>{const days=window.prompt('مدت VIP به روز را وارد کن:','30');if(days===null)return;const parsed=Number(days);if(!Number.isInteger(parsed)||parsed<1||parsed>3650){setToast('مدت VIP باید عددی بین ۱ تا ۳۶۵۰ روز باشد.');return;}ownerAction('owner_set_vip',{p_user_id:p.id,p_days:parsed},'VIP به مدت '+parsed+' روز ثبت شد.');}}><Crown size={13}/>VIP</button>
                    <button className="btn-soft flex items-center gap-1 text-[10px]" onClick={()=>{const days=window.prompt('مدت پرمیوم به روز را وارد کن (۰ برای لغو):','30');if(days===null)return;const parsed=Number(days);if(!Number.isInteger(parsed)||parsed<0||parsed>3650){setToast('مدت پرمیوم باید عددی بین ۰ تا ۳۶۵۰ روز باشد.');return;}ownerAction('owner_set_premium',{p_user_id:p.id,p_days:parsed},parsed===0?'پرمیوم کاربر لغو شد.':'پرمیوم به مدت '+parsed+' روز فعال شد.');}}><span>✦</span>{activePremium(p.premium_until)?'تمدید پرمیوم':'پرمیوم'}</button>
                    <button className="btn-danger flex items-center gap-1 text-[10px]" onClick={()=>ownerAction('owner_set_ban',{p_user_id:p.id,p_banned:!p.is_banned,p_reason:'Owner moderation',p_days:null},p.is_banned?'مسدودیت برداشته شد.':'حساب مسدود شد.')}><Ban size={13}/>{p.is_banned?'رفع مسدودیت':'مسدودسازی'}</button>
                  </div>
                </div>)}
              </div>
            </div>
            <div className="mt-6 glass rounded-2xl p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-bold">پیام و اطلاعیه‌های سایت</h3><p className="mt-1 text-[10px] muted">پیام منتشرشده در صفحه اصلی کاربران نمایش داده می‌شود.</p></div><button className="btn-primary text-xs" onClick={publishAnnouncement}>ارسال پیام به سایت</button></div>
              <div className="space-y-2">{adminAnnouncements.map(a=><div key={a.id} className="panel-row flex flex-wrap items-center justify-between gap-2 p-3"><div><div className="text-xs font-bold">{a.title}</div><div className="text-[10px] muted">{a.is_published?'منتشرشده':'پیش‌نویس'} · {shortDate(a.created_at)}</div></div><button className="btn-danger text-[10px]" onClick={()=>ownerAction('owner_delete_announcement',{p_id:a.id},'اطلاعیه حذف شد.')}>حذف</button></div>)}</div>
            </div>
            <div className="mt-6 grid gap-4 lg:grid-cols-2">
              <div className="glass rounded-2xl p-4"><h3 className="mb-3 font-bold">مدیریت گروه‌ها</h3>
                {adminGroups.map(g=><div key={g.id} className="panel-row mb-2 flex items-center justify-between gap-2 p-3"><div className="min-w-0"><div className="truncate text-xs font-bold">{g.name}</div><div className="text-[10px] muted">{g.is_public?'عمومی':'خصوصی'}</div></div><button className="btn-danger text-[10px]" onClick={()=>ownerAction('owner_delete_content',{p_target_type:'group',p_target_id:g.id},'گروه حذف شد.')}>حذف گروه</button></div>)}
              </div>
              <div className="glass rounded-2xl p-4"><h3 className="mb-3 font-bold">مدیریت کانال‌ها</h3>
                {adminChannels.map(c=><div key={c.id} className="panel-row mb-2 flex items-center justify-between gap-2 p-3"><div className="min-w-0"><div className="truncate text-xs font-bold">{c.name}</div><div className="text-[10px] muted">{c.is_public?'عمومی':'خصوصی'}</div></div><button className="btn-danger text-[10px]" onClick={()=>ownerAction('owner_delete_content',{p_target_type:'channel',p_target_id:c.id},'کانال حذف شد.')}>حذف کانال</button></div>)}
              </div>
            </div>
            <div className="mt-6 grid gap-4 lg:grid-cols-2">
              <div className="glass rounded-2xl p-4"><h3 className="mb-3 font-bold">گزارش‌های دریافتی</h3>{reports.length===0?<p className="text-xs muted">گزارش بازی وجود ندارد.</p>:reports.map(r=><div key={r.id} className="panel-row mb-2 p-3"><div className="text-xs font-bold">{r.target_type} · {r.reason}</div><div className="mt-1 text-[10px] muted">{shortDate(r.created_at)} · {r.status}</div>{r.details && <p className="mt-2 text-[10px] leading-6 muted">{r.details}</p>}<div className="mt-2 flex flex-wrap gap-2">
                <button className="btn-soft text-[10px]" onClick={()=>reviewReport(r.id,'resolved')}>رسیدگی شد</button>
                <button className="btn-soft text-[10px]" onClick={()=>reviewReport(r.id,'rejected')}>رد گزارش</button>
                {['private_message','group_message','channel_message','group','channel'].includes(r.target_type) && <button className="btn-danger text-[10px]" onClick={()=>ownerAction('owner_delete_content',{p_target_type:r.target_type,p_target_id:r.target_id},'محتوای گزارش‌شده حذف شد.')}>حذف محتوا</button>}
                {r.target_type==='user' && <button className="btn-danger text-[10px]" onClick={()=>ownerAction('owner_set_ban',{p_user_id:r.target_id,p_banned:true,p_reason:'User report',p_days:null},'کاربر گزارش‌شده مسدود شد.')}>مسدودسازی کاربر</button>}
              </div></div>)}</div>
              <div className="glass rounded-2xl p-4"><h3 className="mb-3 font-bold">تاریخچه اقدامات مالک</h3><div className="scrollbar max-h-80 space-y-2 overflow-y-auto">{auditLogs.map(log=><div key={log.id} className="panel-row p-3"><div className="text-xs font-bold">{log.action}</div><div className="mt-1 text-[10px] muted">{log.target_type||'—'} · {shortDate(log.created_at)}</div></div>)}</div></div>
            </div>
          </>}
        </div>}
      </section>}
    </main>
    <nav className="tg-mobile-bottom-nav" dir="rtl" aria-label="منوی اصلی">
      <button className={tab === 'inbox' ? 'active' : ''} onClick={() => mobileNavigate('inbox')}><MessageCircle size={23}/><span>گفتگوها</span></button>
      <button className={tab === 'discover' ? 'active' : ''} onClick={() => mobileNavigate('discover')}><UserRound size={23}/><span>مخاطبین</span></button>
      <button className={tab === 'groups' ? 'active' : ''} onClick={() => mobileNavigate('groups')}><Users size={23}/><span>گروه‌ها</span></button>
      <button className={tab === 'profile' ? 'active' : ''} onClick={() => mobileNavigate('profile')}><Settings size={23}/><span>تنظیمات</span></button>
      {isOwner && <button className={tab === 'owner' ? 'active' : ''} onClick={() => mobileNavigate('owner')}><ShieldCheck size={23}/><span>مدیریت</span></button>}
    </nav>
    <button className="tg-compose-fab" aria-label="گفتگوی جدید" onClick={() => mobileNavigate('discover')}><Plus size={27}/></button>
    {spaceEditorOpen && target && target.kind !== 'dm' && <div className="fixed inset-0 z-[70] grid place-items-center bg-black/75 p-4" onClick={()=>!spaceSaving&&setSpaceEditorOpen(false)}>
      <div className="glass scrollbar max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-violet-300/20 p-5 shadow-neon sm:p-7" dir="rtl" onClick={e=>e.stopPropagation()}>
        <div className="mb-5 flex items-center justify-between gap-3">
          <div><h2 className="text-lg font-black">ویرایش {target.kind === 'group' ? 'گروه' : 'کانال'}</h2><p className="mt-1 text-[10px] muted">این تغییرات فقط روی همین فضا اعمال می‌شود.</p></div>
          <button className="grid h-9 w-9 place-items-center rounded-xl bg-white/5 text-slate-300" onClick={()=>setSpaceEditorOpen(false)} disabled={spaceSaving}><X size={17}/></button>
        </div>
        <form className="space-y-4" onSubmit={e=>{e.preventDefault();saveSpaceEditor();}}>
          <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/15 p-3">
            <SpaceAvatar path={target.avatarPath} kind={target.kind} size={58}/>
            <div className="min-w-0 flex-1"><div className="text-xs font-bold">تصویر پروفایل فضا</div><div className="mt-1 text-[10px] muted">JPG، PNG، WEBP یا GIF · حداکثر ۱۰ مگابایت</div></div>
            {isPremium
              ? <label className="btn-soft cursor-pointer text-[10px]">انتخاب عکس<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={e=>setSpaceAvatarFile(e.target.files?.[0]||null)}/></label>
              : <span className="inline-flex items-center gap-1 rounded-lg border border-amber-300/20 bg-amber-300/5 px-2 py-2 text-[10px] text-amber-100"><Lock size={13}/> پرمیوم</span>}
          </div>
          {!isPremium && <div className="rounded-xl border border-amber-300/15 bg-amber-300/5 p-3 text-[10px] leading-6 text-amber-100/80">تغییر تصویر گروه و کانال فقط برای کاربران پرمیوم فعال است. سایر مشخصات فضا همچنان قابل ویرایش است.</div>}
          {spaceAvatarFile && <div className="text-[10px] text-violet-200">عکس جدید: {spaceAvatarFile.name}</div>}
          <div><label className="mb-1.5 block text-xs muted">نام فضا</label><input className="input" value={spaceEditorName} onChange={e=>setSpaceEditorName(e.target.value)} maxLength={60} required/></div>
          <div><label className="mb-1.5 block text-xs muted">شناسه و لینک عمومی</label><input className="input text-left" dir="ltr" value={spaceEditorSlug} onChange={e=>setSpaceEditorSlug(e.target.value)} maxLength={48} placeholder="my_nexor_space" required/><p className="mt-1 text-[9px] muted">فقط حروف انگلیسی کوچک، عدد، خط تیره و زیرخط.</p></div>
          <div><label className="mb-1.5 block text-xs muted">توضیحات</label><textarea className="input min-h-24 resize-y" value={spaceEditorDescription} onChange={e=>setSpaceEditorDescription(e.target.value)} maxLength={500}/></div>
          <div><label className="mb-1.5 block text-xs muted">لینک بیرونی</label><input className="input text-left" dir="ltr" value={spaceEditorLink} onChange={e=>setSpaceEditorLink(e.target.value)} placeholder="https://example.com"/></div>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className={'rounded-xl border p-3 text-xs '+(spaceEditorPublic?'border-sky-300/40 bg-sky-400/10 text-sky-100':'border-white/10 bg-black/10 muted')} onClick={()=>setSpaceEditorPublic(true)}>عمومی</button>
            <button type="button" className={'rounded-xl border p-3 text-xs '+(!spaceEditorPublic?'border-violet-300/40 bg-violet-400/10 text-violet-100':'border-white/10 bg-black/10 muted')} onClick={()=>setSpaceEditorPublic(false)}>خصوصی</button>
          </div>
          {target.kind === 'channel' && <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/10 p-3 text-xs"><input type="checkbox" checked={spaceEditorComments} onChange={e=>setSpaceEditorComments(e.target.checked)}/> اجازهٔ پاسخ و کامنت زیر پست‌های کانال</label>}
          <div className="flex gap-2 pt-2"><button type="submit" className="btn-primary flex-1" disabled={spaceSaving}>{spaceSaving?'در حال ذخیره…':'ذخیره تغییرات'}</button><button type="button" className="btn-soft" onClick={()=>setSpaceEditorOpen(false)} disabled={spaceSaving}>انصراف</button></div>
        </form>
      </div>
    </div>}
    {publicProfile && <div className="fixed inset-0 z-[60] grid place-items-center bg-black/70 p-4" onClick={()=>setPublicProfile(null)}>
      <div className="glass w-full max-w-sm rounded-3xl p-6 text-center shadow-neon" onClick={e=>e.stopPropagation()}>
        <button className="ml-auto grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-white/5" onClick={()=>setPublicProfile(null)}><X size={17}/></button>
        <div className="mx-auto mt-1 flex justify-center"><Avatar person={publicProfile} size={76}/></div>
        <h3 className="mt-4 text-lg font-bold">{publicProfile.display_name||publicProfile.username}</h3>
        <p className="mt-1 text-xs muted">@{publicProfile.username}</p>
        <div className="mt-3 flex justify-center"><UserBadges person={publicProfile}/></div>
        <p className="mt-4 whitespace-pre-wrap text-xs leading-7 text-slate-300">{publicProfile.bio||'بدون بیوگرافی'}</p>
        <button className="btn-primary mt-5 w-full" onClick={()=>{openDm(publicProfile);setPublicProfile(null);}}>شروع گفتگوی خصوصی</button>
      </div>
    </div>}
    {notice && <button className="fixed bottom-4 left-4 z-50 max-w-[min(600px,90vw)] rounded-xl border border-violet-300/30 bg-[#211c3e] px-4 py-3 text-right text-xs leading-6 shadow-2xl" onClick={()=>setNotice('')}>{notice}</button>}
  </div>;
}
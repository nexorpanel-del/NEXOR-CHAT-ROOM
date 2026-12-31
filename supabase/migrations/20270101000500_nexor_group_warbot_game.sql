create table if not exists public.group_warbot_games (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  created_by uuid not null references public.profiles(id) on delete restrict,
  status text not null default 'lobby' check (status in ('lobby','active','finished')),
  round_number integer not null default 1 check (round_number between 1 and 8),
  max_rounds integer not null default 8 check (max_rounds between 1 and 8),
  winner_user_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  finished_at timestamptz
);

create unique index if not exists group_warbot_one_open_game_per_group
  on public.group_warbot_games(group_id)
  where status in ('lobby','active');
create index if not exists group_warbot_games_group_created_idx
  on public.group_warbot_games(group_id, created_at desc);
create index if not exists group_warbot_games_created_by_idx
  on public.group_warbot_games(created_by);
create index if not exists group_warbot_games_winner_idx
  on public.group_warbot_games(winner_user_id);

create table if not exists public.group_warbot_players (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.group_warbot_games(id) on delete cascade,
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  faction text not null,
  resources integer not null default 6 check (resources between 0 and 1000),
  influence integer not null default 0 check (influence between 0 and 1000),
  research integer not null default 0 check (research between 0 and 1000),
  stability integer not null default 5 check (stability between 0 and 1000),
  score integer not null default 0 check (score between 0 and 100000),
  acted_round integer not null default 0,
  joined_at timestamptz not null default now(),
  unique (game_id, user_id)
);
create index if not exists group_warbot_players_game_score_idx
  on public.group_warbot_players(game_id, score desc, joined_at);
create index if not exists group_warbot_players_group_idx
  on public.group_warbot_players(group_id);
create index if not exists group_warbot_players_user_idx
  on public.group_warbot_players(user_id);

create table if not exists public.group_warbot_events (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.group_warbot_games(id) on delete cascade,
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  event_type text not null,
  message text not null,
  created_at timestamptz not null default now()
);
create index if not exists group_warbot_events_game_created_idx
  on public.group_warbot_events(game_id, created_at desc);
create index if not exists group_warbot_events_group_idx
  on public.group_warbot_events(group_id);
create index if not exists group_warbot_events_user_idx
  on public.group_warbot_events(user_id);

alter table public.group_warbot_games enable row level security;
alter table public.group_warbot_players enable row level security;
alter table public.group_warbot_events enable row level security;

drop policy if exists "group members read warbot games" on public.group_warbot_games;
create policy "group members read warbot games"
on public.group_warbot_games for select to authenticated
using (private.is_group_member(group_id));

drop policy if exists "group members read warbot players" on public.group_warbot_players;
create policy "group members read warbot players"
on public.group_warbot_players for select to authenticated
using (private.is_group_member(group_id));

drop policy if exists "group members read warbot events" on public.group_warbot_events;
create policy "group members read warbot events"
on public.group_warbot_events for select to authenticated
using (private.is_group_member(group_id));

revoke all on table public.group_warbot_games from anon, authenticated;
revoke all on table public.group_warbot_players from anon, authenticated;
revoke all on table public.group_warbot_events from anon, authenticated;
grant select on table public.group_warbot_games to authenticated;
grant select on table public.group_warbot_players to authenticated;
grant select on table public.group_warbot_events to authenticated;

create or replace function public.group_warbot_status(p_group_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_me uuid := (select auth.uid());
  v_game_id uuid;
begin
  if v_me is null then
    raise exception 'برای دیدن ربات باید وارد حساب شوی.' using errcode = '42501';
  end if;
  if not private.is_group_member(p_group_id) then
    raise exception 'فقط اعضای همین گروه می‌توانند وضعیت ربات را ببینند.' using errcode = '42501';
  end if;

  select g.id into v_game_id
  from public.group_warbot_games g
  where g.group_id = p_group_id
  order by case when g.status in ('lobby','active') then 0 else 1 end, g.created_at desc
  limit 1;

  if v_game_id is null then
    return jsonb_build_object('game', null, 'players', '[]'::jsonb, 'events', '[]'::jsonb);
  end if;

  return jsonb_build_object(
    'game', (
      select to_jsonb(g) from public.group_warbot_games g where g.id = v_game_id
    ),
    'players', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'user_id', p.user_id,
          'username', pr.username,
          'display_name', pr.display_name,
          'faction', p.faction,
          'resources', p.resources,
          'influence', p.influence,
          'research', p.research,
          'stability', p.stability,
          'score', p.score,
          'acted_this_round', p.acted_round >= g.round_number,
          'joined_at', p.joined_at
        ) order by p.score desc, p.joined_at asc
      )
      from public.group_warbot_players p
      join public.profiles pr on pr.id = p.user_id
      join public.group_warbot_games g on g.id = p.game_id
      where p.game_id = v_game_id
    ), '[]'::jsonb),
    'events', coalesce((
      select jsonb_agg(e.entry order by e.created_at asc)
      from (
        select jsonb_build_object(
          'id', ev.id, 'event_type', ev.event_type, 'message', ev.message, 'created_at', ev.created_at
        ) as entry, ev.created_at
        from public.group_warbot_events ev
        where ev.game_id = v_game_id
        order by ev.created_at desc
        limit 12
      ) e
    ), '[]'::jsonb)
  );
end;
$function$;

create or replace function public.group_warbot_action(p_group_id uuid, p_action text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_me uuid := (select auth.uid());
  v_game public.group_warbot_games%rowtype;
  v_player public.group_warbot_players%rowtype;
  v_display_name text;
  v_player_count integer;
  v_pending integer;
  v_winner uuid;
  v_factions text[] := array[
    'اتحاد سپهر','جمهوری سپیدار','کنفدراسیون آذر',
    'جمهوری نیلگون','اتحادیه کهکشان','ائتلاف مهتاب'
  ];
begin
  if v_me is null then
    raise exception 'برای استفاده از ربات باید وارد حساب شوی.' using errcode = '42501';
  end if;
  if not private.is_group_member(p_group_id) then
    raise exception 'فقط اعضای همین گروه می‌توانند با ربات کار کنند.' using errcode = '42501';
  end if;
  if not private.is_not_banned() then
    raise exception 'این حساب اجازه انجام این عملیات را ندارد.' using errcode = '42501';
  end if;
  if coalesce(p_action, '') not in ('start','join','launch','economy','diplomacy','research','stability') then
    raise exception 'دستور ربات معتبر نیست.';
  end if;

  select coalesce(pr.display_name, pr.username) into v_display_name
  from public.profiles pr where pr.id = v_me;

  if p_action = 'start' then
    if exists (
      select 1 from public.group_warbot_games g
      where g.group_id = p_group_id and g.status in ('lobby','active')
    ) then
      raise exception 'در این گروه هم‌اکنون یک بازی در جریان است.';
    end if;

    insert into public.group_warbot_games(group_id, created_by)
    values (p_group_id, v_me) returning * into v_game;

    insert into public.group_warbot_players(game_id, group_id, user_id, faction)
    values (v_game.id, p_group_id, v_me, v_factions[1]);

    insert into public.group_warbot_events(game_id, group_id, user_id, event_type, message)
    values (v_game.id, p_group_id, v_me, 'start',
      '🤖 ربات NEXOR: بازی استراتژی خیالی شروع شد. ' || v_display_name || ' اتاق بازی را ساخت؛ بقیه اعضا می‌توانند بپیوندند.');

    return public.group_warbot_status(p_group_id);
  end if;

  select * into v_game
  from public.group_warbot_games g
  where g.group_id = p_group_id and g.status in ('lobby','active')
  order by g.created_at desc
  limit 1
  for update;

  if not found then raise exception 'بازی فعالی وجود ندارد؛ اول یک بازی تازه بساز.'; end if;

  if p_action = 'join' then
    if v_game.status <> 'lobby' then raise exception 'بازی شروع شده و ورود بازیکن تازه بسته است.'; end if;
    if exists (select 1 from public.group_warbot_players p where p.game_id = v_game.id and p.user_id = v_me) then
      return public.group_warbot_status(p_group_id);
    end if;

    select count(*) into v_player_count from public.group_warbot_players p where p.game_id = v_game.id;
    if v_player_count >= 18 then raise exception 'ظرفیت این بازی ۱۸ بازیکن است.'; end if;

    insert into public.group_warbot_players(game_id, group_id, user_id, faction)
    values (v_game.id, p_group_id, v_me, v_factions[(v_player_count % array_length(v_factions, 1)) + 1]);

    insert into public.group_warbot_events(game_id, group_id, user_id, event_type, message)
    values (v_game.id, p_group_id, v_me, 'join', '🤝 ' || v_display_name || ' به بازی پیوست.');

    update public.group_warbot_games set updated_at = now() where id = v_game.id;
    delete from public.group_warbot_events ev where ev.game_id = v_game.id
      and ev.id not in (select keep.id from public.group_warbot_events keep where keep.game_id = v_game.id order by keep.created_at desc limit 20);
    return public.group_warbot_status(p_group_id);
  end if;

  if p_action = 'launch' then
    if v_game.status <> 'lobby' then raise exception 'این بازی قبلاً شروع شده است.'; end if;
    if v_game.created_by <> v_me and not private.can_manage_group(p_group_id) then
      raise exception 'فقط سازندهٔ بازی یا مدیر گروه می‌تواند بازی را شروع کند.';
    end if;
    select count(*) into v_player_count from public.group_warbot_players p where p.game_id = v_game.id;
    if v_player_count < 2 then raise exception 'برای شروع بازی حداقل دو بازیکن لازم است.'; end if;

    update public.group_warbot_games set status = 'active', round_number = 1, updated_at = now() where id = v_game.id;
    insert into public.group_warbot_events(game_id, group_id, user_id, event_type, message)
    values (v_game.id, p_group_id, v_me, 'launch', '🌍 ربات: بازی آغاز شد! هر بازیکن در هر دور یک اقدام انتزاعی انتخاب می‌کند.');
    return public.group_warbot_status(p_group_id);
  end if;

  if v_game.status <> 'active' then raise exception 'این بازی در حال حاضر فعال نیست.'; end if;

  select * into v_player from public.group_warbot_players p
  where p.game_id = v_game.id and p.user_id = v_me
  for update;
  if not found then raise exception 'اول از دکمهٔ پیوستن استفاده کن.'; end if;
  if v_player.acted_round >= v_game.round_number then
    raise exception 'اقدام این دورت قبلاً ثبت شده است؛ منتظر بقیه بازیکن‌ها بمان.';
  end if;

  if p_action = 'economy' then
    update public.group_warbot_players set resources = least(resources + 3, 1000),
      score = least(score + 2, 100000), acted_round = v_game.round_number where id = v_player.id;
    insert into public.group_warbot_events(game_id, group_id, user_id, event_type, message)
    values (v_game.id, p_group_id, v_me, 'economy', '🏙️ ' || v_display_name || ' اقتصاد اتحادش را گسترش داد؛ منابع افزایش یافت.');
  elsif p_action = 'diplomacy' then
    if v_player.resources < 1 then raise exception 'برای این اقدام حداقل یک منبع لازم داری.'; end if;
    update public.group_warbot_players set resources = resources - 1, influence = least(influence + 2, 1000),
      score = least(score + 2, 100000), acted_round = v_game.round_number where id = v_player.id;
    insert into public.group_warbot_events(game_id, group_id, user_id, event_type, message)
    values (v_game.id, p_group_id, v_me, 'diplomacy', '🤝 ' || v_display_name || ' با دیپلماسی نفوذ اتحادش را بیشتر کرد.');
  elsif p_action = 'research' then
    if v_player.resources < 1 then raise exception 'برای این اقدام حداقل یک منبع لازم داری.'; end if;
    update public.group_warbot_players set resources = resources - 1, research = least(research + 2, 1000),
      score = least(score + 3, 100000), acted_round = v_game.round_number where id = v_player.id;
    insert into public.group_warbot_events(game_id, group_id, user_id, event_type, message)
    values (v_game.id, p_group_id, v_me, 'research', '🔬 ' || v_display_name || ' روی دانش و فناوری سرمایه‌گذاری کرد.');
  elsif p_action = 'stability' then
    if v_player.resources < 1 then raise exception 'برای این اقدام حداقل یک منبع لازم داری.'; end if;
    update public.group_warbot_players set resources = resources - 1, stability = least(stability + 3, 1000),
      score = least(score + 1, 100000), acted_round = v_game.round_number where id = v_player.id;
    insert into public.group_warbot_events(game_id, group_id, user_id, event_type, message)
    values (v_game.id, p_group_id, v_me, 'stability', '🛡️ ' || v_display_name || ' روی ثبات و زیرساخت اتحادش کار کرد.');
  end if;

  select count(*) into v_pending from public.group_warbot_players p
  where p.game_id = v_game.id and p.acted_round < v_game.round_number;

  if v_pending = 0 then
    if v_game.round_number >= v_game.max_rounds then
      select p.user_id into v_winner from public.group_warbot_players p
      where p.game_id = v_game.id
      order by p.score desc, p.influence desc, p.research desc, p.stability desc, p.joined_at asc
      limit 1;
      update public.group_warbot_games set status = 'finished', winner_user_id = v_winner,
        finished_at = now(), updated_at = now() where id = v_game.id;
      insert into public.group_warbot_events(game_id, group_id, user_id, event_type, message)
      select v_game.id, p_group_id, v_winner, 'finished',
        '🏆 ربات: بازی تمام شد! ' || coalesce(pr.display_name, pr.username, 'بازیکن برتر') || ' با امتیاز بیشتر برنده شد.'
      from public.profiles pr where pr.id = v_winner;
    else
      update public.group_warbot_games set round_number = round_number + 1, updated_at = now() where id = v_game.id;
      insert into public.group_warbot_events(game_id, group_id, event_type, message)
      values (v_game.id, p_group_id, 'round', '🌟 همه اقدام کردند؛ دور بعدی شروع شد!');
    end if;
  else
    update public.group_warbot_games set updated_at = now() where id = v_game.id;
  end if;

  delete from public.group_warbot_events ev where ev.game_id = v_game.id
    and ev.id not in (select keep.id from public.group_warbot_events keep where keep.game_id = v_game.id order by keep.created_at desc limit 20);
  return public.group_warbot_status(p_group_id);
end;
$function$;

revoke all on function public.group_warbot_status(uuid) from public, anon;
revoke all on function public.group_warbot_action(uuid, text) from public, anon;
grant execute on function public.group_warbot_status(uuid) to authenticated;
grant execute on function public.group_warbot_action(uuid, text) to authenticated;

do $publication$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'group_warbot_games'
     ) then
    alter publication supabase_realtime add table public.group_warbot_games;
  end if;
end;
$publication$;

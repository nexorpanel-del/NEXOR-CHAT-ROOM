alter table public.group_warbot_games
  add column if not exists world_event_title text not null default 'بازسازی جهانی',
  add column if not exists world_event_description text not null default 'فرصت تازه‌ای برای پیشرفت و همکاری اتحادها.',
  add column if not exists world_event_action text not null default 'economy';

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
  v_event jsonb;
  v_events jsonb := '[
    {"title":"رونق بازار جهانی","description":"راه‌های تجاری باز شده‌اند؛ مدیریت اقتصاد این دور پاداش بیشتری دارد.","action":"economy"},
    {"title":"نشست بزرگ صلح","description":"کشورها برای همکاری آماده‌اند؛ دیپلماسی این دور امتیاز بیشتری می‌دهد.","action":"diplomacy"},
    {"title":"جهش علمی","description":"دانشگاه‌ها خبر از دستاورد تازه داده‌اند؛ پژوهش این دور پاداش می‌گیرد.","action":"research"},
    {"title":"جشن همبستگی","description":"مردم در کنار هم ایستاده‌اند؛ فرهنگ این دور پاداش بیشتری می‌گیرد.","action":"culture"},
    {"title":"زمستان سخت","description":"کمک‌رسانی و مراقبت از شهروندان اهمیت بیشتری دارد؛ امدادرسانی امتیاز اضافه دارد.","action":"relief"},
    {"title":"دوران بازسازی","description":"زیرساخت‌ها اولویت جهان شده‌اند؛ ثبات این دور پاداش بیشتری دارد.","action":"stability"}
  ]'::jsonb;
  v_factions text[] := array[
    'اتحاد سپهر','جمهوری سپیدار','کنفدراسیون آذر','جمهوری نیلگون',
    'اتحادیه کهکشان','ائتلاف مهتاب','اتحاد البرز','جمهوری باران',
    'کنفدراسیون خورشید','اتحادیه آریا','جمهوری آبی','ائتلاف شمال'
  ];
  v_bonus integer := 0;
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
  if coalesce(p_action, '') not in ('start','join','launch','economy','diplomacy','research','stability','culture','relief') then
    raise exception 'دستور ربات معتبر نیست.';
  end if;

  select coalesce(pr.display_name, pr.username) into v_display_name
  from public.profiles pr where pr.id = v_me;

  perform 1 from public.groups g where g.id = p_group_id for update;

  if p_action = 'start' then
    select * into v_game
    from public.group_warbot_games g
    where g.group_id = p_group_id and g.status in ('lobby','active')
    order by g.created_at desc limit 1
    for update;

    if found then
      if v_game.status = 'lobby' and not exists (
        select 1 from public.group_warbot_players p where p.game_id = v_game.id and p.user_id = v_me
      ) then
        select count(*) into v_player_count
        from public.group_warbot_players p where p.game_id = v_game.id;
        if v_player_count >= 18 then raise exception 'ظرفیت این بازی ۱۸ بازیکن است.'; end if;
        insert into public.group_warbot_players(game_id, group_id, user_id, faction)
        values (v_game.id, p_group_id, v_me, v_factions[(v_player_count % array_length(v_factions,1)) + 1]);
        insert into public.group_warbot_events(game_id, group_id, user_id, event_type, message)
        values (v_game.id, p_group_id, v_me, 'join', '🤝 ' || v_display_name || ' با فراخوان ربات به اتاق پیوست.');
        update public.group_warbot_games set updated_at = now() where id = v_game.id;
      end if;
      return public.group_warbot_status(p_group_id);
    end if;
  end if;

  if p_action = 'start' then
    v_event := v_events->floor(random() * jsonb_array_length(v_events))::int;
    insert into public.group_warbot_games(group_id,created_by,world_event_title,world_event_description,world_event_action)
    values (p_group_id,v_me,v_event->>'title',v_event->>'description',v_event->>'action')
    returning * into v_game;
    insert into public.group_warbot_players(game_id, group_id, user_id, faction)
    values (v_game.id, p_group_id, v_me, v_factions[1]);
    insert into public.group_warbot_events(game_id, group_id, user_id, event_type, message)
    values (v_game.id,p_group_id,v_me,'start',
      '🤖 NEXOR WARBOT فعال شد! ' || v_display_name || ' اولین اتحاد را ساخت. اعضا با دکمهٔ ربات وارد بازی شوند.');
    insert into public.group_warbot_events(game_id, group_id, event_type, message)
    values (v_game.id,p_group_id,'world_event',
      '🌍 رویداد جهانی: ' || v_game.world_event_title || ' — ' || v_game.world_event_description);
    return public.group_warbot_status(p_group_id);
  end if;

  select * into v_game
  from public.group_warbot_games g
  where g.group_id = p_group_id and g.status in ('lobby','active')
  order by g.created_at desc limit 1 for update;
  if not found then raise exception 'بازی فعالی وجود ندارد؛ روی دکمهٔ ربات بزن تا بازی تازه فعال شود.'; end if;

  if p_action = 'join' then
    if v_game.status <> 'lobby' then raise exception 'بازی شروع شده و ورود بازیکن تازه بسته است.'; end if;
    if exists (select 1 from public.group_warbot_players p where p.game_id = v_game.id and p.user_id = v_me) then
      return public.group_warbot_status(p_group_id);
    end if;
    select count(*) into v_player_count from public.group_warbot_players p where p.game_id = v_game.id;
    if v_player_count >= 18 then raise exception 'ظرفیت این بازی ۱۸ بازیکن است.'; end if;
    insert into public.group_warbot_players(game_id,group_id,user_id,faction)
    values (v_game.id,p_group_id,v_me,v_factions[(v_player_count % array_length(v_factions,1)) + 1]);
    insert into public.group_warbot_events(game_id,group_id,user_id,event_type,message)
    values (v_game.id,p_group_id,v_me,'join','🤝 '||v_display_name||' به بازی پیوست.');
    update public.group_warbot_games set updated_at=now() where id=v_game.id;
    delete from public.group_warbot_events ev where ev.game_id=v_game.id and ev.id not in (
      select keep.id from public.group_warbot_events keep where keep.game_id=v_game.id order by keep.created_at desc limit 20
    );
    return public.group_warbot_status(p_group_id);
  end if;

  if p_action = 'launch' then
    if v_game.status <> 'lobby' then raise exception 'این بازی قبلاً شروع شده است.'; end if;
    if v_game.created_by <> v_me and not private.can_manage_group(p_group_id) then
      raise exception 'فقط سازندهٔ بازی یا مدیر گروه می‌تواند بازی را شروع کند.';
    end if;
    select count(*) into v_player_count from public.group_warbot_players p where p.game_id=v_game.id;
    if v_player_count < 2 then raise exception 'برای شروع بازی حداقل دو بازیکن لازم است.'; end if;
    update public.group_warbot_games set status='active',round_number=1,updated_at=now() where id=v_game.id;
    insert into public.group_warbot_events(game_id,group_id,user_id,event_type,message)
    values (v_game.id,p_group_id,v_me,'launch','🌐 رقابت آغاز شد! در هر دور یک انتخاب هوشمندانه انجام بده.');
    return public.group_warbot_status(p_group_id);
  end if;

  if v_game.status <> 'active' then raise exception 'این بازی در حال حاضر فعال نیست.'; end if;
  select * into v_player from public.group_warbot_players p
  where p.game_id=v_game.id and p.user_id=v_me for update;
  if not found then raise exception 'اول با دکمهٔ پیوستن وارد بازی شو.'; end if;
  if v_player.acted_round >= v_game.round_number then
    raise exception 'اقدام این دورت قبلاً ثبت شده است؛ منتظر بقیه بازیکن‌ها بمان.';
  end if;

  v_bonus := case when p_action = v_game.world_event_action then 3 else 0 end;

  if p_action = 'economy' then
    update public.group_warbot_players set resources=least(resources+3,1000),
      score=least(score+2+v_bonus,100000),acted_round=v_game.round_number where id=v_player.id;
    insert into public.group_warbot_events(game_id,group_id,user_id,event_type,message)
    values (v_game.id,p_group_id,v_me,'economy','🏙️ '||v_display_name||' اقتصاد اتحادش را گسترش داد.'||
      case when v_bonus>0 then ' 🎁 پاداش رویداد جهانی: +'||v_bonus||' امتیاز!' else '' end);
  elsif p_action = 'diplomacy' then
    if v_player.resources < 1 then raise exception 'برای این انتخاب حداقل یک منبع لازم داری.'; end if;
    update public.group_warbot_players set resources=resources-1,influence=least(influence+2,1000),
      score=least(score+2+v_bonus,100000),acted_round=v_game.round_number where id=v_player.id;
    insert into public.group_warbot_events(game_id,group_id,user_id,event_type,message)
    values (v_game.id,p_group_id,v_me,'diplomacy','🤝 '||v_display_name||' با دیپلماسی نفوذ اتحادش را افزایش داد.'||
      case when v_bonus>0 then ' 🎁 پاداش رویداد جهانی: +'||v_bonus||' امتیاز!' else '' end);
  elsif p_action = 'research' then
    if v_player.resources < 1 then raise exception 'برای این انتخاب حداقل یک منبع لازم داری.'; end if;
    update public.group_warbot_players set resources=resources-1,research=least(research+2,1000),
      score=least(score+3+v_bonus,100000),acted_round=v_game.round_number where id=v_player.id;
    insert into public.group_warbot_events(game_id,group_id,user_id,event_type,message)
    values (v_game.id,p_group_id,v_me,'research','🔬 '||v_display_name||' روی دانش و نوآوری سرمایه‌گذاری کرد.'||
      case when v_bonus>0 then ' 🎁 پاداش رویداد جهانی: +'||v_bonus||' امتیاز!' else '' end);
  elsif p_action = 'stability' then
    if v_player.resources < 1 then raise exception 'برای این انتخاب حداقل یک منبع لازم داری.'; end if;
    update public.group_warbot_players set resources=resources-1,stability=least(stability+3,1000),
      score=least(score+1+v_bonus,100000),acted_round=v_game.round_number where id=v_player.id;
    insert into public.group_warbot_events(game_id,group_id,user_id,event_type,message)
    values (v_game.id,p_group_id,v_me,'stability','🏛️ '||v_display_name||' روی بازسازی و ثبات کار کرد.'||
      case when v_bonus>0 then ' 🎁 پاداش رویداد جهانی: +'||v_bonus||' امتیاز!' else '' end);
  elsif p_action = 'culture' then
    if v_player.resources < 1 then raise exception 'برای این انتخاب حداقل یک منبع لازم داری.'; end if;
    update public.group_warbot_players set resources=resources-1,influence=least(influence+1,1000),
      stability=least(stability+2,1000),score=least(score+3+v_bonus,100000),
      acted_round=v_game.round_number where id=v_player.id;
    insert into public.group_warbot_events(game_id,group_id,user_id,event_type,message)
    values (v_game.id,p_group_id,v_me,'culture','🎭 '||v_display_name||' با جشنوارهٔ فرهنگی همبستگی اتحادش را بیشتر کرد.'||
      case when v_bonus>0 then ' 🎁 پاداش رویداد جهانی: +'||v_bonus||' امتیاز!' else '' end);
  elsif p_action = 'relief' then
    if v_player.resources < 1 then raise exception 'برای این انتخاب حداقل یک منبع لازم داری.'; end if;
    update public.group_warbot_players set resources=resources-1,stability=least(stability+4,1000),
      score=least(score+2+v_bonus,100000),acted_round=v_game.round_number where id=v_player.id;
    insert into public.group_warbot_events(game_id,group_id,user_id,event_type,message)
    values (v_game.id,p_group_id,v_me,'relief','🧡 '||v_display_name||' برنامهٔ امداد و حمایت مردمی را اجرا کرد.'||
      case when v_bonus>0 then ' 🎁 پاداش رویداد جهانی: +'||v_bonus||' امتیاز!' else '' end);
  end if;

  select count(*) into v_pending from public.group_warbot_players p
  where p.game_id=v_game.id and p.acted_round < v_game.round_number;

  if v_pending=0 then
    if v_game.round_number >= v_game.max_rounds then
      select p.user_id into v_winner from public.group_warbot_players p where p.game_id=v_game.id
      order by p.score desc,p.influence desc,p.research desc,p.stability desc,p.joined_at asc limit 1;
      update public.group_warbot_games set status='finished',winner_user_id=v_winner,
        finished_at=now(),updated_at=now() where id=v_game.id;
      insert into public.group_warbot_events(game_id,group_id,user_id,event_type,message)
      select v_game.id,p_group_id,v_winner,'finished',
        '🏆 ربات: فصل به پایان رسید! '||coalesce(pr.display_name,pr.username,'بازیکن برتر')||
        ' با مدیریت هوشمندانه و '||coalesce((select p.score from public.group_warbot_players p where p.game_id=v_game.id and p.user_id=v_winner),0)||' امتیاز قهرمان شد.'
      from public.profiles pr where pr.id=v_winner;
    else
      v_event := v_events->floor(random()*jsonb_array_length(v_events))::int;
      update public.group_warbot_games set round_number=round_number+1,updated_at=now(),
        world_event_title=v_event->>'title',world_event_description=v_event->>'description',
        world_event_action=v_event->>'action' where id=v_game.id;
      insert into public.group_warbot_events(game_id,group_id,event_type,message)
      values (v_game.id,p_group_id,'round',
        '🌟 دور '||(v_game.round_number+1)||' آغاز شد! رویداد جدید: '||(v_event->>'title')||' — '||(v_event->>'description'));
    end if;
  else
    update public.group_warbot_games set updated_at=now() where id=v_game.id;
  end if;

  delete from public.group_warbot_events ev where ev.game_id=v_game.id and ev.id not in (
    select keep.id from public.group_warbot_events keep where keep.game_id=v_game.id order by keep.created_at desc limit 20
  );
  return public.group_warbot_status(p_group_id);
end;
$function$;

revoke all on function public.group_warbot_action(uuid,text) from public,anon;
grant execute on function public.group_warbot_action(uuid,text) to authenticated;
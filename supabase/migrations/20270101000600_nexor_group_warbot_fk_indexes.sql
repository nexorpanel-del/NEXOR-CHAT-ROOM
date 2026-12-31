create index if not exists group_warbot_games_created_by_idx on public.group_warbot_games(created_by);
create index if not exists group_warbot_games_winner_idx on public.group_warbot_games(winner_user_id);
create index if not exists group_warbot_players_group_idx on public.group_warbot_players(group_id);
create index if not exists group_warbot_players_user_idx on public.group_warbot_players(user_id);
create index if not exists group_warbot_events_group_idx on public.group_warbot_events(group_id);
create index if not exists group_warbot_events_user_idx on public.group_warbot_events(user_id);
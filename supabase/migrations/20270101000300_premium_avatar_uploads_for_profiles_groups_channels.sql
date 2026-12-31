create or replace function private.enforce_premium_profile_avatar_change()
returns trigger
language plpgsql
set search_path to ''
as $function$
begin
  if new.avatar_url is not null
     and (tg_op = 'INSERT' or new.avatar_url is distinct from old.avatar_url)
     and not private.is_premium_user((select auth.uid())) then
    raise exception 'تغییر عکس پروفایل فقط برای کاربران پرمیوم فعال است.'
      using errcode = '42501';
  end if;
  return new;
end;
$function$;

create or replace function private.enforce_premium_space_avatar_change()
returns trigger
language plpgsql
set search_path to ''
as $function$
begin
  if new.avatar_path is not null
     and (tg_op = 'INSERT' or new.avatar_path is distinct from old.avatar_path)
     and not private.is_premium_user((select auth.uid())) then
    raise exception 'تغییر عکس گروه یا کانال فقط برای کاربران پرمیوم فعال است.'
      using errcode = '42501';
  end if;
  return new;
end;
$function$;

drop trigger if exists profiles_premium_avatar_guard on public.profiles;
create trigger profiles_premium_avatar_guard
before insert or update of avatar_url on public.profiles
for each row execute function private.enforce_premium_profile_avatar_change();

drop trigger if exists groups_premium_avatar_guard on public.groups;
create trigger groups_premium_avatar_guard
before insert or update of avatar_path on public.groups
for each row execute function private.enforce_premium_space_avatar_change();

drop trigger if exists channels_premium_avatar_guard on public.channels;
create trigger channels_premium_avatar_guard
before insert or update of avatar_path on public.channels
for each row execute function private.enforce_premium_space_avatar_change();

drop policy if exists "users upload own avatar folder" on storage.objects;
drop policy if exists "users update own avatar folder" on storage.objects;

create policy "premium users upload own avatar folder"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'nexor-avatars'
  and (storage.foldername(name))[1] = ((select auth.uid()))::text
  and private.is_premium_user((select auth.uid()))
);

create policy "premium users update own avatar folder"
on storage.objects
for update
to authenticated
using (
  bucket_id = 'nexor-avatars'
  and (storage.foldername(name))[1] = ((select auth.uid()))::text
  and private.is_premium_user((select auth.uid()))
)
with check (
  bucket_id = 'nexor-avatars'
  and (storage.foldername(name))[1] = ((select auth.uid()))::text
  and private.is_premium_user((select auth.uid()))
);
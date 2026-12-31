create or replace function private.is_premium_user(p_user_id uuid)
returns boolean
language sql
stable
set search_path to ''
as $function$
  select p_user_id is not null
     and p_user_id = (select auth.uid())
     and exists (
       select 1
       from public.profiles p
       where p.id = p_user_id
         and p.premium_until > now()
     );
$function$;

revoke all on function private.is_premium_user(uuid) from public;
grant execute on function private.is_premium_user(uuid) to authenticated;

create or replace function private.enforce_premium_media_attachments()
returns trigger
language plpgsql
set search_path to ''
as $function$
begin
  if new.attachment_path is not null then
    if tg_op = 'INSERT' or new.attachment_path is distinct from old.attachment_path then
      if not private.is_premium_user(new.sender_id) then
        raise exception 'ارسال عکس و فایل فقط برای کاربران پرمیوم فعال است.'
          using errcode = '42501';
      end if;
    end if;
  end if;
  return new;
end;
$function$;

drop trigger if exists private_messages_premium_media_guard on public.private_messages;
create trigger private_messages_premium_media_guard
before insert or update on public.private_messages
for each row execute function private.enforce_premium_media_attachments();

drop trigger if exists group_messages_premium_media_guard on public.group_messages;
create trigger group_messages_premium_media_guard
before insert or update on public.group_messages
for each row execute function private.enforce_premium_media_attachments();

drop trigger if exists channel_messages_premium_media_guard on public.channel_messages;
create trigger channel_messages_premium_media_guard
before insert or update on public.channel_messages
for each row execute function private.enforce_premium_media_attachments();

drop policy if exists "members upload authorized private nexor media" on storage.objects;
drop policy if exists "users update own private media" on storage.objects;

create policy "premium users upload authorized private nexor media"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'nexor-media'
  and private.is_premium_user((select auth.uid()))
  and (storage.foldername(name))[3] = ((select auth.uid()))::text
  and (
    (
      (storage.foldername(name))[1] = 'dm'
      and private.is_dm_member(((storage.foldername(name))[2])::uuid)
    )
    or (
      (storage.foldername(name))[1] = 'groups'
      and private.is_group_member(((storage.foldername(name))[2])::uuid)
    )
    or (
      (storage.foldername(name))[1] = 'channels'
      and private.can_manage_channel(((storage.foldername(name))[2])::uuid)
    )
  )
);

create policy "premium users update own private media"
on storage.objects
for update
to authenticated
using (
  bucket_id = 'nexor-media'
  and private.is_premium_user((select auth.uid()))
  and (storage.foldername(name))[3] = ((select auth.uid()))::text
  and (
    (
      (storage.foldername(name))[1] = 'dm'
      and private.is_dm_member(((storage.foldername(name))[2])::uuid)
    )
    or (
      (storage.foldername(name))[1] = 'groups'
      and private.is_group_member(((storage.foldername(name))[2])::uuid)
    )
    or (
      (storage.foldername(name))[1] = 'channels'
      and private.can_manage_channel(((storage.foldername(name))[2])::uuid)
    )
  )
)
with check (
  bucket_id = 'nexor-media'
  and private.is_premium_user((select auth.uid()))
  and (storage.foldername(name))[3] = ((select auth.uid()))::text
  and (
    (
      (storage.foldername(name))[1] = 'dm'
      and private.is_dm_member(((storage.foldername(name))[2])::uuid)
    )
    or (
      (storage.foldername(name))[1] = 'groups'
      and private.is_group_member(((storage.foldername(name))[2])::uuid)
    )
    or (
      (storage.foldername(name))[1] = 'channels'
      and private.can_manage_channel(((storage.foldername(name))[2])::uuid)
    )
  )
);
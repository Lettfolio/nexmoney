-- R153: email_queue — a signed-in caller cannot INSERT a row that is already sent or sending, nor stamp a
-- sent_at on an unsent row by UPDATE (clearing it to null when re-queueing is still allowed).
-- R97 (S-4) guarded UPDATE and DELETE; INSERT was left open (R97 carried item "email_queue INSERT straight to
-- `sent` unguarded"), so a staff session could write a row that reads as an email the firm sent when it never
-- went. Every insert the app and the database functions make today leaves status and sent_at to their defaults
-- ('queued', null), so nothing legitimate is refused. The sender (service role, auth.uid() is null) is unchanged.
-- The body below is the live definition (md5 of pg_get_functiondef 82a19d5ab15f0b15da1e5fd099c7e3ad on
-- 20 Dec 2026) with the INSERT branch added. CREATE OR REPLACE keeps the grants; idempotent.

create or replace function public.guard_email_queue_status() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  -- R97 · sql-3: only the sender (service role, auth.uid() is null) may mark a row sent/sending or remove a row that is not queued/failed/cancelled.
  if auth.uid() is not null then
    -- R153: …or insert one that is already sent/sending, or carries a sent_at.
    if tg_op = 'INSERT' and (new.status in ('sent','sending') or new.sent_at is not null) then
      raise exception 'email_queue: only the sender may insert a row that is sent, sending or has a sent time' using errcode = '42501';
    end if;
    -- R153: …or stamp a sent_at on a row the sender has not sent (status unchanged would still read as sent).
    if tg_op = 'UPDATE' and new.sent_at is not null and new.sent_at is distinct from old.sent_at then
      raise exception 'email_queue: only the sender may set sent_at' using errcode = '42501';
    end if;
    if tg_op = 'UPDATE' and new.status in ('sent','sending') and new.status is distinct from old.status then
      raise exception 'email_queue: only the sender may mark a row as %', new.status using errcode = '42501';
    end if;
    if tg_op = 'UPDATE' and old.status = 'sent' and (new.status is distinct from old.status or new.sent_at is distinct from old.sent_at) then
      raise exception 'email_queue: a sent row is read-only' using errcode = '42501';
    end if;
    if tg_op = 'DELETE' and old.status not in ('queued','failed','cancelled') then
      raise exception 'email_queue: a sent row cannot be deleted' using errcode = '42501';
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
revoke execute on function public.guard_email_queue_status() from public, anon, authenticated;
drop trigger if exists email_queue_status_guard on public.email_queue;
create trigger email_queue_status_guard before insert or update or delete on public.email_queue
  for each row execute function public.guard_email_queue_status();

-- VERIFY: select pg_get_triggerdef(oid) from pg_trigger where tgname = 'email_queue_status_guard';
--   → … BEFORE INSERT OR DELETE OR UPDATE ON public.email_queue …

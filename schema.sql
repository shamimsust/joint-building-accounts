-- Supabase SQL Editor-এ একবার চালান।
create table if not exists public.admins (user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.admins enable row level security;   -- কোনো policy নেই: শুধু dashboard থেকে বদলানো যাবে

create table if not exists public.records (
  kind text not null check (kind in ('settings','members','private','categories','decisions','payments','penaltyPayments','expenses','waivers','audit')),
  id text not null,
  data jsonb not null,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  primary key (kind, id),
  check (data->>'id' = id),
  check (kind not in ('payments','penaltyPayments','expenses') or (data->>'amount')::numeric > 0),
  check (kind <> 'waivers' or ((data->>'amount')::numeric > 0 and coalesce(data->>'reason','') <> '' and coalesce(data->>'authorizedBy','') <> ''))
);
create unique index if not exists records_ref_unique on public.records (kind, (data->>'ref')) where data ? 'ref' and kind <> 'audit';

create table if not exists public.record_history (
  seq bigserial primary key, kind text, id text, old_data jsonb, changed_at timestamptz default now(), changed_by uuid default auth.uid()
);
alter table public.record_history enable row level security;

create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from admins where user_id = auth.uid()) $$;

-- আর্থিক ইতিহাস রক্ষা: লেজার রেকর্ড মোছা যায় না, শুধু একবার "বাতিল" করা যায়
create or replace function public.guard_records() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then raise exception 'records cannot be deleted'; end if;
  if new.kind <> old.kind or new.id <> old.id then raise exception 'key cannot change'; end if;
  if old.kind in ('decisions','payments','penaltyPayments','expenses','waivers','audit') then
    if old.kind = 'audit' or old.data ? 'void' or not (new.data ? 'void') or (new.data - 'void') <> old.data then
      raise exception 'ledger records are immutable; void and re-enter instead';
    end if;
  end if;
  new.created_at := old.created_at; new.created_by := old.created_by;
  insert into record_history(kind, id, old_data) values (old.kind, old.id, old.data);
  return new;
end $$;
drop trigger if exists guard_records on public.records;
create trigger guard_records before update or delete on public.records for each row execute function public.guard_records();

alter table public.records enable row level security;
drop policy if exists read_public on public.records;
drop policy if exists admin_insert on public.records;
drop policy if exists admin_update on public.records;
-- সবাই পড়তে পারবে; ফোন/নোট (private) শুধু অ্যাডমিন।
-- শুধু লগইন করা সদস্যদের দেখাতে চাইলে নিচের policy-তে "for select to authenticated" লিখুন।
create policy read_public on public.records for select using (kind <> 'private' or public.is_admin());
create policy admin_insert on public.records for insert to authenticated with check (public.is_admin());
create policy admin_update on public.records for update to authenticated using (public.is_admin()) with check (public.is_admin());
grant select on public.records to anon, authenticated;
grant insert, update on public.records to authenticated;

create or replace function public.void_record(p_kind text, p_id text, p_info jsonb) returns void language plpgsql security invoker set search_path = public as $$
begin
  update records set data = data || jsonb_build_object('void', p_info) where kind = p_kind and id = p_id and not (data ? 'void');
  if not found then raise exception 'record not found or already void'; end if;
end $$;
create or replace function public.correct_record(p_kind text, p_old_id text, p_info jsonb, p_new jsonb) returns void language plpgsql security invoker set search_path = public as $$
begin
  perform void_record(p_kind, p_old_id, p_info);
  insert into records(kind, id, data) values (p_kind, p_new->>'id', p_new);
end $$;

-- লাইভ আপডেট
do $$ begin alter publication supabase_realtime add table public.records; exception when others then null; end $$;

-- অ্যাডমিন যোগ করুন (Authentication → Users-এ ব্যবহারকারী বানানোর পর):
-- insert into public.admins select id from auth.users where email = 'admin@example.com';

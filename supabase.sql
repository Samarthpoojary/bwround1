-- Signal Intercept: run this whole file once in Supabase > SQL Editor.
create table if not exists config (
  id int primary key default 1 check (id = 1),
  word text not null default '', open boolean not null default false,
  puzzles jsonb not null default '[]', shuffled_for text);
insert into config (id) values (1) on conflict do nothing;
create table if not exists teams (
  id text primary key, name text not null, code text not null,
  letters text[], state jsonb not null default '{}', created_at timestamptz not null default now());
-- Tables are locked: with RLS on and no policies, only the functions below can touch them.
alter table config enable row level security;
alter table teams enable row level security;

create or replace function now_ms() returns bigint language sql as $$ select (extract(epoch from clock_timestamp())*1000)::bigint $$;
create or replace function shuffle_word(w text) returns text[] language sql volatile as
$$ select array_agg(ch order by random()) from unnest(string_to_array(w, null)) ch $$;

-- ===== host =====
create or replace function host_get() returns jsonb language sql security definer set search_path = public as $$
  select jsonb_build_object('word', word, 'open', open, 'puzzles', puzzles,
    'teams', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'code', code) order by created_at), '[]') from teams))
  from config where id = 1 $$;

create or replace function host_save(c jsonb) returns void language plpgsql security definer set search_path = public as $$
declare old config; w text; o boolean;
begin
  select * into old from config where id = 1;
  w := upper(coalesce(c->>'word', '')); o := coalesce((c->>'open')::boolean, false);
  update config set word = w, open = o, puzzles = coalesce(c->'puzzles', '[]') where id = 1;
  delete from teams where id not in (select t->>'id' from jsonb_array_elements(coalesce(c->'teams', '[]')) t);
  insert into teams (id, name, code)
    select t->>'id', t->>'name', upper(t->>'code') from jsonb_array_elements(coalesce(c->'teams', '[]')) t
    on conflict (id) do update set name = excluded.name, code = excluded.code;
  if o then
    if old.shuffled_for is distinct from w then
      update teams set letters = shuffle_word(w), state = '{}';
      update config set shuffled_for = w where id = 1;
    else
      update teams set letters = shuffle_word(w) where letters is null;
    end if;
  end if;
end $$;

create or replace function host_results() returns jsonb language sql security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'state', state) order by created_at), '[]') from teams $$;

create or replace function host_reset(tid text default null) returns void language sql security definer set search_path = public as $$
  update teams set state = '{}' where tid is null or id = tid $$;

-- ===== players =====
create or replace function public_state() returns jsonb language sql security definer set search_path = public as $$
  select jsonb_build_object('open', (select open from config where id = 1),
    'teams', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name) order by name), '[]') from teams)) $$;

create or replace function board_of(t teams) returns jsonb language plpgsql security definer set search_path = public as $$
declare c config; pub jsonb; lets jsonb;
begin
  select * into c from config where id = 1;
  select coalesce(jsonb_agg((
    select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      't', q->>'t', 'p', q->>'p', 'img', q->>'img', 'o', q->'o',
      'n', case when q->>'t' = 'short' then length(q->>'a') end)) order by qi), '[]')
    from jsonb_array_elements(tile) with ordinality as x(q, qi)) order by ti), '[]')
  into pub from jsonb_array_elements(c.puzzles) with ordinality as y(tile, ti);
  select coalesce(jsonb_object_agg(k, t.letters[k::int + 1]), '{}') into lets from jsonb_object_keys(coalesce(t.state->'solved', '{}')) k;
  return jsonb_build_object('puzzles', pub, 'state', t.state, 'letters', lets, 'now', now_ms());
end $$;

create or replace function join_team(tid text, tcode text) returns jsonb language plpgsql security definer set search_path = public as $$
declare t teams; c config;
begin
  select * into c from config where id = 1;
  if not c.open then raise exception 'closed'; end if;
  select * into t from teams where id = tid and upper(code) = upper(trim(tcode));
  if not found then raise exception 'bad team'; end if;
  if t.state->'startedAt' is null then
    update teams set state = jsonb_build_object('startedAt', now_ms(), 'solved', '{}'::jsonb, 'q', '{}'::jsonb,
      'order', '[0,1,2,3,4,5,6,7,8]'::jsonb, 'wrong', 0, 'wrongAnswers', 0) where id = tid returning * into t;
  end if;
  return board_of(t);
end $$;

create or replace function check_answer(tid text, tcode text, tile int, qi int, ans text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t teams; c config; q jsonb; ok boolean; st jsonb; allok boolean; key text := tile::text || '-' || qi::text;
begin
  select * into c from config where id = 1;
  if not c.open then raise exception 'closed'; end if;
  select * into t from teams where id = tid and upper(code) = upper(trim(tcode));
  if not found or t.state->'startedAt' is null then raise exception 'bad team'; end if;
  st := t.state;
  if st->'finishedAt' is not null then raise exception 'finished'; end if;
  q := c.puzzles->tile->qi;
  if q is null then raise exception 'bad question'; end if;
  if q->>'t' = 'short' then ok := lower(trim(ans)) = lower(trim(q->>'a'));
  else ok := case when ans ~ '^[0-9]+$' then ans::int = (q->>'a')::int else false end; end if;
  if not ok then
    st := jsonb_set(st, '{wrongAnswers}', to_jsonb(coalesce((st->>'wrongAnswers')::int, 0) + 1));
    update teams set state = st where id = tid;
    return jsonb_build_object('correct', false);
  end if;
  st := jsonb_set(st, array['q', key], '1'::jsonb, true);
  allok := not exists (select 1 from generate_series(0, jsonb_array_length(c.puzzles->tile) - 1) i
                       where not jsonb_exists(st->'q', tile::text || '-' || i::text));
  if allok and not jsonb_exists(st->'solved', tile::text) then
    st := jsonb_set(st, array['solved', tile::text], to_jsonb(now_ms()), true);
  end if;
  update teams set state = st where id = tid;
  if allok then return jsonb_build_object('correct', true, 'solved', true, 'letter', t.letters[tile + 1]); end if;
  return jsonb_build_object('correct', true, 'solved', false);
end $$;

create or replace function save_order(tid text, tcode text, ord jsonb) returns void language plpgsql security definer set search_path = public as $$
declare t teams;
begin
  select * into t from teams where id = tid and upper(code) = upper(trim(tcode));
  if not found then raise exception 'bad team'; end if;
  if t.state->'finishedAt' is not null or jsonb_array_length(ord) <> 9 or (select count(*) from jsonb_object_keys(t.state->'solved')) < 9 then return; end if;
  update teams set state = jsonb_set(state, '{order}', ord) where id = tid;
end $$;

create or replace function submit_word(tid text, tcode text, ord jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare t teams; c config; w text; st jsonb;
begin
  select * into c from config where id = 1;
  select * into t from teams where id = tid and upper(code) = upper(trim(tcode));
  if not found or not c.open then raise exception 'bad team'; end if;
  st := t.state;
  if st->'finishedAt' is not null or jsonb_array_length(ord) <> 9 or (select count(*) from jsonb_object_keys(st->'solved')) < 9 then
    return jsonb_build_object('ok', false); end if;
  select string_agg(t.letters[e::int + 1], '' order by n) into w from jsonb_array_elements_text(ord) with ordinality as z(e, n);
  st := jsonb_set(st, '{order}', ord);
  if w = c.word then
    st := jsonb_set(st, '{finishedAt}', to_jsonb(now_ms()));
    update teams set state = st where id = tid;
    return jsonb_build_object('ok', true);
  end if;
  st := jsonb_set(st, '{wrong}', to_jsonb(coalesce((st->>'wrong')::int, 0) + 1));
  update teams set state = st where id = tid;
  return jsonb_build_object('ok', false);
end $$;

grant execute on all functions in schema public to anon;

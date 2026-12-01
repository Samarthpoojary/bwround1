-- Run this file in Supabase > SQL Editor to create or update the application schema and RPCs.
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

-- Explicit host allowlist. Populating this table is a manual, out-of-band setup step:
-- insert into host_users (user_id)
-- values ('<authenticated Supabase auth.users.uuid>'::uuid)
-- on conflict (user_id) do nothing;
-- Do not expose or grant browser access to this table.
create table if not exists host_users (
  user_id uuid primary key
);
alter table host_users enable row level security;

create or replace function now_ms() returns bigint language sql as $$ select (extract(epoch from clock_timestamp())*1000)::bigint $$;
create or replace function shuffle_word(w text) returns text[] language sql volatile as
$$ select array_agg(ch order by random()) from unnest(string_to_array(w, null)) ch $$;

create or replace function valid_tile_order(ord jsonb) returns boolean language plpgsql immutable as $$
begin
  if ord is null or jsonb_typeof(ord) <> 'array' or jsonb_array_length(ord) <> 9 then
    return false;
  end if;
  if exists (
    select 1 from jsonb_array_elements(ord) v
    where jsonb_typeof(v) <> 'number'
  ) then
    return false;
  end if;
  if exists (
    select 1 from jsonb_array_elements_text(ord) v
    where v !~ '^(0|1|2|3|4|5|6|7|8)$'
  ) then
    return false;
  end if;
  return (
    select count(distinct v) = 9
    from jsonb_array_elements_text(ord) v
  );
end $$;

create or replace function require_host() returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.role() <> 'authenticated'
     or auth.uid() is null
     or not exists (select 1 from host_users h where h.user_id = auth.uid()) then
    raise exception 'host authorization required';
  end if;
end $$;

-- ===== host =====
create or replace function host_get() returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform require_host();
  return (
    select jsonb_build_object('word', word, 'open', open, 'puzzles', puzzles,
      'teams', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'code', code) order by created_at), '[]') from teams))
    from config where id = 1
  );
end $$;

create or replace function host_save(c jsonb) returns void language plpgsql security definer set search_path = public as $$
declare old config; w text; o boolean;
begin
  perform require_host();
  if jsonb_typeof(c->'puzzles') is distinct from 'array' then
    raise exception 'setup must contain nine puzzle tiles';
  end if;
  if jsonb_array_length(c->'puzzles') <> 9 then
    raise exception 'setup must contain nine puzzle tiles';
  end if;
  if exists (
    select 1
    from jsonb_array_elements(c->'puzzles') as tiles(tile)
    where case
      when jsonb_typeof(tiles.tile) <> 'array' then true
      else jsonb_array_length(tiles.tile) not between 1 and 4
    end
  ) then
    raise exception 'each tile must contain one to four questions';
  end if;
  if exists (
    select 1
    from jsonb_array_elements(c->'puzzles') as tiles(tile)
    cross join lateral jsonb_array_elements(
      case when jsonb_typeof(tiles.tile) = 'array' then tiles.tile else '[]'::jsonb end
    ) as questions(q)
    where questions.q->>'t' = 'mc'
      and case
        when jsonb_typeof(questions.q->'o') is distinct from 'array' then true
        when jsonb_array_length(questions.q->'o') not between 2 and 5 then true
        when coalesce(questions.q->>'a', '') !~ '^[0-4]$' then true
        else (questions.q->>'a')::int >= jsonb_array_length(questions.q->'o')
      end
  ) then
    raise exception 'multiple-choice question must have one valid correct option';
  end if;
  select * into old from config where id = 1;
  w := upper(coalesce(c->>'word', '')); o := coalesce((c->>'open')::boolean, false);
  update config set word = w, open = o, puzzles = coalesce(c->'puzzles', '[]') where id = 1;
  delete from teams where id not in (select t->>'id' from jsonb_array_elements(coalesce(c->'teams', '[]')) t);
  insert into teams (id, name, code)
    select t->>'id', t->>'name', upper(t->>'code') from jsonb_array_elements(coalesce(c->'teams', '[]')) t
    on conflict (id) do update set name = excluded.name, code = excluded.code;
  if o then
    if old.shuffled_for is distinct from w then
      -- A changed secret word intentionally reshuffles and resets every existing team.
      update teams set letters = shuffle_word(w), state = '{}' where id is not null;
      update config set shuffled_for = w where id = 1;
    else
      update teams set letters = shuffle_word(w) where letters is null;
    end if;
  end if;
end $$;

create or replace function host_results() returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform require_host();
  return (
    select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'state', state) order by created_at), '[]') from teams
  );
end $$;

create or replace function host_reset(tid text default null) returns void language plpgsql security definer set search_path = public as $$
begin
  perform require_host();
  update teams set state = '{}' where tid is null or id = tid;
end $$;

-- ===== players =====
create or replace function public_state() returns jsonb language sql security definer set search_path = public as $$
  select jsonb_build_object('open', (select open from config where id = 1),
    'teams', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name) order by name), '[]') from teams)) $$;

create or replace function tile_word_position(w text, letters text[], tile_index int) returns int
language plpgsql immutable as $$
declare target text; target_index int; occurrence int := 0; i int; pos int := 0;
begin
  if letters is null or tile_index < 0 or tile_index >= coalesce(array_length(letters, 1), 0) then
    return 0;
  end if;
  target := letters[tile_index + 1];
  target_index := tile_index + 1;
  for i in 1..target_index loop
    if letters[i] = target then occurrence := occurrence + 1; end if;
  end loop;
  for i in 1..length(w) loop
    if substr(w, i, 1) = target then
      occurrence := occurrence - 1;
      if occurrence = 0 then
        pos := i - 1;
        exit;
      end if;
    end if;
  end loop;
  return pos;
end $$;

create or replace function board_of(t teams) returns jsonb language plpgsql security definer set search_path = public as $$
declare c config; pub jsonb; lets jsonb; positions jsonb := '{}'::jsonb; i int;
begin
  select * into c from config where id = 1;
  select coalesce(jsonb_agg((
    select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      't', q->>'t', 'p', q->>'p', 'img', q->>'img', 'o', q->'o',
      'n', case when q->>'t' = 'short' then length(regexp_replace(q->>'a', '[[:space:]]', '', 'g')) end,
      'g', case when q->>'t' = 'short' then (
        select coalesce(jsonb_agg(length(part) order by part_order), '[]'::jsonb)
        from regexp_split_to_table(btrim(q->>'a'), '[[:space:]]+')
          with ordinality as words(part, part_order)
        where part <> ''
      ) end)) order by qi), '[]')
    from jsonb_array_elements(tile) with ordinality as x(q, qi)) order by ti), '[]')
  into pub from jsonb_array_elements(c.puzzles) with ordinality as y(tile, ti);
  select coalesce(jsonb_object_agg(k, t.letters[k::int + 1]), '{}') into lets from jsonb_object_keys(coalesce(t.state->'solved', '{}')) k;
  if coalesce(array_length(t.letters, 1), 0) > 0 then
    for i in 1..array_length(t.letters, 1) loop
      if jsonb_exists(coalesce(t.state->'solved', '{}'::jsonb), (i - 1)::text) then
        positions := jsonb_set(positions, array[(i - 1)::text],
          to_jsonb(tile_word_position(c.word, t.letters, i - 1)), true);
      end if;
    end loop;
  end if;
  return jsonb_build_object('puzzles', pub, 'state', t.state, 'letters', lets, 'positions', positions, 'now', now_ms());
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
      'attempts', '{}'::jsonb, 'order', '[0,1,2,3,4,5,6,7,8]'::jsonb, 'wrong', 0, 'wrongAnswers', 0) where id = tid returning * into t;
  end if;
  return board_of(t);
end $$;

create or replace function check_answer(tid text, tcode text, tile int, qi int, ans text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t teams; c config; q jsonb; ok boolean; st jsonb; allok boolean; attempts int;
key text := tile::text || '-' || qi::text;
begin
  select * into c from config where id = 1;
  if not c.open then raise exception 'closed'; end if;
  select * into t from teams where id = tid and upper(code) = upper(trim(tcode));
  if not found or t.state->'startedAt' is null then raise exception 'bad team'; end if;
  st := t.state;
  if st->'finishedAt' is not null then raise exception 'finished'; end if;
  q := c.puzzles->tile->qi;
  if q is null then raise exception 'bad question'; end if;
  attempts := coalesce((coalesce(st->'attempts', '{}'::jsonb)->>key)::int, 0);
  if attempts >= 5 then raise exception 'too many attempts'; end if;
  if q->>'t' = 'short' then ok := lower(ans) = lower(q->>'a');
  else ok := case when ans ~ '^[0-9]+$' then ans::int = (q->>'a')::int else false end; end if;
  if not ok then
    st := jsonb_set(st, '{wrongAnswers}', to_jsonb(coalesce((st->>'wrongAnswers')::int, 0) + 1));
    st := jsonb_set(st, array['attempts', key], to_jsonb(attempts + 1), true);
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
  if allok then return jsonb_build_object('correct', true, 'solved', true, 'letter', t.letters[tile + 1],
    'position', tile_word_position(c.word, t.letters, tile)); end if;
  return jsonb_build_object('correct', true, 'solved', false);
end $$;

create or replace function save_order(tid text, tcode text, ord jsonb) returns void language plpgsql security definer set search_path = public as $$
declare t teams;
begin
  if not valid_tile_order(ord) then raise exception 'bad order'; end if;
  select * into t from teams where id = tid and upper(code) = upper(trim(tcode));
  if not found then raise exception 'bad team'; end if;
  if t.state->'finishedAt' is not null or (select count(*) from jsonb_object_keys(t.state->'solved')) < 9 then return; end if;
  update teams set state = jsonb_set(state, '{order}', ord) where id = tid;
end $$;

create or replace function submit_word(tid text, tcode text, ord jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare t teams; c config; w text; st jsonb;
begin
  if not valid_tile_order(ord) then raise exception 'bad order'; end if;
  select * into c from config where id = 1;
  select * into t from teams where id = tid and upper(code) = upper(trim(tcode));
  if not found or not c.open then raise exception 'bad team'; end if;
  st := t.state;
  if st->'finishedAt' is not null or (select count(*) from jsonb_object_keys(st->'solved')) < 9 then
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

revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function public_state() to anon;
grant execute on function join_team(text, text) to anon;
grant execute on function check_answer(text, text, int, int, text) to anon;
grant execute on function save_order(text, text, jsonb) to anon;
grant execute on function submit_word(text, text, jsonb) to anon;

grant execute on function host_get() to authenticated;
grant execute on function host_save(jsonb) to authenticated;
grant execute on function host_results() to authenticated;
grant execute on function host_reset(text) to authenticated;

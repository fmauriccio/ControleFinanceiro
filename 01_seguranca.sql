-- PASSO 1: rode depois de fazer backup. Não apaga nenhum dado.
-- Depois dele o site ANTIGO para de mostrar os dados (é o objetivo).
begin;

do $$
declare t text; p record;
begin
  foreach t in array array['membros','despesas','cartoes','compras','metas','rendas_extras'] loop
    if to_regclass('public.'||t) is null then
      raise exception 'Tabela % não existe. Nada foi alterado.', t;
    end if;
    execute format('alter table public.%I add column if not exists user_id uuid references auth.users(id) default auth.uid()', t);
    execute format('alter table public.%I enable row level security', t);
    for p in select policyname from pg_policies where schemaname='public' and tablename=t loop
      execute format('drop policy %I on public.%I', p.policyname, t);
    end loop;
    execute format('create policy dono on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;

  -- tabela de login antiga: fica bloqueada para todos pela API
  if to_regclass('public.usuarios') is not null then
    alter table public.usuarios enable row level security;
    for p in select policyname from pg_policies where schemaname='public' and tablename='usuarios' loop
      execute format('drop policy %I on public.usuarios', p.policyname);
    end loop;
    revoke all on public.usuarios from anon, authenticated;
  end if;
end $$;

commit;

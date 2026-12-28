-- PASSO 2: rode depois de criar sua conta no site novo e confirmar o e-mail.
-- Troque o e-mail abaixo. Vincula à sua conta os dados que já existiam.
do $$
declare uid uuid; t text;
begin
  select id into uid from auth.users where lower(email) = lower('SEU_EMAIL_AQUI');
  if uid is null then raise exception 'Conta não encontrada. Confira o e-mail.'; end if;
  foreach t in array array['membros','despesas','cartoes','compras','metas','rendas_extras'] loop
    execute format('update public.%I set user_id = $1 where user_id is null', t) using uid;
  end loop;
end $$;

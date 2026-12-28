# FamilyFinance

Controle financeiro familiar (HTML + Supabase).

## Colocar a versão nova no ar (nesta ordem)
1. Faça backup no Supabase (exporte as tabelas em CSV ou use Database > Backups).
2. Em Authentication > URL Configuration, informe o endereço do site em **Site URL**. O provedor **Email** deve estar ativo.
3. Rode `supabase/01_seguranca.sql` no SQL Editor. O site antigo deixa de mostrar os dados.
4. Publique os arquivos novos (`index.html` e a pasta `js/`).
5. Cadastre-se com seu e-mail, confirme e entre.
6. Troque o e-mail em `supabase/02_vincular_dados.sql`, rode e recarregue o site.
7. Em Authentication, desative novos cadastros se só você for usar.

Cada conta vê apenas os próprios dados; para a família ver o mesmo, use a mesma conta.

## Importar fatura
PDF (com texto), CSV ou OFX. O arquivo é lido no navegador e não é enviado a servidor.
Sempre confira a revisão e o total antes de importar. Não coloque faturas neste repositório.

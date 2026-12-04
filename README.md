# Jogo em Análise — starter

## 1. Criar o projeto Supabase
1. Cria um projeto em https://supabase.com
2. Abre SQL Editor e executa todo o conteúdo de `supabase.sql`.
3. Em Project Settings → API, copia o Project URL e a chave pública `anon`/`publishable`.
4. Cola ambos no início de `app.js`. Nunca coloques a chave `service_role` no browser.

## 2. Criar o primeiro administrador
1. Abre o site localmente ou publica-o no Netlify e cria uma conta com o teu email.
2. No Supabase, abre SQL Editor e executa, substituindo o email:
   ```sql
   update public.profiles
   set role = 'admin'
   where id = (select id from auth.users where email = 'TEU_EMAIL');
   ```
3. Termina sessão e inicia sessão novamente. O botão “Abrir backoffice” deve aparecer.

## 3. Testar
Podes abrir `index.html` diretamente para ver o desenho, mas autenticação e gravação só funcionam depois de ligares o Supabase. Para desenvolvimento local, usa um servidor estático (por exemplo, a extensão Live Server no VS Code).

## 4. Publicar no Netlify
Faz upload da pasta para um repositório GitHub e liga-o ao Netlify. Não é necessário build command nem publish directory especial: a raiz do projeto contém `index.html`.

## Notas de segurança
- O front-end usa apenas a chave pública Supabase; nunca publiques `service_role`.
- A segurança das tabelas depende das políticas RLS em `supabase.sql`.
- Esta é uma base inicial para desenvolvimento, não um produto pronto para produção. Antes de lançar, configura confirmação de email, recuperação de palavra-passe, limites de tentativas, termos/privacidade e testes de permissões.
- Não prometas resultados nem lucros em prognósticos; mostra sempre o histórico completo e usa linguagem responsável.

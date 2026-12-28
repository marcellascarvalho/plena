# PLENA
Personal Life Intelligence System. Sua vida. Sua direção.

App web instalável (PWA) para gestão da vida pessoal, em português do Brasil.

- `index.html`, `app.js`, `style.css`, `sw.js`: o que o GitHub Pages publica.
- `fonte/src/schema.js`: módulos, cadastros e campos. Telas e banco partem daqui.
- `fonte/src/logic.js`: regras de atenção, finanças, indicadores, projeções e comandos.
- `fonte/src/app.js`: telas, formulários, automações e notificações.
- `fonte/fn/`: funções do servidor (`avisos` envia notificações e alarmes, `ia` conversa e lê fotos, `ponte` busca notícias e liga Google, webhook e Atalhos).
- `fonte/plena.sql`: banco de dados, com isolamento por conta (RLS).

## Compilar
`cd fonte && npm install && sh build.sh`

## Dados e chaves
Os registros ficam no Supabase e nunca neste repositório. A chave presente no código é a pública, feita para o navegador.
A chave da IA (`IA_CHAVE`, do Google Gemini) fica só no servidor. `IA_MODELO` e `IA_URL` são opcionais, para outro provedor.

## Contas
O cadastro fecha depois da primeira conta confirmada. Para abrir a mais pessoas, aumente `max_contas` na tabela `config`.

## Fontes de conteúdo
As manchetes vêm do RSS do Google Notícias, permitido só para uso pessoal e não comercial. Uma versão comercial precisa de outra fonte.

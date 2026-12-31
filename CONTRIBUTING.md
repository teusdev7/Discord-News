# Como contribuir

## Relate um problema

Você pode [abrir uma issue no projeto original](https://github.com/teusdev7/medium-to-discord/issues/new/choose) sem criar um fork. Use o fork para propor mudanças em código ou documentação.

Pesquise nas [issues](https://github.com/teusdev7/medium-to-discord/issues) para ver se já existe um relato. Se encontrar o mesmo problema, acrescente detalhes que ajudem a reproduzi-lo.

Ao [abrir um bug](https://github.com/teusdev7/medium-to-discord/issues/new?template=bug.yml), inclua o comando executado, o resultado esperado e o comportamento observado. Substitua dados reais por exemplos fictícios. Use o [canal privado](SECURITY.md) para problemas de segurança.

Para propor uma mudança que afete a configuração ou o funcionamento do bot, vale discutir a ideia em uma [issue de melhoria](https://github.com/teusdev7/medium-to-discord/issues/new?template=melhoria.yml) antes de implementá-la.

## Crie e clone seu fork

Abra [Criar um fork](https://github.com/teusdev7/medium-to-discord/fork), escolha sua conta como proprietária e confirme em **Create fork**. Substitua `SEU_USUARIO` pelo seu nome de usuário do GitHub para clonar a cópia.

```sh
git clone https://github.com/SEU_USUARIO/medium-to-discord.git
cd medium-to-discord
```

Se já tiver uma cópia local, use **Sync fork** no GitHub. Na pasta do projeto, atualize a branch com `git switch main` e `git pull --ff-only`.

Com o Node.js 24 atualizado, crie uma branch para a mudança e confira os testes.

```sh
git switch -c corrigir-entrega
npm ci
npm test
```

Os testes usam o runtime local do Cloudflare Workers, SQLite temporário e respostas HTTP simuladas. Eles funcionam sem login na Cloudflare e sem webhooks. O comando `npm run ativar` publica uma instalação real e não faz parte do fluxo de testes.

## Encontre o código

| Arquivo | Responsabilidade |
| --- | --- |
| `src/sources.js` | Validação da lista, criação das fontes e detecção de URLs repetidas. |
| `src/feed-parser.js` | Leitura dos campos do XML de RSS e Atom. |
| `src/feed.js` | Consulta HTTPS, normalização dos links, datas e identificadores. |
| `src/medium.js` | Perfis, origem do RSS e identificadores permanentes do Medium. |
| `src/site.js` | Busca por domínio ou seção no Google Notícias. |
| `src/discord.js` | Validação de destinos, envio e limites de requisições. |
| `src/worker.js` | Agendamento, histórico e filas de entrega. |
| `scripts/` | Configuração, prévia e publicação. |
| `test/feeds.test.js` | Formatos de feed, redirecionamentos e erros de leitura. |
| `test/sources.test.js` | Validação e reconstrução de fontes, incluindo a busca por site. |
| `test/cli.test.js` | Arquivo local, exemplos e opções de terminal. |
| `test/news.test.js` | Integração do Worker com as filas, o Discord simulado e a recuperação após falhas. |

## Adicione uma fonte

Para acompanhar um site que publica RSS ou Atom, basta incluir a URL em `fontes.local.json`. Para uma seção indexada pelo Google Notícias, use o tipo `site`. Consulte os [exemplos](README.md#escolha-as-fontes).

Se uma integração exigir regras próprias, siga o exemplo de `MediumSource` e `SiteSource`. Reutilize `FeedSource`, preserve uma chave estável para o histórico e implemente `toJSON()` com os campos necessários para reconstruir a fonte. Registre a configuração em `src/sources.js` e as opções de terminal em `scripts/opcoes.js`. Cubra a leitura e a reativação com dados fictícios.

## Envie uma pull request

1. Mantenha a alteração focada em um problema. Para correções, inclua um teste que reproduza a falha.
2. Execute `npm test` e confira os arquivos com `git diff` e `git status`.
3. Faça os commits na sua branch e envie-a ao seu fork com `git push -u origin corrigir-entrega`. Ajuste o nome se usou outra branch.
4. Abra a [comparação de branches](https://github.com/teusdev7/medium-to-discord/compare) e escolha **compare across forks**. Em **base repository**, selecione `teusdev7/medium-to-discord` e a branch `main`. Em **head repository**, escolha seu fork e a branch `corrigir-entrega`.
5. Confira o diff e clique em **Create pull request**. Explique como testar a mudança. Se ela resolver uma issue, inclua `Closes #123` com o número correspondente.

Acompanhe os testes na aba **Checks** da pull request. O mantenedor revisa a proposta antes da integração. Se houver pedidos de mudança, envie novos commits para a mesma branch.

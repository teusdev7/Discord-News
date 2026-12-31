# Discord News

[![Testes](https://github.com/teusdev7/Discord-News/actions/workflows/ci.yml/badge.svg)](https://github.com/teusdev7/Discord-News/actions/workflows/ci.yml)
[![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-blue)](LICENSE)

Escolha as fontes que quer acompanhar e receba cada nova notícia como um link no Discord. O bot consulta **Medium, feeds RSS e Atom** e **sites indexados pelo Google Notícias**. Ele roda a cada minuto na Cloudflare, mesmo com o computador desligado.

**[Relatar um bug](https://github.com/teusdev7/Discord-News/issues/new?template=bug.yml)** · [Sugerir uma melhoria](https://github.com/teusdev7/Discord-News/issues/new?template=melhoria.yml) · [Criar um fork](https://github.com/teusdev7/Discord-News/fork) · [Contribuir](CONTRIBUTING.md)

## Experimente sem configurar o Discord

Instale o Node.js 24 atualizado. Clone o projeto e veja a prévia no terminal.

```sh
git clone https://github.com/teusdev7/Discord-News.git
cd Discord-News
npm ci
npm run previa
```

Sem opções ou arquivo de fontes, o bot acompanha **somente o [blog oficial do Medium](https://medium.com/blog)**. A prévia não exige conta na Cloudflare, não lê webhooks e não envia mensagens.

### Já tem uma cópia do projeto?

Se você clonou o repositório original antes da mudança de nome, atualize o endereço na pasta existente. Se `origin` aponta para seu próprio fork, mantenha esse endereço.

```sh
git remote set-url origin https://github.com/teusdev7/Discord-News.git
```

O Worker continua com o nome `medium-to-discord` para preservar as instalações existentes. A mudança de nome do repositório dispensa uma nova ativação.

## Escolha as fontes

Use de **1 a 10 fontes**. Para salvar a seleção, copie [fontes.exemplo.json](fontes.exemplo.json) para `fontes.local.json`, ao lado de `package.json`. Deixe na lista apenas as fontes desejadas. Por exemplo, para combinar o Medium, o New York Times e o LinkedIn Notícias, use o seguinte conteúdo.

```json
{
  "fontes": [
    { "tipo": "medium" },
    { "tipo": "feed", "url": "https://rss.nytimes.com/services/xml/rss/nyt/HomePage.xml" },
    { "tipo": "site", "url": "linkedin.com/news/story" }
  ]
}
```

Remova a entrada do Medium se quiser acompanhar apenas outros sites. Para trocar o blog por um autor, use `{ "tipo": "medium", "perfil": "nome-do-autor" }`. O nome pode incluir `@`.

| Fonte | Como configurar | Exemplo |
| --- | --- | --- |
| Medium | `medium` com `perfil` opcional | [Blog](https://medium.com/blog) ou autor |
| G1 | `feed` com URL do RSS | [Últimas notícias](https://g1.globo.com/rss/g1/) |
| Tecnoblog | `feed` com URL do RSS | [Tecnologia](https://tecnoblog.net/feed/) |
| The Verge | `feed` com URL do Atom | [Notícias](https://www.theverge.com/rss/index.xml) |
| The New York Times | `feed` com URL da seção | [Capa](https://rss.nytimes.com/services/xml/rss/nyt/HomePage.xml) ou [Tecnologia](https://rss.nytimes.com/services/xml/rss/nyt/Technology.xml) |
| LinkedIn Notícias | `site` com `linkedin.com/news/story` | [Resultados públicos via Google Notícias](https://news.google.com/rss/search?q=site%3Alinkedin.com%2Fnews%2Fstory&hl=pt-BR&gl=BR&ceid=BR%3Apt-419) |

**Para adicionar outro site**, procure o RSS ou Atom da editoria e informe a URL HTTPS do XML em `feed`. Se só tiver o domínio ou o caminho de uma seção, use `site`. Essa opção faz uma busca no Google Notícias, em português do Brasil. A cobertura e a atualização dependem da indexação. Os links passam pelo Google e o leitor pode precisar de uma assinatura ou login no destino. O bot não acessa sua conta, a linha do tempo personalizada ou publicações privadas do LinkedIn.

### Opções no terminal

`previa`, `verificar` e `ativar` aceitam as mesmas opções. Qualquer opção de fonte **substitui a lista inteira naquele comando**. Sem opções de fonte, o bot lê `fontes.local.json` e só usa o padrão se o arquivo estiver ausente. Uma prévia não muda a configuração publicada.

```sh
# Um autor do Medium
npm run previa -- --perfil nome-do-autor

# Apenas o New York Times e o LinkedIn Notícias
npm run previa -- --feed https://rss.nytimes.com/services/xml/rss/nyt/HomePage.xml --site linkedin.com/news/story

# Blog padrão do Medium e dois feeds externos
npm run previa -- --medium --feed https://g1.globo.com/rss/g1/ --feed https://www.theverge.com/rss/index.xml
```

Pode repetir `--perfil`, `--feed` e `--site`. Use aspas em URLs com parâmetros. A opção `--medium` inclui o blog padrão.

## Ative no Discord

1. Crie uma conta na Cloudflare. No Discord, abra **Configurações do servidor → Integrações → Webhooks** e crie um [webhook](https://support.discord.com/hc/pt-br/articles/228383668-Usando-Webhooks) por canal de texto. Selecione de 1 a 10 canais distintos, inclusive em servidores diferentes.
2. Confira a seleção com `npm run previa`. Execute `npm run verificar` para validar as fontes e os webhooks sem publicar. Cole uma URL por vez no campo oculto. Pressione Enter em branco para terminar.
3. Execute `npm run ativar` com a mesma seleção e a lista completa de webhooks. Autorize o Wrangler pelo navegador se solicitado. A ativação publica o Worker `medium-to-discord` na sua conta e substitui a configuração anterior. Uma fonte inválida interrompe a ativação antes da publicação.
4. Acompanhe com `npm run logs`. O primeiro [agendamento](https://developers.cloudflare.com/workers/configuration/cron-triggers/) pode levar até 15 minutos. Cada linha `Consulta concluída` identifica a fonte, o total de artigos válidos e o número de envios confirmados.

Se preferir, copie [webhooks.exemplo.json](webhooks.exemplo.json) para `webhooks.local.json` e preencha a lista `webhooks` com uma URL por item. O arquivo tem prioridade sobre o terminal. Os dois arquivos locais estão excluídos do Git. O segredo `DISCORD_CONFIG` armazena fontes, data de ativação e destinos na Cloudflare. **Guarde as URLs dos webhooks em local privado.** Consulte as [orientações de segurança](SECURITY.md).

Para adicionar ou remover fontes ou canais, altere a lista local e repita a verificação e a ativação. Instalações antigas com `--perfil` continuam compatíveis. Repita o perfil na ativação ou registre-o no arquivo. Para pausar, remova o agendamento em **Workers & Pages → medium-to-discord → Settings → Triggers**. A próxima ativação restaura o gatilho.

## Como as entregas funcionam

- Todos os canais recebem os mesmos links. A primeira ativação de uma fonte em um canal ignora artigos anteriores. O Discord controla a exibição das prévias.
- O bot lê RSS com `channel/item` e Atom com `feed/entry`. Cada item precisa de um link HTTPS válido e de uma data em `pubDate`, `dc:date`, `published` ou `updated`. Itens inválidos são ignorados. A leitura falha se nenhum artigo for válido ou se o XML exceder 4 MiB.
- Cada fonte tem seu próprio histórico no Durable Object com SQLite. O bot usa o ID permanente do Medium, o GUID do RSS, o ID do Atom ou, na ausência deles, a URL. Reordenar fontes ou webhooks preserva o histórico. Feeds diferentes que cobrem a mesma matéria podem enviar o mesmo link.
- Em cada ciclo, a fila de cada fonte tenta entregar até três artigos por canal, em ordem de publicação. Uma falha no site deixa as outras fontes e as entregas pendentes em funcionamento. Em caso de falha no Discord, o bot aumenta o intervalo entre tentativas e respeita o limite informado pelo serviço.
- Uma interrupção longa pode fazer um artigo sair do feed antes da leitura. Se a conexão cair após o Discord aceitar uma mensagem, a tentativa seguinte poderá repetir o link.

## Contribua

Para relatar um problema ou sugerir uma melhoria, consulte as [issues abertas](https://github.com/teusdev7/Discord-News/issues) e [abra uma issue](https://github.com/teusdev7/Discord-News/issues/new/choose) diretamente neste repositório. Você pode fazer isso sem criar um fork.

Para enviar código ou documentação, [crie um fork na sua conta](https://github.com/teusdev7/Discord-News/fork), faça as alterações em uma branch e abra uma pull request para a `main` deste projeto. O [guia de contribuição](CONTRIBUTING.md) mostra como clonar, testar e enviar a mudança.

Distribuído sob a [licença MIT](LICENSE).

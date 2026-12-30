# Medium to Discord

[![Testes](https://github.com/teusdev7/medium-to-discord/actions/workflows/ci.yml/badge.svg)](https://github.com/teusdev7/medium-to-discord/actions/workflows/ci.yml)
[![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-blue)](LICENSE)

Envie novos artigos do Medium para canais do Discord. O bot consulta o RSS a cada minuto na Cloudflare e publica um link por mensagem. Depois da ativação, você pode desligar o computador.

**[Relatar um bug](https://github.com/teusdev7/medium-to-discord/issues/new?template=bug.yml)** · [Sugerir uma melhoria](https://github.com/teusdev7/medium-to-discord/issues/new?template=melhoria.yml) · [Contribuir](CONTRIBUTING.md)

## Comece pelos webhooks

Você precisa de uma conta na Cloudflare, do Node.js 24 atualizado e de permissão para gerenciar webhooks nos canais de destino. Cada instalação usa a conta e os webhooks de quem a configura.

1. No Discord, abra **Configurações do servidor → Integrações → Webhooks**.
2. Crie um [webhook](https://support.discord.com/hc/pt-br/articles/228383668-Usando-Webhooks) para cada canal de texto. Escolha o canal, defina o nome que aparecerá nas mensagens e salve.
3. Copie as URLs e guarde-as em local privado. Você pode usar de 1 a 10 canais, inclusive em servidores diferentes.

## Instale e ative

```sh
git clone https://github.com/teusdev7/medium-to-discord.git
cd medium-to-discord
npm ci
npm run ativar
```

Cole um webhook por vez no terminal. A entrada fica oculta. Depois do último, pressione Enter com o campo vazio. Na primeira execução, o Wrangler abre o navegador para você autorizar a publicação na Cloudflare.

Por padrão, o bot acompanha o **[blog oficial do Medium](https://medium.com/blog)**. Para acompanhar um autor, use o comando abaixo no lugar de `npm run ativar`. Troque `nome-do-autor` pelo identificador do perfil.

```sh
npm run ativar -- --perfil nome-do-autor
```

Uma instalação acompanha uma fonte por vez. Se reconfigurar os canais de um perfil, repita a opção `--perfil`. A ativação substitui a lista de destinos do Worker `medium-to-discord` na conta selecionada.

> A configuração inicial ignora os artigos anteriores à ativação. O bot só envia links novos. Não há mensagem de teste nos canais.

## Confira o funcionamento

| Comando | O que faz |
| --- | --- |
| `npm run previa` | Lista os artigos disponíveis sem consultar o Discord. |
| `npm run verificar` | Valida o RSS e os destinos sem publicar o Worker nem enviar mensagens. |
| `npm run logs` | Mostra as próximas execuções do Worker ativo. Ctrl+C encerra a visualização. |
| `npm test` | Compila o Worker e executa os testes locais com serviços simulados. |

Os comandos `previa` e `verificar` também aceitam `-- --perfil nome-do-autor`.

O primeiro [agendamento da Cloudflare](https://developers.cloudflare.com/workers/configuration/cron-triggers/) pode levar até 15 minutos para começar. Nos registros, `Consulta concluída` indica que o ciclo terminou. O campo `artigos` conta os itens lidos e `envios` conta as mensagens confirmadas pelo Discord.

## Como as entregas funcionam

- Todos os destinos recebem os mesmos links. O Discord controla a exibição das prévias.
- O bot identifica cada artigo pelo ID do Medium. Editar o título ou alterar a ordem dos webhooks não provoca um novo envio.
- Um Durable Object com SQLite mantém uma fila por canal. Cada canal recebe até três artigos por ciclo, do mais antigo ao mais recente. Em caso de falha, o bot aumenta o intervalo entre tentativas e respeita os limites do Discord.
- A consulta ocorre a cada minuto. O tempo até o aviso também depende da atualização do [RSS do Medium](https://help.medium.com/hc/en-us/articles/214874118-Using-RSS-feeds-of-profiles-publications-and-topics). Uma interrupção longa pode deixar artigos fora do feed antes da leitura.
- Se a conexão cair depois que o Discord aceitar a mensagem e antes de confirmar o envio, a próxima tentativa poderá repetir o link.

## Troque os canais ou pause o bot

Execute a ativação novamente com a lista completa de webhooks. Se preferir um arquivo local, copie [webhooks.exemplo.json](webhooks.exemplo.json) para `webhooks.local.json` e preencha a lista `webhooks` com uma URL por item. Esse arquivo tem prioridade sobre o terminal e está excluído do Git.

A ativação grava os destinos no segredo `DISCORD_CONFIG` da Cloudflare. Depois de publicar, remova a cópia local se não precisar mais dela. **Nunca envie webhooks em issues, pull requests ou capturas de tela.**

Para pausar, abra **Workers & Pages → medium-to-discord → Settings → Triggers** na Cloudflare e remova o agendamento. Executar a ativação novamente restaura o gatilho.

## Contribua

Encontrou um erro? Consulte as [issues abertas](https://github.com/teusdev7/medium-to-discord/issues) e, se necessário, abra um relato com os passos para reproduzir o problema. Para enviar uma correção, siga o [guia de contribuição](CONTRIBUTING.md). Problemas que envolvam credenciais devem seguir as [orientações de segurança](SECURITY.md).

Distribuído sob a [licença MIT](LICENSE).

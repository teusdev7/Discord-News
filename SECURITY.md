# Segurança

## Relato privado

Use [Report a vulnerability](https://github.com/teusdev7/medium-to-discord/security/advisories/new) para comunicar um problema de segurança ao mantenedor. Inclua a versão afetada, o impacto e as condições em que o problema aparece. Use dados fictícios e não anexe credenciais.

O projeto recebe correções na versão atual da branch `main`.

## Proteja seus webhooks

Cada URL permite publicar no canal associado. Use a entrada oculta do instalador ou o arquivo local ignorado pelo Git. Antes de compartilhar os registros, remova tokens, URLs privadas e identificadores de conta.

Se um webhook aparecer em um local público, revogue-o nas integrações do Discord. Crie um substituto para o mesmo canal e repita a ativação com a lista completa de destinos. Apagar apenas a mensagem ou o arquivo que continha a URL não revoga o acesso.

## Escolha fontes de confiança

Configure feeds públicos em HTTPS. Não use credenciais, tokens de acesso ou URLs de webhooks como fontes. Os artigos são fornecidos por terceiros e podem levar a outros domínios. Ao usar `site`, o domínio e o caminho informados são enviados ao Google Notícias para fazer a busca.

Mantenha `fontes.local.json` e `webhooks.local.json` fora do repositório. Compartilhe apenas exemplos sem dados privados. Os testes em pull requests usam dados fictícios. A publicação do Worker é feita por quem instala o projeto na própria conta.

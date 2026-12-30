import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { convertV4MiniflareOptions, Miniflare } from "miniflare";
import { destinations, maxChannels, send, validateWebhooks, webhookUrl } from "../src/discord.js";
import { parseFeed, sourceFor } from "../src/medium.js";
import { options } from "../scripts/opcoes.js";

const config = JSON.parse(readFileSync("wrangler.jsonc", "utf8"));
// Destinos fictícios. O simulador intercepta as requisições de saída.
function mockTargets(count) {
  return Array.from({ length: count }, (_, i) => {
    const channel = String(100000000000000000n + BigInt(i));
    const url = ["https://discord.com", "api", "webhooks", channel, "x".repeat(60)].join("/");
    return { channel, url };
  });
}
const webhooks = mockTargets(3);
const since = Date.parse("2026-12-01T12:00:00Z");
const urls = webhooks.map(({ url }) => webhookUrl(url) + "?wait=true");

test("o blog é padrão e um perfil opcional aceita o nome com ou sem @", () => {
  assert.equal(options([]).source.key, "blog");
  assert.equal(options(["--perfil", "@Autor"]).source.key, sourceFor("autor").key);
  assert.equal(options(["--verificar"]).checkOnly, true);
  assert.throws(() => options(["--perfil"]));
  assert.throws(() => sourceFor("https://example.org"));
  assert.throws(() => sourceFor("../autor"));
  const xml = feed(2).replace("medium.com/blog", "medium.com/@Autor");
  assert.equal(parseFeed(xml, sourceFor("autor"))[0].id, "2");
  assert.throws(() => parseFeed(xml, sourceFor("outro")));
});

test("o número de canais é variável e a configuração rejeita listas inválidas", () => {
  assert.throws(() => destinations([]));
  assert.throws(() => destinations(mockTargets(maxChannels + 1)));
  assert.throws(() => destinations([webhooks[0], webhooks[0]]));
  assert.equal(destinations(mockTargets(1)).length, 1);
  assert.equal(destinations(mockTargets(maxChannels)).length, maxChannels);
});

function feed(...ids) {
  return `<rss xmlns:content="urn:content"><channel>
    <link>https://medium.com/blog?source=rss-user</link>
    <image><link>https://medium.com</link></image>
    ${ids.map(id => `<item>
      <guid isPermaLink="false">https://medium.com/p/${id}</guid>
      <title><![CDATA[Exemplo <item> & teste]]></title>
      <pubDate>${new Date(since + (id - 1) * 60000).toUTCString()}</pubDate>
      <link>https://revista.example/post-${id}?source=rss-user&amp;extra=1#inicio</link>
      <content:encoded><![CDATA[<item><link>https://outro.example</link></item>]]></content:encoded>
    </item>`).join("")}
  </channel></rss>`;
}

test("RSS reconhece CDATA, ordena por publicação, preserva a revista e elimina repetições", () => {
  const articles = parseFeed(feed(3, 2, 2));
  assert.deepEqual(articles.map(post => post.id), ["2", "3"]);
  assert.equal(articles[0].title, "Exemplo <item> & teste");
  assert.equal(articles[0].url, "https://revista.example/post-2?extra=1");
});

test("RSS rejeita perfil errado, feed inválido e páginas de erro", () => {
  for (const xml of [feed(), feed(2).replace("blog", "@outro"), "<html/>", feed(1).slice(0, -5)]) {
    assert.throws(() => parseFeed(xml));
  }
  assert.equal(parseFeed(feed(2).replace("https://revista", "http://revista"))[0].url, "https://medium.com/p/2");
});

test("configuração rejeita host incorreto e dois webhooks para o mesmo canal", async t => {
  assert.throws(() => webhookUrl(webhooks[0].url.replace("discord.com", "discord.com.example")));
  t.mock.method(globalThis, "fetch", async () => Response.json({ type: 1, channel_id: webhooks[0].channel }));
  await assert.rejects(validateWebhooks(webhooks.map(item => item.url)), /Canal repetido/);
});

test("o instalador aceita canais de servidores diferentes e só faz leituras", async t => {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    const index = calls.length;
    calls.push({ url, method: init.method ?? "GET" });
    return Response.json({ type: 1, guild_id: String(index), channel_id: webhooks[index].channel });
  });
  const checked = await validateWebhooks(webhooks.map(item => item.url));
  assert.deepEqual(checked, destinations(webhooks));
  assert.deepEqual(calls.map(item => item.method), ["GET", "GET", "GET"]);
});

test("o instalador oculta o endereço quando o Discord recusa uma consulta", async t => {
  t.mock.method(globalThis, "fetch", async () => { throw new Error(webhooks[0].url); });
  await assert.rejects(validateWebhooks([webhooks[0].url]), error =>
    error.message.includes("erro de conexão") && !error.message.includes(webhooks[0].url));
});

test("tratamento de limite do Discord e erro de conexão não revela o webhook", async t => {
  const stub = t.mock.method(globalThis, "fetch", async () => Response.json({retry_after: 3.25}, {status: 429}));
  assert.deepEqual(await send(webhooks[0].url, "https://medium.com"), {status: 429, retryMs: 3250});
  stub.mock.mockImplementation(() => { throw new Error(webhooks[0].url); });
  assert.deepEqual(await send(webhooks[0].url, "https://medium.com"), {status: 0});
});

// O simulador usa o Worker empacotado, com armazenamento SQLite e HTTP interceptado.
async function simulate(t, http, { directory, time, activated = since, targets = webhooks, profile } = {}) {
  const bundle = readFileSync(".wrangler/build/worker.js", "utf8");
  const mf = new Miniflare(convertV4MiniflareOptions({
    modules: true,
    script: time ? "Date.now = () => " + time + ";\n" + bundle : bundle,
    compatibilityDate: config.compatibility_date,
    cf: false,
    resourcePersistencePath: directory,
    durableObjects: { NEWS: { className: "News", useSQLite: true } },
    bindings: { DISCORD_CONFIG: JSON.stringify({ profile, since: activated, webhooks: targets }) },
    outboundService: http,
  }));
  t.after(() => mf.dispose());
  const worker = await mf.getWorker();
  return async () => {
    const result = await worker.scheduled({ cron: config.triggers.crons[0] });
    assert.equal(result.outcome, "ok");
  };
}

test("o cron ignora o histórico e publica dois artigos uma vez em cada canal", async t => {
  let xml = feed(0);
  const sent = [];
  const poll = await simulate(t, async request => {
    if (request.method === "GET") return new Response(xml);
    sent.push({ target: request.url, message: await request.json() });
    return Response.json({ id: "123" });
  });
  await poll();
  assert.equal(sent.length, 0);
  xml = feed(3, 2, 0);
  await Promise.all([poll(), poll()]);
  xml = feed(2, 3).replaceAll("post-", "slug-alterado-");
  await poll();
  assert.equal(sent.length, 2 * webhooks.length);
  for (const target of urls) {
    assert.deepEqual(sent.filter(d => d.target === target).map(d => d.message), [2, 3].map(id => ({
      content: "https://revista.example/post-" + id + "?extra=1", allowed_mentions: { parse: [] },
    })));
  }
});

test("usa o segundo feed e mantém a fila somente no canal limitado", async t => {
  const requests = [];
  const poll = await simulate(t, async request => {
    if (request.url.startsWith("https://medium.com/feed/")) return new Response("erro", { status: 503 });
    if (request.method === "GET") return new Response(feed(3, 2).replace("medium.com/blog", "medium.com/@autor"));
    requests.push(request.url);
    return request.url === urls[0] ? Response.json({ retry_after: 120 }, { status: 429 }) : Response.json({ id: "123" });
  }, { profile: "autor" });
  await poll();
  await poll();
  assert.deepEqual(urls.map(url => requests.filter(r => r === url).length), [1, 2, 2]);
});

for (const count of [1, maxChannels]) {
  test("distribui cada artigo para " + count + " destino(s)", async t => {
    const requests = [];
    const poll = await simulate(t, async request => {
      if (request.method === "GET") return new Response(feed(2, 0));
      requests.push(request.url);
      return Response.json({ id: "123" });
    }, { targets: mockTargets(count) });
    await poll();
    await poll();
    assert.equal(requests.length, count);
    assert.equal(new Set(requests).size, count);
  });
}

test("reiniciar preserva a fila e a data original de ativação", async t => {
  const directory = mkdtempSync(join(tmpdir(), "news-test-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const sent = [];
  await t.test("um canal falha", async step => {
    const poll = await simulate(step, async request => {
      if (request.method === "GET") return new Response(feed(2));
      if (request.url === urls[0]) return new Response(null, { status: 503 });
      sent.push(request.url);
      return Response.json({ id: "123" });
    }, { directory, time: since + 120_000 });
    await poll();
    assert.equal(sent.length, 2);
  });
  await t.test("retoma a entrega mesmo depois de o artigo sair do feed", async step => {
    let xml = feed(0);
    const poll = await simulate(step, async request => {
      if (request.method === "GET") return new Response(xml);
      sent.push(request.url);
      return Response.json({ id: "456" });
    }, { directory, time: since + 300_000, activated: since + 250_000, targets: webhooks.toReversed() });
    await poll();
    assert.deepEqual(sent.toSorted(), urls.toSorted());
    xml = feed(3, 2);
    await poll();
    assert.deepEqual(sent.toSorted(), [...urls, ...urls].sort());
  });
});

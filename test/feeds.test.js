import assert from "node:assert/strict";
import test from "node:test";
import { FeedSource } from "../src/feed.js";

const site = "https://jornal.example/noticias/rss";
const source = new FeedSource(site);
const date = "2026-12-01T12:00:00Z";
const rss = entries => '<rss xmlns:dc="http://purl.org/dc/elements/1.1/"><channel>' + entries + "</channel></rss>";

test("RSS genérico usa GUID ou URL, aceita dc:date, preserva a consulta e pula itens inválidos", () => {
  const xml = rss(`
    <item><guid>42</guid><link>https://outro.example/n?source=editoria&amp;id=2</link>
      <title><![CDATA[Novidade & tecnologia]]></title><dc:date>2026-12-02T10:00:00Z</dc:date></item>
    <item><guid>42</guid><link>https://outro.example/repetida</link><pubDate>${date}</pubDate></item>
    <item><link>/a</link><pubDate>${date}</pubDate><image><link>https://foto.example/</link></image></item>
    <item><link>javascript:alert(1)</link><pubDate>${date}</pubDate></item>
    <item><link>https://user:pwd@jornal.example/</link><pubDate>${date}</pubDate></item>
    <item><link>https://jornal.example/sem-data</link></item>
    <item><guid isPermaLink="false">https://id.example/</guid><pubDate>${date}</pubDate></item>`);
  const posts = source.parse(xml);
  assert.deepEqual(posts.map(post => post.id), ["https://jornal.example/a", "42"]);
  assert.equal(posts[0].published, Date.parse(date));
  assert.equal(posts[1].url, "https://outro.example/n?source=editoria&id=2");
  assert.equal(posts[1].title, "Novidade & tecnologia");
  const permalink = rss(`<item><guid>https://jornal.example/b</guid><pubDate>${date}</pubDate></item>`);
  assert.equal(source.parse(permalink)[0].url, "https://jornal.example/b");
});

test("Atom escolhe o link HTML, usa published antes de updated e aceita namespace com prefixo", () => {
  const xml = `<a:feed xmlns:a="http://www.w3.org/2005/Atom">
    <a:entry>
      <a:id>urn:noticia:1</a:id><a:title>Ciência &amp; saúde</a:title>
      <a:link rel="self" href="https://jornal.example/entrada.xml"/>
      <a:link rel="alternate" type="text/html" href="/noticia"/>
      <a:link rel="enclosure" href="/audio"/>
      <a:published>${date}</a:published><a:updated>2026-12-03T00:00:00Z</a:updated>
      <a:content><a:link href="/ignorar"/></a:content>
    </a:entry>
    <a:entry xml:base="/coluna/"><a:link href="outra"/><a:updated>2026-12-02T00:00:00Z</a:updated></a:entry>
  </a:feed>`;
  const posts = source.parse(xml);
  assert.equal(posts.length, 2);
  assert.deepEqual(posts[0], {
    id: "urn:noticia:1", url: "https://jornal.example/noticia", published: Date.parse(date), title: "Ciência & saúde",
  });
  assert.equal(posts[1].id, "https://jornal.example/coluna/outra");
});

test("recusa HTML, DOCTYPE, feed sem artigos válidos e XML incompleto", () => {
  for (const xml of ["<html/>", "<!DOCTYPE rss>" + rss(""), rss(""), rss("<item/>"), "<feed>"]) {
    assert.throws(() => source.parse(xml));
  }
});

test("a consulta resolve links relativos após redirecionar e bloqueia redirecionamento para HTTP", async t => {
  const stub = t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(init.redirect, "manual");
    if (url === site) return Response.redirect("https://novo.example/rss");
    return new Response(rss(`<item><link>/artigo</link><pubDate>${date}</pubDate></item>`));
  });
  assert.equal((await source.getPosts())[0].url, "https://novo.example/artigo");
  stub.mock.mockImplementation(() => Response.redirect("http://novo.example/"));
  await assert.rejects(source.getPosts(), /HTTPS/);
  assert.equal(stub.mock.callCount(), 3);
});

test("uma falha de leitura omite parâmetros privados e o conteúdo do XML", async t => {
  const privateFeed = new FeedSource(site + "?token=privado");
  const stub = t.mock.method(globalThis, "fetch", () => { throw new Error("privado"); });
  await assert.rejects(privateFeed.getPosts(), error => !error.message.includes("privado"));
  stub.mock.mockImplementation(() => new Response("<rss><privado>"));
  await assert.rejects(privateFeed.getPosts(), error => !error.message.includes("privado"));
  stub.mock.mockImplementation(() => new Response("x".repeat(4 * 1024 * 1024 + 1)));
  await assert.rejects(privateFeed.getPosts(), /4 MiB/);
});

import assert from "node:assert/strict";
import test from "node:test";
import { maxSources, sourcesFor } from "../src/sources.js";

test("a configuração preserva as fontes ao serializar o segredo do Worker", () => {
  const sources = sourcesFor([
    { tipo: "medium" },
    { tipo: "medium", perfil: "@Autor" },
    { tipo: "feed", url: "https://jornal.example/rss" },
    { tipo: "site", url: "linkedin.com/news/story" },
  ]);
  assert.deepEqual(sourcesFor(JSON.parse(JSON.stringify(sources))), sources);
});

test("a lista recusa tipos desconhecidos, erros de digitação e quantidades inválidas", () => {
  for (const specs of [
    null, [], [null], [{ tipo: "html" }], [{ tipo: "medium", perfi: "erro" }],
    Array.from({ length: maxSources + 1 }, (_, i) => ({ tipo: "feed", url: "https://jornal.example/" + i })),
  ]) {
    assert.throws(() => sourcesFor(specs));
  }
});

test("a busca por site usa o RSS do Google Notícias para uma seção pública do LinkedIn", async t => {
  const [linkedin] = sourcesFor([{ tipo: "site", url: "https://linkedin.com/news/story/" }]);
  assert.deepEqual(linkedin.toJSON(), { tipo: "site", url: "linkedin.com/news/story" });
  const link = "https://news.google.com/rss/articles/exemplo";
  const stub = t.mock.method(globalThis, "fetch", async url => {
    const search = new URL(url);
    assert.equal(search.origin + search.pathname, "https://news.google.com/rss/search");
    assert.equal(search.searchParams.get("q"), "site:linkedin.com/news/story");
    assert.equal(search.searchParams.get("hl"), "pt-BR");
    return new Response(`<rss><channel><item>
      <link>${link}</link><pubDate>2026-12-01T12:00:00Z</pubDate>
    </item></channel></rss>`);
  });
  assert.equal((await linkedin.getPosts())[0].url, link);
  assert.equal(stub.mock.callCount(), 1);
  for (const url of ["", "interno", "jornal.example?q=outra", "https://user:senha@jornal.example"]) {
    assert.throws(() => sourcesFor([{ tipo: "site", url }]), /Fonte 1 inválida/);
  }
});

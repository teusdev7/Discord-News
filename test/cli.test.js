import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { options } from "../scripts/opcoes.js";
import { FeedSource } from "../src/feed.js";
import { sourceFor } from "../src/medium.js";

const site = "https://jornal.example/noticias/rss";
const source = new FeedSource(site);

test("a lista explícita substitui o arquivo local, inclusive quando só há sites externos", t => {
  const dir = mkdtempSync(join(tmpdir(), "news-config-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const path = join(dir, "fontes.local.json");
  assert.deepEqual(options([], path).sources, [sourceFor()]);
  assert.throws(() => options(["--perfil"], path));
  writeFileSync(path, JSON.stringify({ fontes: [{ tipo: "feed", url: site }] }));
  assert.deepEqual(options([], path).sources, [source]);
  assert.deepEqual(options(["--perfil", "@Autor", "--feed", site, "--medium"], path).sources,
    [sourceFor(), sourceFor("autor"), source]);
  writeFileSync(path, "{");
  assert.throws(() => options([], path), /fontes.local.json/);
  assert.deepEqual(options(["--feed", site, "--feed", site + "2"], path).sources, [source, new FeedSource(site + "2")]);
});

test("os argumentos aceitam o exemplo completo e recusam endereços repetidos", () => {
  const { sources, checkOnly } = options(["--verificar"], "fontes.exemplo.json");
  assert.equal(checkOnly, true);
  assert.equal(sources.length, 5);
  assert.equal(sources[0].key, sourceFor().key);
  assert.equal(sources[3].label, "rss.nytimes.com");
  assert.deepEqual(options(["--site", "linkedin.com/news/story"]).sources, [sources[4]]);
  assert.throws(() => options(["--site", "jornal.example", "--site", "https://jornal.example/"]), /repetido/);
  assert.throws(() => options(["--feed", site, "--feed", site + "#ancora"]), /repetido/);
  assert.throws(() => options(["--perfil", "autor", "--perfil", "@AUTOR"]), /repetido/);
  assert.throws(() => options(["--perfil", "autor", "--feed", "https://autor.medium.com/feed"]), /repetido/);
  for (const url of ["", "noticias", "http://jornal.example", "https://user:senha@jornal.example",
    "https://localhost/rss", "https://127.0.0.1/rss", "file:///tmp/rss"]) {
    assert.throws(() => options(["--feed", url]), /Fonte 1 inválida/);
  }
});

import { FeedParser } from "./feed-parser.js";

const maxFeedBytes = 4 * 1024 * 1024;
const accept = "application/rss+xml, application/atom+xml, application/xml, text/xml";

class FeedError extends Error {}

export function articleUrl(value, base) {
  if (!value || /\s/.test(value) || !URL.canParse(value, base)) return;
  const url = new URL(value, base);
  if (url.protocol !== "https:" || url.username || url.password || url.href.length > 2000) return;
  return url;
}

export function feedUrl(value, base) {
  if (typeof value !== "string" || !value.trim() || !URL.canParse(value, base)) {
    throw new FeedError("Informe o endereço HTTPS do feed RSS ou Atom.");
  }
  const url = new URL(value, base);
  const host = url.hostname.replace(/\.$/, "");
  if (url.protocol !== "https:" || url.username || url.password || !host.includes(".") ||
      /^\d+\.\d+\.\d+\.\d+$/.test(host) || /\.(localhost|local)$/.test(host)) {
    throw new FeedError("Use um feed HTTPS em domínio público, sem usuário ou senha.");
  }
  url.hash = "";
  return url;
}

async function readXml(response) {
  if (!response.body) throw new FeedError("resposta vazia");
  const decoder = new TextDecoder();
  let size = 0;
  let xml = "";
  for await (const chunk of response.body) {
    size += chunk.byteLength;
    if (size > maxFeedBytes) throw new FeedError("feed maior que 4 MiB");
    xml += decoder.decode(chunk, { stream: true });
  }
  return xml + decoder.decode();
}

async function download(feed) {
  const signal = AbortSignal.timeout(12_000);
  let url = feed;
  for (let redirects = 0; redirects <= 3; redirects++) {
    const response = await fetch(url, { headers: { Accept: accept }, cache: "no-store", redirect: "manual", signal });
    if (response.ok) return { xml: await readXml(response), url };
    await response.body?.cancel();
    const location = response.headers.get("Location");
    if (![301, 302, 303, 307, 308].includes(response.status) || !location) {
      throw new FeedError("HTTP " + response.status);
    }
    url = feedUrl(location, url).href;
  }
  throw new FeedError("redirecionamentos em excesso");
}

export class FeedSource {
  constructor(value) {
    const url = feedUrl(value);
    this.key = "feed/" + url.href;
    this.label = url.hostname;
    this.feeds = [url.href];
  }

  toJSON() {
    return { tipo: "feed", url: this.feeds[0] };
  }

  acceptsOrigin() {
    // Um agregador pode reunir artigos de vários domínios.
    return true;
  }

  article(entry) {
    if (!entry.link && !entry.permalink) return;
    const url = entry.link ? articleUrl(entry.link, entry.base) : articleUrl(entry.guid);
    if (!url) return;
    const published = Date.parse(entry.pubDate || entry.published || entry.date || entry.updated);
    if (!Number.isFinite(published)) return;

    const id = entry.guid || entry.id || url.href;
    return { id, url: url.href, published, title: entry.title };
  }

  parse(xml, base = this.feeds[0]) {
    const { origin, entries } = FeedParser.parse(xml, base);
    if (!this.acceptsOrigin(origin)) throw new FeedError("RSS de outra origem");
    const posts = new Map();
    for (const entry of entries) {
      const post = this.article(entry);
      if (!post || posts.has(post.id)) continue;
      posts.set(post.id, post);
    }
    if (!posts.size) throw new FeedError("nenhum artigo com data e link HTTPS válidos");
    return [...posts.values()].sort((a, b) => a.published - b.published);
  }

  async getPosts() {
    const failures = [];
    for (const feed of this.feeds) {
      try {
        const { xml, url } = await download(feed);
        return this.parse(xml, url);
      } catch (error) {
        // O cliente HTTP e o parser podem incluir URLs ou conteúdo privado no erro.
        failures.push(error instanceof FeedError ? error.message : "erro de conexão ou XML inválido");
      }
    }
    throw new Error("Falha ao ler " + this.label + " (" + failures.join(", ") + ").");
  }
}

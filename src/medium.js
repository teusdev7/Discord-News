import { SaxesParser } from "saxes";

export function sourceFor(profile) {
  if (profile === undefined) {
    return {
      key: "blog",
      label: "The Medium Blog",
      feeds: ["https://medium.com/feed/blog"],
      origins: ["https://medium.com/blog"],
    };
  }
  if (typeof profile !== "string" || !/^@?[a-z0-9][a-z0-9_.-]{0,63}$/i.test(profile)) {
    throw new Error("Use apenas o nome do perfil do Medium, com ou sem @.");
  }
  const name = profile.replace(/^@/, "").toLowerCase();
  const feeds = ["https://medium.com/feed/@" + name];
  const origins = ["https://medium.com/@" + name];
  if (/^[a-z0-9-]+$/.test(name)) {
    const subdomain = "https://" + name + ".medium.com";
    feeds.push(subdomain + "/feed");
    origins.push(subdomain);
  }
  return { key: "profile/" + name, label: "@" + name, feeds, origins };
}

function article({ guid, link, pubDate, title }) {
  const id = guid?.match(/^https:\/\/medium\.com\/p\/([a-f0-9]+)$/i)?.[1];
  const published = Date.parse(pubDate);
  if (!id || !Number.isFinite(published)) throw new Error("Artigo sem ID ou data válida.");

  // O Medium também publica em domínios de outras publicações.
  // O GUID continua sendo um link do Medium, mesmo se o endereço mudar.
  let url = guid;
  if (URL.canParse(link)) {
    const address = new URL(link);
    address.searchParams.delete("source");
    address.hash = "";
    if (address.protocol === "https:" && !address.username && !address.password &&
        address.pathname.endsWith(id) && address.href.length <= 2000) {
      url = address.href;
    }
  }
  return { id, url, published, title };
}

export function parseFeed(xml, source = sourceFor()) {
  const parser = new SaxesParser();
  const path = [];
  const posts = new Map();
  let profile = "";
  let item;
  let field;
  parser.on("doctype", () => { throw new Error("RSS com DOCTYPE inesperado."); });
  parser.on("opentag", ({ name }) => {
    path.push(name);
    if (path[0] !== "rss" || path[1] !== "channel") return;
    if (path.length === 3 && name === "item") item = {};
    if (path.length === 4 && item && ["guid", "link", "pubDate", "title"].includes(name)) {
      field = name;
      item[field] = "";
    }
  });
  function read(value) {
    if (field) item[field] += value;
    if (path.length === 3 && path[2] === "link") profile += value;
  }
  parser.on("text", read);
  parser.on("cdata", read);
  parser.on("closetag", () => {
    if (path.length === 4 && field) {
      item[field] = item[field].trim();
      field = undefined;
    }
    if (path.length === 3 && item) {
      const post = article(item);
      posts.set(post.id, post);
      item = undefined;
    }
    path.pop();
  });
  parser.write(xml).close();
  if (!URL.canParse(profile.trim())) throw new Error("RSS sem origem.");
  const address = new URL(profile.trim());
  const origin = (address.origin + address.pathname.replace(/\/$/, "")).toLowerCase();
  if (!source.origins.includes(origin) || !posts.size) {
    throw new Error("RSS vazio ou de outra fonte.");
  }
  return [...posts.values()].sort((a, b) => a.published - b.published);
}

export async function getPosts(source = sourceFor()) {
  const failures = [];
  for (const feed of source.feeds) {
    try {
      const response = await fetch(feed, {
        headers: { Accept: "application/rss+xml, application/xml, text/xml" },
        cache: "no-store",
        signal: AbortSignal.timeout(12_000),
      });
      if (response.ok) return parseFeed(await response.text(), source);
      failures.push("HTTP " + response.status);
      await response.body?.cancel();
    } catch (error) {
      failures.push(error.name);
    }
  }
  throw new Error("Falha ao ler o RSS do Medium (" + failures.join(", ") + ").");
}

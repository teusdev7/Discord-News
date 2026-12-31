import { FeedSource, articleUrl } from "./feed.js";

export class MediumSource extends FeedSource {
  constructor(profile) {
    if (profile !== undefined && (typeof profile !== "string" || !/^@?[a-z0-9][a-z0-9_.-]{0,63}$/i.test(profile))) {
      throw new Error("Use apenas o nome do perfil do Medium, com ou sem @.");
    }

    const name = profile?.replace(/^@/, "").toLowerCase();
    const path = name ? "@" + name : "blog";
    super("https://medium.com/feed/" + path);
    this.profile = name;
    this.key = name ? "profile/" + name : "blog";
    this.label = name ? path : "The Medium Blog";
    this.origins = ["https://medium.com/" + path];
    if (!name || !/^[a-z0-9-]+$/.test(name)) return;

    const subdomain = "https://" + name + ".medium.com";
    this.feeds.push(subdomain + "/feed");
    this.origins.push(subdomain);
  }

  toJSON() {
    return { tipo: "medium", perfil: this.profile };
  }

  acceptsOrigin(origin) {
    if (!URL.canParse(origin)) return false;
    const url = new URL(origin);
    const address = url.origin + url.pathname.replace(/\/$/, "").toLowerCase();
    return this.origins.includes(address);
  }

  article({ guid, link, pubDate, title }) {
    const id = guid?.match(/^https:\/\/medium\.com\/p\/([a-f0-9]+)$/i)?.[1];
    const published = Date.parse(pubDate);
    if (!id || !Number.isFinite(published)) return;

    // O artigo pode estar em outro domínio. O GUID continua sendo do Medium.
    const address = articleUrl(link);
    if (!address?.pathname.endsWith(id)) return { id, url: guid, published, title };
    address.searchParams.delete("source");
    address.hash = "";
    return { id, url: address.href, published, title };
  }
}

export function sourceFor(profile) {
  return new MediumSource(profile);
}

export function parseFeed(xml, source = sourceFor()) {
  return source.parse(xml);
}

export function getPosts(source = sourceFor()) {
  return source.getPosts();
}

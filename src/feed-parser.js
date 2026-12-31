import { SaxesParser } from "saxes";

const rss = { depth: 3, item: "item", fields: new Set(["title", "guid", "link", "pubDate"]) };
const atom = { depth: 2, item: "entry", fields: new Set(["title", "id", "published", "updated"]) };

function baseUrl(attributes, parent) {
  const base = attributes["xml:base"]?.value;
  if (!base || !URL.canParse(base, parent)) return parent;
  return new URL(base, parent).href;
}

// Só captura campos diretamente dentro de item/entry. Imagens e conteúdo
// HTML podem conter tags com os mesmos nomes dos campos do artigo.
export class FeedParser {
  #feed = { origin: "", entries: [] };
  #path = [];
  #format;
  #namespace;
  #entry;
  #field;

  static parse(xml, url) {
    const reader = new FeedParser();
    const parser = new SaxesParser({ xmlns: true });
    parser.on("doctype", () => { throw new Error("DOCTYPE inesperado."); });
    parser.on("opentag", tag => reader.#open(tag, url));
    parser.on("text", text => reader.#read(text));
    parser.on("cdata", text => reader.#read(text));
    parser.on("closetag", () => reader.#close());
    parser.write(xml).close();
    return reader.#feed;
  }

  #open({ local, uri, attributes }, url) {
    const base = baseUrl(attributes, this.#path.at(-1)?.base ?? url);
    this.#path.push({ local, base });
    const depth = this.#path.length;
    if (depth === 1) {
      if (local !== "rss" && local !== "feed") throw new Error("Esperado um feed RSS ou Atom.");
      this.#format = local === "feed" ? atom : rss;
      this.#namespace = uri;
      return;
    }

    if (this.#format === rss && this.#path[1].local !== "channel") return;
    if (depth === this.#format.depth && uri === this.#namespace) {
      if (local === this.#format.item) this.#entry = {};
      if (this.#format === rss && local === "link") this.#capture(this.#feed, "origin");
      return;
    }
    if (!this.#entry || depth !== this.#format.depth + 1) return;
    if (local === "date" && uri === "http://purl.org/dc/elements/1.1/") {
      this.#capture(this.#entry, "date");
      return;
    }
    if (uri !== this.#namespace) return;
    if (this.#format === atom && local === "link") {
      this.#atomLink(attributes, base);
      return;
    }
    if (!this.#format.fields.has(local)) return;
    if (local === "guid") this.#entry.permalink = attributes.isPermaLink?.value !== "false";
    if (local === "link") this.#entry.base = base;
    this.#capture(this.#entry, local);
  }

  #atomLink(attributes, base) {
    const rel = attributes.rel?.value ?? "alternate";
    if (rel !== "alternate" || !attributes.href?.value) return;
    if (this.#entry.link && attributes.type?.value !== "text/html") return;
    this.#entry.link = attributes.href.value.trim();
    this.#entry.base = base;
  }

  #capture(target, key) {
    this.#field = { target, key, depth: this.#path.length, text: "" };
  }

  #read(text) {
    if (this.#field) this.#field.text += text;
  }

  #close() {
    const depth = this.#path.length;
    this.#path.pop();
    if (depth === this.#field?.depth) {
      const { target, key, text } = this.#field;
      target[key] = text.trim();
      this.#field = undefined;
    }
    if (!this.#entry || depth !== this.#format.depth) return;
    this.#feed.entries.push(this.#entry);
    this.#entry = undefined;
  }
}

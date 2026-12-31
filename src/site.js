import { FeedSource, feedUrl } from "./feed.js";

// Alternativa para sites sem RSS próprio. Só encontra o que foi indexado
// pelo Google Notícias e mantém o link de redirecionamento do resultado.
export class SiteSource extends FeedSource {
  constructor(value) {
    if (typeof value !== "string" || !value.trim()) throw new Error("Informe o domínio do site.");
    const input = value.trim();
    const url = feedUrl(input.includes("://") ? input : "https://" + input);
    if (url.port || url.search || input.includes("#") || /\s/.test(input)) {
      throw new Error("Informe somente o domínio e, se desejar, o caminho de uma seção.");
    }

    const site = url.hostname + url.pathname.replace(/\/$/, "");
    const params = new URLSearchParams({ q: "site:" + site, hl: "pt-BR", gl: "BR", ceid: "BR:pt-419" });
    super("https://news.google.com/rss/search?" + params);
    this.site = site;
    this.label = url.hostname + " via Google Notícias";
  }

  toJSON() {
    return { tipo: "site", url: this.site };
  }
}

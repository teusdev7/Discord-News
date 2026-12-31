import { FeedSource } from "./feed.js";
import { sourceFor } from "./medium.js";
import { SiteSource } from "./site.js";

export const maxSources = 10;

function createSource(spec) {
  if (!spec || typeof spec !== "object") throw new Error("Informe um objeto com o tipo da fonte.");
  const { tipo, perfil, url, ...extra } = spec;
  if (Object.keys(extra).length) throw new Error("Campo desconhecido na configuração da fonte.");
  if (tipo === "medium" && url === undefined) return sourceFor(perfil);
  if (tipo === "feed" && perfil === undefined) return new FeedSource(url);
  if (tipo === "site" && perfil === undefined) return new SiteSource(url);
  throw new Error('Use "medium" com perfil opcional, "feed" ou "site" com url.');
}

export function sourcesFor(specs) {
  if (!Array.isArray(specs) || !specs.length || specs.length > maxSources) {
    throw new Error("Informe de 1 a " + maxSources + " fontes.");
  }

  const urls = new Set();
  return specs.map((spec, index) => {
    try {
      const source = createSource(spec);
      for (const feed of source.feeds) {
        if (urls.has(feed)) throw new Error("Endereço de feed repetido.");
        urls.add(feed);
      }
      return source;
    } catch (error) {
      throw new Error("Fonte " + (index + 1) + " inválida. " + error.message);
    }
  });
}

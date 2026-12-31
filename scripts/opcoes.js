import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { sourcesFor } from "../src/sources.js";

function localSources(path) {
  try {
    return JSON.parse(readFileSync(path, "utf8"))?.fontes;
  } catch (error) {
    if (error.code === "ENOENT") return [{ tipo: "medium" }];
    throw new Error("Confira as permissões e o JSON de fontes.local.json.");
  }
}

export function options(args = process.argv.slice(2), path = "fontes.local.json") {
  let values;
  try {
    ({ values } = parseArgs({
      args,
      options: {
        medium: { type: "boolean" },
        perfil: { type: "string", multiple: true, default: [] },
        feed: { type: "string", multiple: true, default: [] },
        site: { type: "string", multiple: true, default: [] },
        verificar: { type: "boolean" },
      },
    }));
  } catch {
    throw new Error("Opção inválida. Use --medium, --perfil autor, --feed URL ou --site domínio.");
  }

  const specs = [
    ...(values.medium ? [{ tipo: "medium" }] : []),
    ...values.perfil.map(perfil => ({ tipo: "medium", perfil })),
    ...values.feed.map(url => ({ tipo: "feed", url })),
    ...values.site.map(url => ({ tipo: "site", url })),
  ];
  const sources = sourcesFor(specs.length ? specs : localSources(path));
  return { sources, checkOnly: values.verificar };
}

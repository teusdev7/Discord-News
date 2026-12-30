import { parseArgs } from "node:util";
import { sourceFor } from "../src/medium.js";

export function options(args = process.argv.slice(2)) {
  let values;
  try {
    ({ values } = parseArgs({
      args,
      options: { perfil: { type: "string" }, verificar: { type: "boolean" } },
    }));
  } catch {
    throw new Error("Opção inválida. Para escolher um autor, acrescente --perfil nome-do-autor.");
  }
  return { profile: values.perfil, source: sourceFor(values.perfil), checkOnly: values.verificar };
}

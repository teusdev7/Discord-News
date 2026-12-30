import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import password from "@inquirer/password";
import { maxChannels, validateWebhooks, webhookUrl } from "../src/discord.js";
import { getPosts } from "../src/medium.js";
import { options } from "./opcoes.js";

const cli = fileURLToPath(new URL("../node_modules/wrangler/bin/wrangler.js", import.meta.url));

function wrangler(...args) {
  const result = spawnSync(process.execPath, [cli, ...args], {
    env: { ...process.env, WRANGLER_HIDE_BANNER: "true" },
    stdio: args[0] === "whoami" ? "ignore" : "inherit",
  });
  return result.status === 0;
}

async function readWebhooks() {
  try {
    return JSON.parse(readFileSync("webhooks.local.json", "utf8"))?.webhooks;
  } catch (error) {
    if (error.code !== "ENOENT") throw new Error("Confira o arquivo webhooks.local.json.");
  }
  if (!process.stdin.isTTY) throw new Error("Use um terminal interativo ou crie webhooks.local.json.");
  const urls = [];
  console.log("Cole um webhook por vez. Pressione Enter em branco para terminar.");
  while (urls.length < maxChannels) {
    const input = await password({ message: "Webhook " + (urls.length + 1) + " (oculto)" });
    if (!input.trim() && urls.length) break;
    try {
      urls.push(webhookUrl(input, urls.length + 1));
    } catch (error) {
      console.error(error.message);
    }
  }
  return urls;
}

async function main() {
  const { profile, source, checkOnly } = options();
  console.log("Acompanhando " + source.label + ".");
  const posts = await getPosts(source);
  console.log("O RSS contém " + posts.length + " artigos.");
  const webhooks = await validateWebhooks(await readWebhooks());
  console.log("O Discord confirmou " + webhooks.length + " destino(s). Nenhuma mensagem de teste enviada.");
  if (checkOnly) return;

  if (!wrangler("whoami", "--json") &&
      !wrangler("login", "--scopes", "account:read", "user:read", "workers_scripts:write", "workers_tail:read")) {
    throw new Error("Não foi possível entrar na Cloudflare.");
  }
  // Somente o caminho temporário é passado ao Wrangler.
  const dir = mkdtempSync(join(tmpdir(), "medium-to-discord-"));
  try {
    const path = join(dir, "secrets.json");
    writeFileSync(path, JSON.stringify({
      DISCORD_CONFIG: JSON.stringify({ profile, since: Date.now(), webhooks }),
    }), { mode: 0o600 });
    if (!wrangler("deploy", "--secrets-file", path)) throw new Error("A publicação não foi concluída.");
    console.log("Bot publicado. Acompanhe as próximas consultas com npm run logs.");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

main().catch(error => {
  console.error(error.name === "ExitPromptError" ? "Ativação cancelada." : error.message);
  process.exitCode = 1;
});

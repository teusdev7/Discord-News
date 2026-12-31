import { DurableObject } from "cloudflare:workers";
import { destinations, send } from "./discord.js";
import { sourcesFor } from "./sources.js";

function settings(env) {
  try {
    const { profile, sources, since, webhooks } = JSON.parse(env.DISCORD_CONFIG);
    if (!Number.isSafeInteger(since) || since <= 0) throw new Error();
    // Instalações anteriores usavam somente o campo profile.
    const specs = sources === undefined ? [{ tipo: "medium", perfil: profile }] : sources;
    return { sources: sourcesFor(specs), since, targets: destinations(webhooks) };
  } catch {
    // Não inclua trechos do segredo nos logs se o JSON estiver incompleto.
    throw new Error("Configuração inválida. Execute npm run ativar.");
  }
}

export class News extends DurableObject {
  #busy = false;

  async poll(index = 0) {
    if (this.#busy) return;
    this.#busy = true;
    try {
      const { sources, since, targets } = settings(this.env);
      const source = sources[index];
      const kv = this.ctx.storage.kv;
      // A fila acompanha o canal mesmo se a ordem dos webhooks mudar.
      if (kv.get("version") !== since) {
        const previous = kv.get("starts") ?? {};
        kv.put("starts", Object.fromEntries(targets.map(({ channel }) => [channel, previous[channel] ?? since])));
        kv.put("version", since);
        console.log("Destinos configurados", { canais: targets.length });
      }

      const posts = await source.getPosts().catch(error => {
        console.error(error.message);
        return null;
      });
      const starts = kv.get("starts");
      if (posts) this.#enqueue(posts, starts);

      // As entregas pendentes continuam mesmo se a fonte estiver fora do ar.
      const counts = await Promise.all(targets.map((target, index) =>
        this.#deliver(target, index + 1, starts[target.channel])));
      console.log("Consulta concluída", {
        fonte: source.label,
        artigos: posts?.length ?? 0,
        envios: counts.reduce((sum, n) => sum + n, 0),
      });
      return posts !== null;
    } finally {
      this.#busy = false;
    }
  }

  #enqueue(posts, starts) {
    const { storage } = this.ctx;
    const kv = storage.kv;
    storage.transactionSync(() => {
      for (const post of posts) {
        if (kv.get("seen/" + post.id)) continue;
        for (const [channel, start] of Object.entries(starts)) {
          if (post.published < start) continue;
          const key = ["queue", channel, post.published, post.id].join("/");
          kv.put(key, { url: post.url, published: post.published, attempts: 0, next: 0 });
        }
        kv.put("seen/" + post.id, true);
      }
    });
  }

  async #deliver({ channel, url }, position, start) {
    const kv = this.ctx.storage.kv;
    const queue = [...kv.list({ prefix: "queue/" + channel + "/", limit: 3 })];
    let delivered = 0;
    for (const [key, job] of queue) {
      if (job.published < start) {
        kv.delete(key);
        continue;
      }
      if (job.next > Date.now()) break;
      const { status, retryMs } = await send(url, job.url);
      if (status === 200) {
        kv.delete(key);
        delivered++;
        continue;
      }
      const delay = Math.max(retryMs || 0, Math.min(60_000 * 2 ** job.attempts, 3_600_000));
      kv.put(key, { ...job, attempts: job.attempts + 1, next: Date.now() + delay });
      console.error("Entrega pendente", { destino: position, status, proximaTentativaMs: delay });
      break;
    }
    return delivered;
  }
}

export default {
  async scheduled(_event, env) {
    const { sources } = settings(env);
    // A identidade da fonte independe da posição na lista. Cada fila
    // continua disponível ao reordenar as fontes ou atualizar os destinos.
    const results = await Promise.all(sources.map(async (source, index) => {
      try {
        return await env.NEWS.getByName(source.key).poll(index);
      } catch {
        console.error("Falha no processamento da fonte", index + 1, source.label);
        return false;
      }
    }));
    if (results.every(result => result === false)) throw new Error("Nenhuma fonte pôde ser consultada.");
  },
};

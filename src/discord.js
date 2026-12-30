// Dez destinos com até três entregas por destino
// deixam margem para consultar o RSS na mesma execução do Worker.
export const maxChannels = 10;

export function webhookUrl(value, position = 1) {
  const match = typeof value === "string" && value.trim().match(
    /^https:\/\/(?:(?:canary|ptb)\.)?discord(?:app)?\.com\/api\/(?:v\d+\/)?webhooks\/(\d{17,20})\/([\w.-]{30,})\/?$/,
  );
  if (!match) throw new Error("URL de webhook inválida na posição " + position + ".");
  return "https://discord.com/api/v10/webhooks/" + match[1] + "/" + match[2];
}

function checkCount(input) {
  if (!Array.isArray(input) || !input.length || input.length > maxChannels) {
    throw new Error("Informe de 1 a " + maxChannels + " webhooks.");
  }
}

export function destinations(input) {
  checkCount(input);
  const channels = new Set();
  return input.map((entry, index) => {
    const channel = entry?.channel;
    if (typeof channel !== "string" || !/^\d{17,20}$/.test(channel)) {
      throw new Error("Destino inválido na posição " + (index + 1) + ".");
    }
    if (channels.has(channel)) throw new Error("Canal repetido na posição " + (index + 1) + ".");
    channels.add(channel);
    return { channel, url: webhookUrl(entry.url, index + 1) };
  });
}

// GET confirma o canal de destino sem publicar nenhuma mensagem.
export async function validateWebhooks(input) {
  checkCount(input);
  const targets = [];
  for (const [index, value] of input.entries()) {
    const position = index + 1;
    const url = webhookUrl(value, position);
    let webhook;
    try {
      const response = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(10_000) });
      if (!response.ok) throw new Error("HTTP " + response.status);
      webhook = await response.json();
    } catch (error) {
      const detail = /^HTTP \d+$/.test(error.message) ? error.message : "erro de conexão";
      throw new Error("Falha ao validar webhook " + position + " (" + detail + ").");
    }
    if (webhook?.type !== 1) throw new Error("Webhook incompatível na posição " + position + ".");
    targets.push({ channel: webhook.channel_id, url });
  }
  return destinations(targets);
}

export async function send(url, articleUrl) {
  try {
    const response = await fetch(url + "?wait=true", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: articleUrl, allowed_mentions: { parse: [] } }),
      redirect: "manual",
      signal: AbortSignal.timeout(10_000),
    });
    if (response.status === 429) {
      const info = await response.json().catch(() => ({}));
      const seconds = Number(response.headers.get("Retry-After") ?? info.retry_after);
      return { status: 429, retryMs: Number.isFinite(seconds) ? Math.ceil(seconds * 1000) : 0 };
    }
    await response.body?.cancel().catch(() => {});
    return { status: response.status };
  } catch {
    // Uma exceção do cliente HTTP pode conter a URL privada do webhook.
    return { status: 0 };
  }
}

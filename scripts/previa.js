import { options } from "./opcoes.js";

async function preview(source) {
  const posts = await source.getPosts();
  console.log(source.label + " · " + posts.length + (posts.length === 1 ? " artigo\n" : " artigos\n"));
  for (const post of posts.toReversed()) {
    const date = new Date(post.published).toLocaleString("pt-BR");
    console.log(date, post.title || "(sem título)", "\n" + post.url + "\n");
  }
}

function reportError(error) {
  console.error(error.message);
  process.exitCode = 1;
}

async function main() {
  const { sources } = options();
  for (const source of sources) await preview(source).catch(reportError);
}

main().catch(reportError);

import { getPosts } from "../src/medium.js";
import { options } from "./opcoes.js";

try {
  const { source } = options();
  const posts = await getPosts(source);
  console.log(source.label + " · " + posts.length + " artigos no RSS\n");
  for (const post of posts.reverse()) {
    const date = new Date(post.published).toLocaleString("pt-BR");
    console.log(date, post.title, "\n" + post.url + "\n");
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}

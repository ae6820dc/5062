import { statistics } from "./stats.js";
onmessage = async ({ data }) => {
  const [rows, inventory, dict] = await Promise.all(
    ["pairs.json", "inventory.json", "dictionary.js"].map(async (path) =>
      (await fetch(path)).arrayBuffer(),
    ),
  );
  const parse = (b) => JSON.parse(new TextDecoder().decode(b));
  postMessage({
    ...statistics(parse(rows), data),
    inventory: parse(inventory),
    size: rows.byteLength + inventory.byteLength + dict.byteLength,
  });
};

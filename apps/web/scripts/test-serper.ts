export {};

type SerperResponse = {
  images?: Array<{ imageUrl?: string; thumbnailUrl?: string; title?: string }>;
  message?: string;
};

async function main() {
  const apiKey = process.env.SERPER_API_KEY;
  if (!apiKey) {
    console.error("Serper test impossible : SERPER_API_KEY est absente de l'environnement serveur.");
    process.exitCode = 1;
    return;
  }

  const response = await fetch("https://google.serper.dev/images", {
    method: "POST",
    headers: { "X-API-KEY": apiKey, "Content-Type": "application/json" },
    body: JSON.stringify({ q: "tour eiffel", gl: "fr", hl: "fr", num: 1 }),
  });
  const payload = await response.json() as SerperResponse;

  console.log(`Serper test at ${new Date().toISOString()}`);
  console.log(`HTTP ${response.status}`);
  console.log(JSON.stringify(payload, null, 2));

  const image = payload.images?.[0];
  if (response.status !== 200 || !image?.imageUrl || !image.thumbnailUrl) {
    console.error(`Serper test FAILED (${response.status}) : images[0].imageUrl et thumbnailUrl sont requis.`);
    process.exitCode = 1;
    return;
  }

  console.log(`Serper test PASSED (200) : ${image.imageUrl}`);
}

void main().catch((error) => {
  console.error("Serper test FAILED :", error instanceof Error ? error.message : "erreur inconnue");
  process.exitCode = 1;
});

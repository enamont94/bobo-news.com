type CseItem = {
  link?: string;
  image?: { thumbnailLink?: string };
};

type CseResponse = {
  items?: CseItem[];
  error?: { code?: number; message?: string; errors?: Array<{ reason?: string }> };
};

async function main() {
  const testedAt = new Date().toISOString();
  const apiKey = process.env.GOOGLE_CSE_API_KEY;
  const cx = process.env.GOOGLE_CSE_CX;

  if (!apiKey || !cx) {
    console.error("Google CSE test impossible : GOOGLE_CSE_API_KEY et GOOGLE_CSE_CX doivent être définies côté serveur.");
    process.exitCode = 1;
    return;
  }

  const params = new URLSearchParams({
    key: apiKey,
    cx,
    searchType: "image",
    q: "tour Eiffel",
    num: "1",
    imgSize: "large",
    safe: "active",
    rights: "cc_publicdomain,cc_attribute,cc_sharealike",
  });

  try {
    const response = await fetch(`https://www.googleapis.com/customsearch/v1?${params}`, {
      headers: { "User-Agent": "BoboNews/1.0 (google-cse-check)" },
    });
    const payload = (await response.json()) as CseResponse;

    console.log(`Google CSE test at ${testedAt}`);
    console.log(`HTTP ${response.status}`);
    console.log(`Project configuration: key present=${Boolean(apiKey)}, cx present=${Boolean(cx)}`);
    // The payload is safe to print: the API key is never part of the JSON body.
    console.log(JSON.stringify(payload, null, 2));

    const item = payload.items?.[0];
    const imageUrl = item?.image?.thumbnailLink ?? item?.link;
    if (!response.ok || !imageUrl) {
      const reason = payload.error?.message ?? "la réponse ne contient aucune URL d’image";
      console.error(`Google CSE test FAILED (${response.status}) : ${reason}`);
      process.exitCode = 1;
    } else {
      console.log(`Google CSE test PASSED (200) : ${imageUrl}`);
    }
  } catch (error) {
    console.error("Google CSE test FAILED : erreur réseau", error instanceof Error ? error.message : "inconnue");
    process.exitCode = 1;
  }
}

void main();

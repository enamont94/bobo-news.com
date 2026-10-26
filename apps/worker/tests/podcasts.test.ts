import assert from "node:assert/strict";
import test from "node:test";
import { createPodcastUploadToken, parseEpisodeInput, podcastSlugify, resolvePodcastMedia, sniffMatches, verifyPodcastUploadToken } from "../src/podcasts";

const env = { DB: {} as D1Database, MEDIA_PUBLIC_URL: "https://worker.example/media" };

test("liens externes : lecteur intégré sûr", () => {
  assert.equal(resolvePodcastMedia("https://www.youtube.com/watch?v=nmUExTAZfqs")?.embedUrl, "https://www.youtube-nocookie.com/embed/nmUExTAZfqs?rel=0&modestbranding=1");
  assert.equal(resolvePodcastMedia("https://youtu.be/nmUExTAZfqs")?.kind, "youtube");
  assert.equal(resolvePodcastMedia("https://open.spotify.com/episode/4rOoJ6Egrf8K2IrywzwOMk?si=x")?.embedUrl, "https://open.spotify.com/embed/episode/4rOoJ6Egrf8K2IrywzwOMk");
  assert.equal(resolvePodcastMedia("https://www.deezer.com/fr/episode/123456")?.embedUrl, "https://widget.deezer.com/widget/auto/episode/123456");
  assert.equal(resolvePodcastMedia("https://cdn.example.com/ep1.mp3")?.kind, "audio");
  assert.equal(resolvePodcastMedia("https://example.com/page")?.kind, "link");
  assert.equal(resolvePodcastMedia("http://example.com/ep.mp3"), null);
  assert.equal(resolvePodcastMedia("javascript:alert(1)"), null);
});

test("saisie : titre obligatoire, URL https, statut et durée contrôlés", () => {
  assert.deepEqual(parseEpisodeInput({}, env, false).errors, ["Le titre est obligatoire."]);
  const { input, errors } = parseEpisodeInput({ title: "  Épisode 1 ", mediaUrl: "https://youtu.be/nmUExTAZfqs", status: "published", durationSeconds: 3600, coverUrl: "/media/podcasts/image-a.jpg" }, env, false);
  assert.deepEqual(errors, []);
  assert.equal(input.title, "Épisode 1");
  assert.equal(input.media_kind, "youtube");
  assert.equal(input.cover_url, "https://worker.example/media/podcasts/image-a.jpg");
  assert.ok(parseEpisodeInput({ title: "x", status: "en ligne" }, env, false).errors.length);
  assert.ok(parseEpisodeInput({ title: "x", durationSeconds: -3 }, env, false).errors.length);
  assert.ok(parseEpisodeInput({ title: "x", coverUrl: "http://insecure.example/a.jpg" }, env, false).errors.length);
  assert.ok(parseEpisodeInput({ title: "x", status: "published", mediaUrl: "" }, env, false).errors.length);
  assert.equal(parseEpisodeInput({ title: "x", mediaUrl: "https://worker.example/media/podcasts/audio-a.mp3", mediaKind: "audio" }, env, false).input.media_kind, "audio");
});

test("slug lisible", () => {
  assert.equal(podcastSlugify("Kidhao : réalisateur vidéaste !"), "kidhao-realisateur-videaste");
});

test("jeton d'envoi signé, limité dans le temps et au bon secret", async () => {
  const token = await createPodcastUploadToken("secret", "audio", 1_000);
  assert.deepEqual(await verifyPodcastUploadToken("secret", token, 2_000), { kind: "audio" });
  assert.equal(await verifyPodcastUploadToken("autre", token, 2_000), null);
  assert.equal(await verifyPodcastUploadToken("secret", token, 1_000 + 16 * 60 * 1000), null);
  assert.equal(await verifyPodcastUploadToken("secret", token.replace("audio", "image"), 2_000), null);
});

test("le contenu doit correspondre au format annoncé", () => {
  assert.ok(sniffMatches("audio/mpeg", new Uint8Array([0x49, 0x44, 0x33, 4])));
  assert.ok(sniffMatches("image/png", new Uint8Array([0x89, 0x50, 0x4e, 0x47])));
  assert.ok(!sniffMatches("image/png", new TextEncoder().encode("<svg onload=alert(1)>")));
  assert.ok(!sniffMatches("audio/mpeg", new TextEncoder().encode("<html>")));
});

test("fichier du stockage du Worker reconnu comme audio", () => {
  const { input } = parseEpisodeInput({ title: "x", mediaUrl: "https://worker.example/media/podcasts/audio-a.mp3" }, env, false);
  assert.equal(input.media_kind, "audio");
  assert.equal(input.media_url, "https://worker.example/media/podcasts/audio-a.mp3");
});

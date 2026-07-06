/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require("fs");
const path = require("path");

const WEB_ROOT = path.resolve(__dirname, "..");
const PUBLIC_DIR = path.join(WEB_ROOT, "public");

const FILES_TO_SCAN = [
  path.join(WEB_ROOT, "src/lib/article-image-resolver.ts"),
  path.join(WEB_ROOT, "src/data/image-fallbacks.ts"),
  path.join(WEB_ROOT, "src/data/category-images.ts"), // if exists
];

console.log("=== DIAGNOSTIC DES IMAGES LOCALES ===");
console.log(`Dossier public : ${PUBLIC_DIR}\n`);

let totalFound = 0;
let totalMissing = 0;
const checkedPaths = new Set();

FILES_TO_SCAN.forEach((filePath) => {
  if (!fs.existsSync(filePath)) {
    return;
  }

  console.log(`Scan du fichier : ${path.relative(WEB_ROOT, filePath)}`);
  const content = fs.readFileSync(filePath, "utf-8");
  
  // Regex to match paths starting with /media/
  const mediaRegex = /"(\/media\/[^"]+)"|'(\/media\/[^']+)'/g;
  let match;

  while ((match = mediaRegex.exec(content)) !== null) {
    const mediaPath = match[1] || match[2];
    
    if (checkedPaths.has(mediaPath)) {
      continue;
    }
    checkedPaths.add(mediaPath);

    const fullPathInPublic = path.join(PUBLIC_DIR, mediaPath);
    const exists = fs.existsSync(fullPathInPublic);

    if (exists) {
      totalFound++;
      console.log(`  ✅ [EXISTE] ${mediaPath}`);
    } else {
      totalMissing++;
      console.log(`  ❌ [MANQUANT] ${mediaPath}`);
    }
  }
  console.log();
});

// Vérification explicite du fallback global de sécurité
const globalFallbackPath = "/media/photos/generic/newsroom.webp";
if (!checkedPaths.has(globalFallbackPath)) {
  console.log("Vérification du fallback global de sécurité :");
  const fullPathInPublic = path.join(PUBLIC_DIR, globalFallbackPath);
  const exists = fs.existsSync(fullPathInPublic);
  if (exists) {
    totalFound++;
    console.log(`  ✅ [EXISTE] ${globalFallbackPath}`);
  } else {
    totalMissing++;
    console.log(`  ❌ [MANQUANT] ${globalFallbackPath}`);
  }
  console.log();
}

console.log("=== RÉSUMÉ ===");
console.log(`Images existantes : ${totalFound}`);
console.log(`Images manquantes : ${totalMissing}`);

if (totalMissing > 0) {
  process.exit(1);
} else {
  console.log("Toutes les images locales référencées existent bien !");
  process.exit(0);
}

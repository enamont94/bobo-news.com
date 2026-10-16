/**
 * Politique éditoriale : Bobo News ne cite pas ses confrères (autres médias)
 * comme sources. Seules les sources primaires (institutions, communiqués,
 * documents publics, organisations concernées) sont affichées aux lecteurs.
 * Liste alignée sur apps/worker/src/media/image-search.ts.
 */
const PRESS_PATTERN = /(^|[\s.\-/])(news|actu|actualite|journal|presse|press|gazette|tribune|herald|times|courrier|depeche|monde|figaro|parisien|liberation|lexpress|lepoint|nouvelobs|marianne|huffingtonpost|huffpost|lesechos|latribune|challenges|capital|mediapart|humanite|lacroix|reuters|apnews|afp|bbc|cnn|nytimes|washingtonpost|theguardian|lequipe|eurosport|rmc|europe1|rtl|tf1|tf1info|lci|m6|bfm|bfmtv|cnews|francetv|francetvinfo|franceinfo|radiofrance|franceinter|arte|euronews|france24|rfi|tv5monde|numerama|01net|frandroid|clubic|futura-sciences|sciencesetavenir|telerama|premiere|allocine|sofoot|ladepeche|sudouest|letelegramme|nicematin|midilibre|lavoixdunord|dna|estrepublicain|leprogres|ledauphine|lamontagne|20minutes|ouest-france|leparisien|lefigaro|lemonde|msn|yahoo|google news|rss)([\s.\-/]|$)/i;

export function isPressSource(...values: Array<string | undefined | null>) {
  return values.some((value) => {
    if (!value) return false;
    const normalized = value.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    let host = "";
    try {
      host = new URL(normalized).hostname;
    } catch {
      host = "";
    }
    return PRESS_PATTERN.test(host) || PRESS_PATTERN.test(normalized.replace(/\s+/g, " "));
  });
}

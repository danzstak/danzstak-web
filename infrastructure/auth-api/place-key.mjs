// "The same place": the rule Sigmund's finder uses to skip a new place the directory already has under another
// website. It is the same rule as the tight database's count of places listed twice (nameKey and townKey in
// directory-health.mjs): two rows of the same kind are the same place when their names and towns match after this clean-up.

// A name for matching: no part in brackets or after " - ", no leading "the", letters and digits only.
export function placeNameKey(name) {
  let value = String(name || "").toLowerCase().replace(/\(.*?\)/g, " ").split(/\s[-|–—·@]\s/)[0];
  value = value.replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/^\s*the\s+/, "");
  return value.split(/\s+/).filter(Boolean).join(" ");
}

// A town for matching: the part before the first comma ("Lyon, France" is "lyon").
export const placeTownKey = locality => String(locality || "").split(",")[0].normalize("NFC").trim().toLowerCase().replace(/\s+/g, " ");

// The key for a place, or "" when a match would prove nothing: a name of fewer than 4 letters or digits, or no town.
export function samePlaceKey(kind, name, town) {
  const nameKey = placeNameKey(name), townKey = placeTownKey(town);
  return kind && nameKey.replace(/\s/g, "").length >= 4 && townKey ? `${kind} ${nameKey} ${townKey}` : "";
}

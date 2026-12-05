// A song is catalog data; a printing is one physical copy or one recorded snapshot.
export const ranks = Object.freeze(['UR', 'SSR', 'SR', 'R', 'N']);
const entityKeys = ['copyId','rarity','finish','finishes','artPrint','skill','skillId','skillName','skillRarity','skillFamily','skillVersion','effect','effectText','duplicateFragments','redeemCost','targetedCost','rank','level','obtainedAt','acquiredAt','new','isNew','copies','drawnAt','reveal','gainedExp','baseExp','bonusExp','fragmentGain'];
export function songOnly(song = {}) {
  const data = {...song};
  for (const key of entityKeys) delete data[key];
  return data;
}
export function copyOf(song, item) {
  if (!item) return songOnly(song);
  return {...(item.copyId && item.copyId === song?.copyId ? song : songOnly(song)), ...item};
}
export function copiesOf(song, profile) {
  if (!song) return [];
  const list = profile?.cardCopies?.[song.id] ?? song.copies ?? (song.copyId ? [song] : []);
  return list.filter(row => row?.copyId).map(row => copyOf(song,row));
}
export function historyCard(record, song, profile) {
  if (!record) return null;
  const id = record.card?.id || record.cardId || song?.id;
  if (!id) return null;
  const copyId = record.card?.copyId || record.copyId;
  const held = copyId && copiesOf(song || {id},profile).find(row => row.copyId===copyId);
  const base = held || songOnly(song || {id, name:record.cardName || record.name || id});
  return {...base, ...(copyId ? {copyId} : {}), ...(ranks.includes(record.rarity) ? {rarity:record.rarity} : {}), ...record.card};
}
export function bestFirst(a,b) {
  const priority = x => {const n=ranks.indexOf(x?.rarity); return n<0 ? ranks.length : n};
  return priority(a)-priority(b) || (b?.artPrint?.score || 0)-(a?.artPrint?.score || 0);
}
export function heldPrints(catalog=[],profile={},representatives=[]) {
  // Index metadata, but enumerate ONLY physical copies currently present. No quantity, log,
  // permanent rank, or representative can resurrect a dismantled printing.
  const songs=new Map(catalog.map(s=>[s.id,s]));for(const s of representatives)songs.set(s.id,s);
  const seen=new Set(),out=[];
  for(const [id,rows] of Object.entries(profile.cardCopies||{})) for(const item of rows||[]){
    if(!item?.copyId||seen.has(item.copyId)) continue;
    const song=songs.get(id) || {id,name:item.name||id};out.push(copyOf(song,item));seen.add(item.copyId);
  }
  return out;
}
export function matching(cards,{rarities=[],materials=[],skills=[],materialTest=()=>true,skillName=card=>card.skillName}={}) {
  return cards.filter(card=>(!rarities.length || rarities.includes(card.rarity)) && materialTest(card,materials) && (!skills.length || skills.includes(skillName(card))));
}

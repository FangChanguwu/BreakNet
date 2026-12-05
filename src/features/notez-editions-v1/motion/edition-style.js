// The edition's name belongs in the interface. The miniature itself is entirely physical.
const rows={
  standard:['普通','邮政工坊','#ff683d','#007b8e','#ffcf56'],
  v100:['maimai','初声街机旋钮','#00dacf','#1365b3','#ffa52b'],v110:['maimai PLUS','双拍发条钟','#429ef4','#ff942f','#08cfaf'],
  v120:['GreeN','荧光指针电表','#a0ed13','#224d56','#f0ff39'],v130:['GreeN PLUS','发车踏板','#c2ef1f','#1b7795','#ffc933'],
  v140:['ORANGE','柑橘压汁器','#ff791b','#087ebd','#ffd740'],v150:['ORANGE PLUS','柑橘投递车','#ff781e','#0864a3','#ffc13f'],
  v160:['PiNK','桃心珐琅盒','#ff4388','#ac226b','#ffc875'],v170:['PiNK PLUS','缎带芭蕾鞋','#f7428f','#6352ca','#ffb9d6'],
  v180:['MURASAKi','绯月太鼓','#ac54db','#c22558','#ffcd68'],v185:['MURASAKi PLUS','紫藤和傘','#ba5ce4','#972961','#ffd186'],
  v190:['MiLK','奶油圣代盏','#59dbed','#2682b9','#ffbf68'],v195:['MiLK PLUS','王冠瓷壶','#89e5eb','#1594b5','#ffc344'],
  v199:['FiNALE','谢幕小剧场','#fb587e','#3654a4','#ffc440'],v200:['DX','彩虹吊桥','#ff9c23','#16a9de','#ff476f'],v210:['DX PLUS','云端邮航气球','#ff8a35','#168dbd','#ffcb2f'],
  v214:['Splash','水上邮航艇','#22ded1','#0879b5','#ffd329'],v215:['Splash PLUS','冲浪浪舱','#24dcd9','#1687cb','#ffdd29'],
  v220:['UNiVERSE','月面探测器','#35aeef','#3353ab','#ffd040'],v225:['UNiVERSE PLUS','星港发射塔','#49d9f4','#635fc6','#ff80b0'],
  v230:['FESTiVAL','旋转木马亭','#f56c9e','#8e4ac7','#ffcd47'],v235:['FESTiVAL PLUS','摩天轮糖舱','#d575ef','#1eacbf','#ffc134'],
  v240:['BUDDiES','联机耳机','#229dd3','#c32061','#ff982c'],v245:['BUDDiES PLUS','双舱冲线车','#ff4886','#297ecd','#ffac36'],
  v250:['PRiSM','折光故事书','#2ed5d4','#5866b8','#d3a2ff'],v255:['PRiSM PLUS','虹墨羽笔瓶','#d88de8','#357da9','#ffb16c'],
  v260:['CiRCLE','切分节奏音叉','#af5be1','#405ad6','#3ae7dc'],v265:['CiRCLE PLUS','交错镜环','#fb67b4','#526ad5','#3fe1da'],v270:['MAGiCAL','星芽温室','#6ce09b','#117b70','#ffce49']};
export const ids=Object.freeze(Object.keys(rows)),levels=Object.freeze(['low','mid','high']);
export const openingTime={low:810,mid:1100,high:1400};
export function splitSKU(sku){if(typeof sku!=='string')return null;const m=/^(standard|v\d{3})-(low|mid|high)$/.exec(sku);return m&&rows[m[1]]?{base:m[1],tier:m[2],sku}:null;}
const baseFor=id=>rows[id]?id:splitSKU(id)?.base;
export function designFor(id){const base=baseFor(id),row=rows[base];return row?{base,name:row[0],object:row[1],colors:row.slice(2)}:null;}
export function colorsFor(sku){return (designFor(sku)||designFor('standard')).colors;}
export function posterURL(sku){return splitSKU(sku)?`/assets/notez-editions-v1/posters/${sku}.webp`:'';}
export function material(sku){const d=designFor(sku);if(!d)return '';const plain={low:'口袋邮戳',mid:'信笺压印机',high:'包裹分拣塔'};return d.name+' · '+(d.base==='standard'?(plain[splitSKU(sku)?.tier]||d.object):d.object);}

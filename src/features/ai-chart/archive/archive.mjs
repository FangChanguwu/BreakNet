import {zipSync} from 'fflate';

const AUDIO_EXTENSION=/\.(?:mp3|wav|flac|ogg|m4a|aac|opus|wma|aif|aiff|webm|mp4)$/i;
const RESERVED_NAME=/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i;
const encoder=new TextEncoder();

function safeStem(value,stripAudioExtension){
  if(typeof value!=='string')return '';
  // Uploaded file names can contain browser-supplied fake paths or old API paths.
  let name=value.split(/[\\/]/).pop().replace(/[\u0000-\u001f\u007f-\u009f]/g,'')
    .replace(/[<>:"|?*]/g,'_').trim().replace(/[. ]+$/g,'');
  if(stripAudioExtension)name=name.replace(AUDIO_EXTENSION,'').replace(/[. ]+$/g,'');
  if(!name||/^\.+$/.test(name))return '';
  if(RESERVED_NAME.test(name))name='_'+name;
  // Leave room for .zip on filesystems with 255-byte filename limits.
  let shortened='',bytes=0;
  for(const character of name){
    const size=encoder.encode(character).length;
    if(bytes+size>220)break;
    shortened+=character;bytes+=size;
  }
  return shortened.replace(/[. ]+$/g,'');
}

/** Original audio filename without its final audio extension, safe for download. */
export function archiveFilename(originalFilename,title){
  return (safeStem(originalFilename,true)||safeStem(title,false)||'谱面')+'.zip';
}

function bytes(value,name){
  let result;
  if(value instanceof ArrayBuffer)result=new Uint8Array(value);
  else if(ArrayBuffer.isView(value))result=new Uint8Array(value.buffer,value.byteOffset,value.byteLength);
  else throw new TypeError(name+' must be an ArrayBuffer or an ArrayBuffer view');
  if(!result.byteLength)throw new RangeError(name+' must not be empty');
  return result;
}

/** Store already-compressed audio unchanged and keep both files at the ZIP root. */
export function createChartArchive(maidataBytes,audioBytes){
  const data=zipSync({
    'maidata.txt':bytes(maidataBytes,'maidata'),
    'track.mp3':bytes(audioBytes,'audio'),
  },{level:0});
  return new Blob([data],{type:'application/zip'});
}

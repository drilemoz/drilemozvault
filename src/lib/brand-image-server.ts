/** O servidor aceita somente imagens pequenas com assinatura real PNG/WebP. */
import { BRAND_IMAGE_MAX_BYTES } from './instance-brand.ts';

type ImageKind = 'logo' | 'icon';
export function decodeBrandImage(value: string, kind: ImageKind): {mime: 'image/png'|'image/webp';bytes: Buffer} {
  const match = /^data:(image\/(?:png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match || match[2].length>90_000) throw new Error('Imagem inválida.');
  const mime=match[1] as 'image/png'|'image/webp';
  const bytes=Buffer.from(match[2],'base64');
  if (bytes.length < 20 || bytes.length > BRAND_IMAGE_MAX_BYTES || bytes.toString('base64')!==match[2]) {
    throw new Error('Imagem maior que 64 KB ou Base64 inválida.');
  }
  let width=0,height=0;
  if (mime==='image/png') {
    if (bytes.length<33 || bytes.subarray(0,8).toString('hex')!=='89504e470d0a1a0a' ||
        bytes.toString('ascii',12,16)!=='IHDR' || bytes.readUInt32BE(8)!==13) throw new Error('PNG inválido.');
    width=bytes.readUInt32BE(16);height=bytes.readUInt32BE(20);
  } else {
    if (bytes.length<30 || bytes.toString('ascii',0,4)!=='RIFF' || bytes.toString('ascii',8,12)!=='WEBP' ||
        bytes.readUInt32LE(4)+8!==bytes.length) throw new Error('WebP inválido.');
    const kind=bytes.toString('ascii',12,16);
    if (kind==='VP8X' && bytes.length>=30) {
      width=1+bytes[24]+(bytes[25]<<8)+(bytes[26]<<16);
      height=1+bytes[27]+(bytes[28]<<8)+(bytes[29]<<16);
    } else if (kind==='VP8 ' && bytes.length>=30 && bytes.toString('hex',23,26)==='9d012a') {
      width=bytes.readUInt16LE(26)&0x3fff;height=bytes.readUInt16LE(28)&0x3fff;
    } else if (kind==='VP8L' && bytes.length>=25 && bytes[20]===0x2f) {
      width=1+bytes[21]+((bytes[22]&0x3f)<<8);
      height=1+(bytes[22]>>6)+(bytes[23]<<2)+((bytes[24]&0x0f)<<10);
    } else throw new Error('Formato WebP inválido.');
  }
  if (!width || !height || width>512 || height>512 || (kind==='icon' && (width>128||height>128))) {
    throw new Error('Dimensões de imagem inválidas.');
  }
  return {mime,bytes};
}

export function validateBrandImages(input:{logoImage?:string|null;iconImage?:string|null}):void{
  if (typeof input.logoImage === 'string') decodeBrandImage(input.logoImage,'logo');
  if (typeof input.iconImage === 'string') decodeBrandImage(input.iconImage,'icon');
}

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DEFAULT_ACCENT_COLOR,accentForeground,validateInstanceBrand,readInstanceBrand,publicInstanceBrand} from '../src/lib/instance-brand.ts';
import {decodeBrandImage,validateBrandImages} from '../src/lib/brand-image-server.ts';

const base={vaultName:'Meu Cofre',vaultDescription:'Minhas credenciais'};
const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAHUlEQVR4nGMUL0n8z0ABYKJE86gBowaMGjCYDAAAChoCC6+panYAAAAASUVORK5CYII=';
const webp='data:image/webp;base64,UklGRjQAAABXRUJQVlA4ICgAAABwAQCdASoQABAAAUAmJaACdAFAAAD+8MP8m7Dv/87B/96P/THqIAAA';
const webpLossless='data:image/webp;base64,UklGRhwAAABXRUJQVlA4TA8AAAAvD8ADEAdQwIjiBSKi/wEA';
const source=file=>readFileSync(file,'utf8');

test('tema claro aplicado desde o HTML, no login e como nova preferência padrão',()=>{
  assert.match(source('src/app/layout.tsx'),/data-theme="light"/);
  assert.match(source('src/app/page.tsx'),/mode==='open' \? settings.theme : 'light'/);
  assert.match(source('src/lib/crypto-client.ts'),/theme: 'light'/);
  assert.match(source('src/components/OnlineSettingsPanel.tsx'),/Claro \(padrão\)/);
  // O painel preserva explicitamente as escolhas anteriores dark/system.
  assert.match(source('src/lib/crypto-client.ts'),/\['dark','light','system'\]/);
});
test('identidade antiga adota cor e sem imagens, sem quebrar nome e descrição',()=>{
  assert.deepEqual(readInstanceBrand({vaultName:'Minha Casa',vaultDescription:'Minha equipe'}),{
    vaultName:'Minha Casa',vaultDescription:'Minha equipe',accentColor:DEFAULT_ACCENT_COLOR});
  assert.deepEqual(publicInstanceBrand(null),{
    vaultName:'Meu Cofre',vaultDescription:'Suas credenciais organizadas',accentColor:DEFAULT_ACCENT_COLOR,hasLogo:false,hasIcon:false});
});
test('personaliza cor hexadecimal, valida texto e escolhe contraste para botão',()=>{
  assert.equal(validateInstanceBrand({...base,accentColor:'#AC5512'}).accentColor,'#ac5512');
  assert.equal(accentForeground('#000000'),'#ffffff');
  assert.equal(accentForeground('#ffffff'),'#10252d');
  for(const accentColor of ['red','#abcd','#ffffff; background:url(http://x)','var(--secret)']) {
    assert.throws(()=>validateInstanceBrand({...base,accentColor}),/cor hexadecimal/);
  }
});
test('PNG e WebP reais aceitos; SVG/HTML e MIME falso recusados',()=>{
  assert.equal(decodeBrandImage(png,'logo').mime,'image/png');
  assert.equal(decodeBrandImage(webp,'logo').mime,'image/webp');
  assert.equal(decodeBrandImage(webpLossless,'logo').mime,'image/webp');
  assert.doesNotThrow(()=>validateBrandImages({logoImage:webp,iconImage:png}));
  const forged='data:image/png;base64,'+Buffer.from('<script>alert(1)</script>').toString('base64');
  assert.throws(()=>decodeBrandImage(forged,'icon'),/PNG inválido/);
  for(const image of ['data:image/svg+xml;base64,PHN2Zz4=', 'https://example.org/logo.png']) {
    assert.throws(()=>validateInstanceBrand({...base,logoImage:image}),/Imagem inválida/);
  }
});
test('limites de bytes e dimensões validados no servidor, inclusive no ícone',()=>{
  assert.throws(()=>decodeBrandImage('data:image/png;base64,'+'AAAA'.repeat(22000),'logo'),/Imagem maior|Imagem inválida/);
  const hugeDimensions=Buffer.from(png.split(',')[1],'base64');hugeDimensions.writeUInt32BE(900,16);
  assert.throws(()=>decodeBrandImage('data:image/png;base64,'+hugeDimensions.toString('base64'),'icon'),/Dimensões/);
  assert.equal(validateInstanceBrand({...base,logoImage:null,iconImage:null}).logoImage,null);
});
test('marca pública sem Base64 no status e edição restrita ao usuário autenticado',()=>{
  const status=source('src/app/api/status/route.ts');
  const route=source('src/app/api/instance/route.ts');
  const images=source('src/app/api/brand/[asset]/route.ts');
  assert.match(status,/publicInstanceBrand\(account\)/);
  assert.match(route,/const user=await getSession\(\)/);
  assert.match(route,/if \(!user\) return noSession\(\)/);
  assert.match(route,/validateBrandImages\(values\)/);
  assert.match(route,/body\(req,192_000\)/);
  assert.match(images,/X-Content-Type-Options/);
  assert.match(images,/nosniff/);
  assert.match(images,/no-store/);
  assert.doesNotMatch(status,/return json\(\{[^}]*logoImage/);
});
test('backup e esquema de banco preservados sem novos Secrets',()=>{
  const page=source('src/app/page.tsx');
  assert.match(readFileSync('src/lib/portable-backup.ts','utf8'),/drilemoz-vault-backup/);
  assert.match(page,/InstanceIdentityPanel/);
  assert.match(source('src/app/api/auth/setup/route.ts'),/insertOne\(user\)/);
  assert.doesNotMatch(source('src/app/api/instance/route.ts'),/process\.env\.[A-Z_]+=|createCollection/);
});

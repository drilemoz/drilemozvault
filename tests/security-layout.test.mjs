import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const component=readFileSync('src/components/SecurityPanel.tsx','utf8');
const page=readFileSync('src/app/page.tsx','utf8');
const css=readFileSync('src/app/globals.css','utf8');

test('cabeçalho de segurança separa título e Novo sem exibir formulário por padrão',()=>{
  assert.match(component,/className="eyebrow securityEyebrow"/);
  assert.match(component,/className="securityHeadingTitle"/);
  assert.match(component,/className="securityHelpButton"/);
  assert.match(component,/securityNewButton/);
  assert.match(component,/showEditor&&<div className="securityEditor"/);
  assert.match(css,/grid-template-areas:"eyebrow new" "title title"/);
});

test('códigos preservam ocultação, controles acessíveis e seleção de situação',()=>{
  assert.match(component,/const isRevealed=revealed\.includes\(id\)/);
  assert.match(component,/isRevealed\?code\.value:'•••• ••••'/);
  assert.match(component,/aria-label=\{`\$\{isRevealed\?'Ocultar':'Mostrar'\} código \$\{index\+1\}`\}/);
  assert.match(component,/aria-label=\{`Copiar código \$\{index\+1\}`\}/);
  assert.match(component,/aria-label=\{`Situação do código \$\{index\+1\}`\}/);
  for(const status of ['available','used','revoked'])assert.match(component,new RegExp(`value="${status}"`));
  assert.match(css,/@media\(max-width:700px\)/);
  assert.match(css,/\.securityCodeStatus\{grid-column:1 \/ -1/);
});

test('navegação mobile mantém a aba ativa visível sem rolar o documento todo',()=>{
  assert.match(page,/const mainNavRef=useRef<HTMLElement\|null>\(null\)/);
  assert.match(page,/ref=\{mainNavRef\}/);
  assert.match(page,/nav\.scrollLeft\+=activeTab\.left/);
  assert.match(css,/\.vaultMainNav\{scrollbar-width:none;scroll-behavior:smooth\}/);
});

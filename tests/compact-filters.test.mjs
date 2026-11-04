import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const page=readFileSync(new URL('../src/app/page.tsx', import.meta.url),'utf8');
const css=readFileSync(new URL('../src/app/globals.css', import.meta.url),'utf8');

test('pesquisa nasce recolhida e abre pelo botão rotulado',()=>{
  assert.match(page,/\[searchExpanded,setSearchExpanded\]=useState\(false\)/);
  assert.match(page,/aria-label=\{searchExpanded\?'Fechar pesquisa e limpar busca':'Abrir pesquisa de credenciais'\}/);
  assert.match(page,/searchExpanded&&<div id="vault-search-field"/);
  assert.match(page,/if\(searchExpanded\)setSearch\(''\)/);
  assert.match(page,/searchInputRef\.current\?\.focus\(\)/);
});

test('filtros de tipo, serviço e projeto são recolhíveis sem chips horizontais',()=>{
  assert.match(page,/\[filtersExpanded,setFiltersExpanded\]=useState\(false\)/);
  assert.match(page,/filtersExpanded&&<div id="vault-filter-panel"/);
  assert.match(page,/aria-label="Filtrar por tipo"/);
  assert.match(page,/aria-label="Filtrar por serviço"/);
  assert.match(page,/aria-label="Filtrar por projeto"/);
  assert.doesNotMatch(page,/className="filters"/);
  assert.match(css,/\.compactFiltersPanel/);
});

test('um filtro recolhido ainda mostra contagem e oferece limpeza explícita',()=>{
  assert.match(page,/const activeFiltersCount = Number\(serviceFilter!=='all'\)\+Number\(projectFilter!=='all'\)\+Number\(filter!=='all'\)/);
  assert.match(page,/activeFiltersCount>0&&<span className="filterActiveCount"/);
  assert.match(page,/const clearFacets = \(\)=>\{setServiceFilter\('all'\);setProjectFilter\('all'\);setFilter\('all'\);\}/);
});

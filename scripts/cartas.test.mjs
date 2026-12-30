import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildIndex, publish, readFields } from './cartas.mjs';

const LINK = 'https://github.com/user-attachments/files/123/KJFK_ILS.pdf';
export const body = (change = {}) => {
  const v = { icao: 'kjfk', group: 'IAC', name: 'ILS RWY 04L', origin: 'FAA', permission: 'Domínio público', effective: '2026-12-24', expires: '_No response_', pdf: `[KJFK_ILS.pdf](${LINK})`, rights: '- [X] Esta carta pode ser redistribuída', ...change };
  return `### Aeródromo (ICAO)\r\n\r\n${v.icao}\r\n\r\n### Tipo\r\n\r\n${v.group}\r\n\r\n### Nome da carta\r\n\r\n${v.name}\r\n\r\n### De onde veio\r\n\r\n${v.origin}\r\n\r\n### Permissão para redistribuir\r\n\r\n${v.permission}\r\n\r\n### Em vigor desde\r\n\r\n${v.effective}\r\n\r\n### Válida até\r\n\r\n${v.expires}\r\n\r\n### PDF\r\n\r\n${v.pdf}\r\n\r\n### Confirmação\r\n\r\n${v.rights}\r\n`;
};
const root = async () => { const dir = await mkdtemp(join(tmpdir(), 'cartas-')); await mkdir(join(dir, 'cartas')); return dir; };
const serve = (text) => async (url) => { assert.equal(url, LINK); return new Response(text); };

test('envio aprovado vira PDF, dados e índice; repetido é recusado; apagar tira do índice', async () => {
  const dir = await root();
  const chart = await publish(dir, body(), { fetch: serve('%PDF-1.4 teste'), today: '2026-12-30' });
  assert.deepEqual((await readdir(join(dir, 'cartas/KJFK'))).sort(), [`${chart.id}.json`, `${chart.id}.pdf`]);
  const index = JSON.parse(await readFile(join(dir, 'index.json'), 'utf8'));
  assert.deepEqual(index.charts, [{ icao: 'KJFK', group: 'IAC', name: 'ILS RWY 04L', origin: 'FAA', effective: '2026-12-24', expires: null, added: '2026-12-30', size: 14, id: chart.id }]);
  await assert.rejects(publish(dir, body({ icao: 'KBOS' }), { fetch: serve('%PDF-1.4 teste') }), /já existe/);
  await rm(join(dir, 'cartas/KJFK', `${chart.id}.pdf`));
  assert.equal(await buildIndex(dir), 0);
});

test('recusa envio malformado ou malicioso', async () => {
  for (const change of [{ icao: '../x' }, { icao: 'KJFK/..' }, { group: 'X' }, { name: '_No response_' }, { rights: '- [ ] Esta carta' }, { effective: '24/12/2026' }, { effective: '2026-02-30' },
    { pdf: 'https://exemplo.com/a.pdf' }, { pdf: 'https://github.com.exemplo.com/user-attachments/files/1/a.pdf' }, { pdf: `${LINK} https://github.com/user-attachments/files/9/b.pdf` }]) {
    assert.throws(() => readFields(body(change)), JSON.stringify(change));
  }
  // Um título colado no nome não consegue trocar o anexo.
  assert.equal(readFields(body({ rights: '- [X] sim\n\n### PDF\n\nhttps://github.com/user-attachments/files/9/outro.pdf' })).link, LINK);
  await assert.rejects(publish(await root(), body(), { fetch: serve('<html>') }), /não é um PDF/);
});

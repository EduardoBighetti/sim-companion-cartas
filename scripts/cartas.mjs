// Publica um envio aprovado e refaz o índice. Sem dependências.
// O texto do envio vem de qualquer pessoa: tudo é validado e nada vira comando ou caminho.
import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const GROUPS = ['ADC', 'SID', 'STAR', 'IAC', 'VAC', 'OTHER'];
const LIMIT = 25 * 1024 * 1024;
const FIELDS = {
  'Aeródromo (ICAO)': 'icao', Tipo: 'group', 'Nome da carta': 'name', 'De onde veio': 'origin',
  'Permissão para redistribuir': 'permission', 'Em vigor desde': 'effective', 'Válida até': 'expires', PDF: 'pdf', Confirmação: 'rights',
};
const clean = (value, max) => value.replace(/[\p{Cc}\s]+/gu, ' ').trim().slice(0, max);

export function parseIssue(body) {
  const out = {};
  for (const part of String(body ?? '').replace(/\r/g, '').split(/^### /m).slice(1)) {
    const [label, ...rest] = part.split('\n');
    const key = FIELDS[label.trim()];
    // Vale a primeira vez: um título repetido no texto não troca o campo.
    if (key && !(key in out)) out[key] = rest.join('\n').trim().replace(/^_No response_$/, '');
  }
  return out;
}

const isDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().startsWith(value);

/** Lança um Error com a explicação para quem enviou. */
export function readFields(body) {
  const raw = parseIssue(body);
  const icao = (raw.icao ?? '').toUpperCase();
  if (!/^[A-Z][A-Z0-9]{3}$/.test(icao)) throw new Error('O código ICAO precisa ter 4 letras, como KJFK.');
  if (!GROUPS.includes(raw.group)) throw new Error('O tipo da carta não é válido.');
  const [name, origin, permission] = [clean(raw.name ?? '', 120), clean(raw.origin ?? '', 120), clean(raw.permission ?? '', 300)];
  if (!name || !origin || !permission) throw new Error('Faltou o nome, a origem ou a permissão para redistribuir.');
  if (!/^- \[x\]/im.test(raw.rights ?? '')) throw new Error('Faltou marcar a confirmação.');
  for (const key of ['effective', 'expires']) if (raw[key] && !isDate(raw[key])) throw new Error('As datas precisam estar no formato AAAA-MM-DD.');
  const links = [...new Set((raw.pdf ?? '').match(/https:\/\/github\.com\/user-attachments\/files\/\d+\/[\w.%()-]+?\.pdf\b/gi) ?? [])];
  if (links.length !== 1) throw new Error(links.length ? 'Envie um PDF por vez.' : 'Não achei o PDF anexado.');
  return { chart: { icao, group: raw.group, name, origin, permission, effective: raw.effective || null, expires: raw.expires || null }, link: links[0] };
}

export async function publish(root, body, { fetch = globalThis.fetch, today = new Date().toISOString().slice(0, 10) } = {}) {
  const { chart, link } = readFields(body);
  const response = await fetch(link, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error(`O PDF não pôde ser baixado (erro ${response.status}).`);
  const data = Buffer.from(await response.arrayBuffer());
  if (data.length > LIMIT) throw new Error('O PDF passa de 25 MB.');
  if (!data.subarray(0, 1024).includes('%PDF-')) throw new Error('O arquivo anexado não é um PDF.');
  const id = createHash('sha256').update(data).digest('hex');
  const known = (await readCharts(root)).find((item) => item.id === id);
  if (known) throw new Error(`Esta carta já existe: ${known.icao} ${known.name}.`);
  const folder = join(root, 'cartas', chart.icao);
  await mkdir(folder, { recursive: true });
  await writeFile(join(folder, `${id}.pdf`), data);
  await writeFile(join(folder, `${id}.json`), `${JSON.stringify({ ...chart, added: today, size: data.length }, null, 2)}\n`);
  await buildIndex(root);
  return { id, ...chart };
}

async function readCharts(root) {
  const charts = [];
  for (const folder of await readdir(join(root, 'cartas'), { withFileTypes: true })) {
    if (!folder.isDirectory() || !/^[A-Z][A-Z0-9]{3}$/.test(folder.name)) continue;
    const files = await readdir(join(root, 'cartas', folder.name));
    for (const file of files) {
      const id = /^([0-9a-f]{64})\.json$/.exec(file)?.[1];
      if (!id || !files.includes(`${id}.pdf`)) continue;
      const data = JSON.parse(await readFile(join(root, 'cartas', folder.name, file), 'utf8'));
      charts.push({ ...data, id, icao: folder.name });
    }
  }
  return charts.sort((a, b) => a.icao.localeCompare(b.icao) || GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}

export async function buildIndex(root) {
  const charts = (await readCharts(root)).map(({ permission: _permission, ...chart }) => chart);
  await writeFile(join(root, 'index.json'), `{"version":1,"charts":[${charts.map((chart) => `\n${JSON.stringify(chart)}`).join(',')}${charts.length ? '\n' : ''}]}\n`);
  return charts.length;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = process.cwd();
  if (process.argv[2] === 'publicar') {
    const event = JSON.parse(await readFile(process.env.GITHUB_EVENT_PATH, 'utf8'));
    let ok = false;
    let message;
    try {
      await publish(root, event.issue.body);
      ok = true;
      message = 'Carta publicada. Ela aparece no Sim Companion em alguns minutos. Obrigado!';
    } catch (error) {
      // Só o texto da mensagem, sem menções nem formatação vindas do envio.
      message = `A carta não foi publicada: ${error.message.replace(/[@`<>[\]]/g, '')}\n\nCorrija o envio e peça uma nova aprovação.`;
    }
    await writeFile(process.env.RESULT_FILE, message);
    await writeFile(process.env.GITHUB_OUTPUT, `ok=${ok}\n`, { flag: 'a' });
  } else console.log(`${await buildIndex(root)} cartas no índice`);
}

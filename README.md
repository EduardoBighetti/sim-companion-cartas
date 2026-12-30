# Cartas da comunidade: Sim Companion

Cartas aeronáuticas em PDF enviadas pela comunidade para **simulação de voo**. O app Sim Companion lista e baixa as cartas daqui.

> **Somente para simulação. Nunca use em voo real.** As cartas podem estar vencidas ou incompletas.

## Enviar uma carta

1. Abra **[Enviar carta](../../issues/new?template=carta.yml)**. É preciso ter conta no GitHub.
2. Preencha o aeródromo, o tipo e o nome, e diga de onde a carta veio.
3. Arraste o PDF para o campo indicado, até 25 MB, e envie.

Um mantenedor confere e aprova. Depois disso a carta aparece no app em alguns minutos.

## O que pode entrar

- Cartas de domínio público, como as da FAA (Estados Unidos).
- Cartas cujo autor ou licença permite redistribuir. Informe onde está essa permissão.
- Cartas que você mesmo desenhou.

## O que não pode entrar

- Cartas da **Jeppesen**, da **Navigraph** ou de qualquer serviço pago.
- Cartas de companhias aéreas ou de órgãos oficiais sem permissão clara de redistribuição. Isso inclui, por enquanto, as do DECEA.
- PDFs com dados pessoais.

## Pedir a retirada

Se uma carta sua está aqui sem permissão, [abra um aviso](../../issues/new?template=retirada.yml). Ela sai do repositório.

## Para quem mantém

- **Aprovar:** abra o PDF, confira a permissão e ponha a etiqueta `aprovada` no envio. O robô valida, publica e fecha.
- **Recusar:** comente o motivo e feche.
- **Retirar:** apague o `.pdf` e o `.json` da carta em `cartas/ICAO/`. O índice se refaz sozinho. O arquivo ainda fica no histórico do Git; para apagar de vez é preciso reescrever o histórico.

Cada carta mantém os direitos do seu autor, informados no `.json` ao lado do PDF. O repositório não concede licença sobre elas.

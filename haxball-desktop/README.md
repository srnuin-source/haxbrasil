# HaxBall Desktop

Cliente desktop (Electron) que roda o HaxBall oficial (https://www.haxball.com/play) numa única janela.

## Rodar
    npm install
    npm start

## Gerar o .exe (no Windows)
    npm run dist
Saída em `dist/`: instalador NSIS e versão portátil.
Alternativa: suba o projeto no GitHub e o workflow `.github/workflows/build.yml` gera os .exe.

## Estrutura
- `src/main/main.js` janela, layout, modos de tela, métricas, IPC
- `src/main/game-preload.js` injetado em todos os frames do jogo (stretch, limitador de FPS, volume, HUD)
- `src/main/store.js` configurações (gravação atômica + backup)
- `src/main/updater.js` atualização (ativar definindo `build.publish` no package.json)
- `src/renderer/` interface (início, menu, painel gerado a partir de um schema)
- `test/` testes (`npm test`)

## Limites
- A simulação do HaxBall roda a 60 Hz fixos; o limite de FPS controla só a renderização.
- Volume: controle geral (não separa efeitos).
- V-Sync e FPS "ilimitado" são flags do Chromium: exigem reiniciar.
- O HaxBall é carregado do site oficial como está; nada dele é reimplementado.

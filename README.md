# Popmundo Utils

Userscript modular para Tampermonkey com utilitários isolados para o jogo Popmundo.

## Instalação (Tampermonkey)

- Arquivo compilado: [`popmundo-utils.user.js`](popmundo-utils.user.js)
- Atualização automática configurada via `@updateURL` / `@downloadURL` apontando para a branch `main`.

## Módulos incluídos

- **Banda - Capturador de shows** (`src/modules/banda-capturador-shows.js`)
- **Banda - Manutenção da banda** (`src/modules/banda-manutencao.js`)
- **Char - Assistente de viagem** (`src/modules/char-assistente-viagem.js`)
- **Char - Coletor de autógrafos** (`src/modules/char-coletor-autografos.js`)
- **Char - Controle do Blog** (`src/modules/char-controle-blog.js`)
- **Char - Interação** (`src/modules/char-interacao.js`)
- **Char - Itens trade** (`src/modules/char-itens-trade.js`)
- **Char - Joystick de Mapas** (`src/modules/char-joystick-mapas.js`)
- **Cia - Manutenção da companhia** (`src/modules/cia-manutencao.js`)
- **Quests & Conquistas (Guias)** (`src/background/telegram-quests.js`)
- **YouTube Mini Player** (`src/background/youtube-mini-player.js`)

## Desenvolvimento e Build

```powershell
npm install
npm run build   # gera dist/popmundo-utils.user.js e atualiza popmundo-utils.user.js
npm run watch   # recompila automaticamente ao editar src/
npm run serve   # servidor local em http://127.0.0.1:4173/popmundo-utils.user.js
```

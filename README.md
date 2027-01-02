# Popmundo Utils

Userscript modular para Tampermonkey com utilitários isolados para o jogo Popmundo.

## Instalação (Tampermonkey)

![Downloads Totais](https://img.shields.io/github/downloads/arcilioguimaraes/popmundo-utils/total?label=Downloads%20Totais)
![Downloads Última Versão](https://img.shields.io/github/downloads/arcilioguimaraes/popmundo-utils/latest/total?label=%C3%9Altima%20Vers%C3%A3o)

- **Script Base:** [Instalar `popmundo-utils.user.js`](https://github.com/arcilioguimaraes/popmundo-utils/releases/latest/download/popmundo-utils.user.js)
- **Complementos:** [Instalar `popmundo-utils-complementos.user.js`](https://github.com/arcilioguimaraes/popmundo-utils/releases/latest/download/popmundo-utils-complementos.user.js)
- Verificação de versão via `@updateURL` (branch `main`) e download contabilizado via `@downloadURL` (GitHub Releases).

### Contagem de downloads por versão

- Aba [Releases](https://github.com/arcilioguimaraes/popmundo-utils/releases) ou consulta via API:
  `https://api.github.com/repos/arcilioguimaraes/popmundo-utils/releases` (campo `download_count` em cada asset `.user.js`).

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

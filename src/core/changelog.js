export const STORAGE_KEY_ULTIMA_VERSAO_BASICO = 'popmundo_utils_ultima_versao_vista_v1';
export const STORAGE_KEY_ULTIMA_VERSAO_COMP = 'popmundo_utils_comp_ultima_versao_vista_v1';

const CHAVES_USO_PREVIO_UTILS = [
    'pm_utils_idioma_v1',
    'pm_utils_visual_jogo_v1',
    'pm_utils_tema_v1',
    'popmundo_utils_painel_min_v1',
    'popmundo_utils_painel_pos_v1',
    'popmundo_utils_modulo_ativo_v1',
    'popmundo_utils_monitor_cfg_v1',
    'popmundo_interacao_conta_chars_v1',
    'popmundo_tg_quests_v1'
];

export const CHANGELOG_RELEASES = [
    {
        version: '1.7.155',
        date: '2027-01-02',
        entries: [
            {
                scope: 'base',
                modulePt: 'Monitor & Resumo',
                moduleEn: 'Monitor & Overview',
                pt: 'Corrigido bug ao fazer login e entrar na tela "Escolher personagem" (ChooseCharacter), onde requisições automáticas em segundo plano sem personagem ativo faziam o Popmundo exibir "Você foi desconectado do jogo.": agora nenhuma busca de calendário, cônjuge ou visão geral dispara nas telas de Login e ChooseCharacter.',
                en: 'Fixed "You have been logged out" session alert when landing on the Choose Character screen after login by blocking background calendar, spouse, and overview requests until a character is active.'
            },
            {
                scope: 'complementos',
                modulePt: 'Banda - Manutenção da banda',
                moduleEn: 'Band - Band maintenance',
                pt: 'Bloqueada a coleta automática em segundo plano nas telas de Login e ChooseCharacter antes de selecionar um personagem.',
                en: 'Blocked automatic background band lookup on Login and ChooseCharacter screens before a character is selected.'
            }
        ]
    },
    {
        version: '1.7.154',
        date: '2027-01-02',
        entries: [
            {
                scope: 'base',
                modulePt: 'Monitor',
                moduleEn: 'Monitor',
                pt: 'Corrigida a identificação da última BH em personagens que mantêm músicas antigas ou à venda em "Músicas novas prontas para o lançamento": o Monitor agora compara todas as BHs encontradas pela data real de composição ("Escrita em") e prioriza músicas novas não anunciadas e "Músicas conhecidas", garantindo que uma BH mais recente não seja mascarada por uma antiga.',
                en: 'Fixed latest BH detection for characters with older or for-sale songs sitting in "New songs ready for release": Monitor now compares authored BHs by composition date ("Written on") and prioritizes regular new songs and "Known songs" so a recent BH is never masked by an older unreleased/for-sale one.'
            },
            {
                scope: 'complementos',
                modulePt: 'Char - Interação',
                moduleEn: 'Char - Interaction',
                pt: 'Caixa "Somente por telefone" (minimizável e expansível) adicionada com opção para usar no Iniciar, seleção independente de personagens com "Selecionar todos" / "Desmarcar todos" e botão "Ligar nos chars marcados" (não muda de local e tenta na ordem 1ª Ligar para papear ▸ 2ª Fofocar ao telefone ▸ 3ª Passar trote), além de "Selecionar todos" / "Desmarcar todos" em "Todos os chars".',
                en: 'Collapsible "Phone only" section added with Start-button toggle, independent character checklist with "Select all" / "Unselect all", and "Call on checked chars" button (no location moves; strictly tries 1st Chat by phone ▸ 2nd Gossip on the phone ▸ 3rd Prank call), plus "Select all" / "Unselect all" in "All chars".'
            }
        ]
    },
    {
        version: '1.7.153',
        date: '2027-01-02',
        entries: [
            {
                scope: 'base',
                modulePt: 'Spotify Player',
                moduleEn: 'Spotify Player',
                pt: 'Tela de conexão do Spotify Player atualizada com botão para copiar de uma vez as Redirect URIs de todos os servidores do Popmundo (73, 74, 75, 76 e www) e redirecionamento automático de volta ao servidor de origem após autenticar quando necessário.',
                en: 'Updated Spotify Player setup screen with one-click copy for all Popmundo server Redirect URIs (73, 74, 75, 76, and www) and automatic post-login redirect back to the originating server when needed.'
            }
        ]
    },
    {
        version: '1.7.152',
        date: '2027-01-02',
        entries: [
            {
                scope: 'complementos',
                modulePt: 'Char - Uso de Itens & Char - Interação',
                moduleEn: 'Char - Item Use & Char - Interaction',
                pt: 'Corrigido erro em contas com muitos personagens onde o Uso de Itens exibia "Não foi possível localizar a página de itens" ao trocar para os próximos chars (caindo na página Bem-Vindo ou /Character/Items sem ID): agora navega direto para /Character/Items do char ativo, ignora IDs antigos da URL anterior, limpa avisos de mensagens não lidas em PT/EN ("1 nova mensagem", "1 mensagem não lida", etc.) e suporta seleção via página ChooseCharacter.',
                en: 'Fixed multi-character Item Use skipping characters after switching onto Welcome page or /Character/Items without an ID: navigates directly to the active character\'s /Character/Items, ignores stale previous-character URL IDs, strips both PT and EN unread message suffixes from character names, and supports ChooseCharacter selection fallback for large accounts.'
            }
        ]
    },
    {
        version: '1.7.151',
        date: '2027-01-02',
        entries: [
            {
                scope: 'complementos',
                modulePt: 'Banda - Manutenção da banda',
                moduleEn: 'Band - Band maintenance',
                pt: 'Corrigida a leitura do percentual de Power Boost para extrair o valor real de drawProgressBar / .sortkey / barra de progresso sem confundir atributos CSS width: 100% de contêineres da página com 100% de Power Boost (exibindo 0% corretamente quando zerado).',
                en: 'Fixed Power Boost percentage extraction to accurately read drawProgressBar / .sortkey / progress bar values without mistaking layout container width: 100% styles for 100% Power Boost (correctly showing 0% when empty).'
            }
        ]
    },
    {
        version: '1.7.150',
        date: '2027-01-02',
        entries: [
            {
                scope: 'base',
                modulePt: 'Spotify Player',
                moduleEn: 'Spotify Player',
                pt: 'Corrigida a repetição quando o Spotify bloqueia o controle nativo ("Restriction violated" / Smart Shuffle / Rádio / Autoplay): o botão agora tenta os modos nativos primeiro e, se o Spotify restringir, ativa automaticamente a repetição da faixa atual pelo próprio player (ícone 🔁1), mantendo a música em loop mesmo trocando de página no Popmundo.',
                en: 'Fixed repeat when Spotify restricts native control ("Restriction violated" / Smart Shuffle / Radio / Autoplay): the button tries native modes first and, if Spotify blocks all of them, automatically enables player-side single-track repeat (🔁1 icon), keeping the song looping across Popmundo page loads.'
            }
        ]
    },
    {
        version: '1.7.149',
        date: '2027-01-02',
        entries: [
            {
                scope: 'base',
                modulePt: 'Spotify Player',
                moduleEn: 'Spotify Player',
                pt: 'Corrigido o erro "Player command failed: Restriction violated" ao ativar a repetição no Spotify Player: respeita as restrições do player (disallows), alterna automaticamente para repetição de faixa ("track") quando a repetição de playlist ("context") não é permitida, envia corpo vazio em comandos PUT/POST sem payload e exibe mensagem explicativa quando o Spotify bloqueia o recurso.',
                en: 'Fixed "Player command failed: Restriction violated" when toggling repeat in Spotify Player: respects player disallows flags, automatically falls back to single-track repeat ("track") when context repeat is restricted, uses empty body on query-only PUT/POST player commands, and displays a clear localized notice when Spotify restricts the action.'
            }
        ]
    },
    {
        version: '1.7.148',
        date: '2027-01-02',
        entries: [
            {
                scope: 'base',
                modulePt: 'Configurações & Créditos',
                moduleEn: 'Settings & Credits',
                pt: 'A seção "Temas do Script" nas Configurações agora inicia recolhida (expande ao clicar) e foi adicionado o botão "Créditos" abaixo de "Novidades e versões" abrindo uma janela de agradecimentos com os colaboradores em ordem alfabética.',
                en: 'The "Script Themes" section in Settings now opens collapsed (expands on click) and a "Credits" button was added below "Updates & changelog" opening an acknowledgments window listing contributors in alphabetical order.'
            }
        ]
    },
    {
        version: '1.7.147',
        date: '2027-01-02',
        entries: [
            {
                scope: 'base',
                modulePt: 'Guias (Quests & Conquistas)',
                moduleEn: 'Guides (Quests & Achievements)',
                pt: 'Corrigida a persistência das conquistas e progressos entre subdomínios do Popmundo (ex: 74/75/www.popmundo.com) e múltiplas abas usando armazenamento conjunto Tampermonkey + localStorage com mesclagem inicial e gravação segura, além de parsing mais flexível da tabela de Conquistas.',
                en: 'Fixed persistence of achievements and quest progress across Popmundo subdomains (e.g. 74/75/www.popmundo.com) and multiple tabs using dual Tampermonkey + localStorage storage with one-time union migration and safe atomic writes, plus more flexible Achievements table parsing.'
            }
        ]
    },
    {
        version: '1.7.146',
        date: '2027-01-02',
        entries: [
            {
                scope: 'ambos',
                modulePt: 'Atualização & Releases',
                moduleEn: 'Updates & Releases',
                pt: 'Configurado @downloadURL dos dois scripts para baixar diretamente via GitHub Releases (permitindo contabilizar downloads e atualizações por versão com automação no GitHub Actions).',
                en: 'Configured @downloadURL on both userscripts to serve via GitHub Releases (enabling accurate per-version download & update tracking via GitHub Actions).'
            }
        ]
    },
    {
        version: '1.7.145',
        date: '2027-01-02',
        entries: [
            {
                scope: 'complementos',
                modulePt: 'Char - Convidador de Casamentos',
                moduleEn: 'Char - Wedding Inviter',
                pt: 'Identifica a(o) noiva(o) corretamente pelo Tribunal de Justiça ("Pessoas com quem você pode se casar") e pela Árvore/Família, exibe balão específico avisando quando o casamento ainda não está marcado (com atalho para Questões de casamento) e evita requisições indevidas em locais sem casamento.',
                en: 'Accurately identifies your fiancé(e) from the Courthouse ("People you can marry") and Family page, shows a dedicated notice balloon when the wedding is not scheduled yet (with shortcut link), and avoids invalid requests on non-courthouse venues.'
            }
        ]
    },
    {
        version: '1.7.144',
        date: '2027-01-02',
        entries: [
            {
                scope: 'complementos',
                modulePt: 'Char - Coletor de autógrafos',
                moduleEn: 'Char - Autograph collector',
                pt: 'Adicionadas todas as melhorias ao Coletor de autógrafos: confirmação rápida pela notificação do jogo (reduzindo idas extras ao Diário), barra de progresso e selos dos 5 marcos de conquista (com chave corrigida por personagem e fallback na aba Conquistas), meta automática na sessão ou parada ao desbloquear conquista, status em tempo real de cooldown por livro, contador de chars bloqueados e notificações via Telegram.',
                en: 'Enhanced Autograph collector with fast confirmation via game notifications (fewer extra Diary fetches), achievement milestone progress bar & 5 milestone badges (with per-character key fix and Achievements page fallback), session goal / stop-on-achievement controls, live book cooldown status, blocked character count, and Telegram notifications.'
            }
        ]
    },
    {
        version: '1.7.143',
        date: '2027-01-02',
        entries: [
            {
                scope: 'complementos',
                modulePt: 'Char - Assistente de viagem',
                moduleEn: 'Char - Travel assistant',
                pt: 'Ao marcar voo padrão, lê o dia e horário atual da cidade no topo do jogo, exibe a hora atual da cidade, bloqueia os horários que já passaram na data selecionada e seleciona automaticamente o próximo horário disponível.',
                en: 'When booking a regular flight, reads the current city date and clock from the top bar, displays current city time, disables flight times that have already passed for the selected date, and auto-selects the next available slot.'
            }
        ]
    },
    {
        version: '1.7.142',
        date: '2027-01-02',
        entries: [
            {
                scope: 'complementos',
                modulePt: 'Char - Assistente de viagem',
                moduleEn: 'Char - Travel assistant',
                pt: 'Detecta automaticamente personagens do The Great Heist (TGH) via campo "Jogo: The Great Heist" ou menu superior e adapta as opções do Jato VIP para as 5 opções do TGH ("Trazer junto os membros da gangue...", sem opção de groupies), mantendo a opção de membros da gangue bloqueada quando o personagem não fizer parte de uma banda/gangue.',
                en: 'Automatically detects The Great Heist (TGH) characters via "Game: The Great Heist" or the top menu and adapts VIP Jet options to the 5 TGH options ("Bring along gang members...", without groupies), keeping the gang members option disabled when the character is not in a band/gang.'
            }
        ]
    },
    {
        version: '1.7.141',
        date: '2027-01-02',
        entries: [
            {
                scope: 'complementos',
                modulePt: 'Char - Assistente de viagem',
                moduleEn: 'Char - Travel assistant',
                pt: 'As opções de Jato VIP "Trazer junto os membros da banda..." e "Convidar groupies/passar tempo conversando com fãs" agora ficam automaticamente bloqueadas quando o personagem não faz parte de uma banda (ou quando estiverem desabilitadas na página do Jato VIP).',
                en: 'VIP Jet options "Bring along band members..." and "Invite groupies / spend time chatting with fans" are now automatically disabled when the character is not in a band (or when disabled on the VIP Jet page).'
            }
        ]
    },
    {
        version: '1.7.140',
        date: '2027-01-02',
        entries: [
            {
                scope: 'ambos',
                modulePt: 'Temas & Power Boost',
                moduleEn: 'Themes & Power Boost',
                pt: 'Corrigido o contraste de texto e fundo nas opções internas (<option>) de caixas de seleção (<select>) em todos os temas (claros, escuros e Padrão), incluindo a seleção de Power Boost.',
                en: 'Fixed text and background contrast on dropdown (<select> <option>) lists across all themes (light, dark, and Default), including the Power Boost selector.'
            }
        ]
    },
    {
        version: '1.7.139',
        date: '2027-01-02',
        entries: [
            {
                scope: 'complementos',
                modulePt: 'Banda - Manutenção da banda',
                moduleEn: 'Band - Band maintenance',
                pt: 'Ao abrir a janela de "Gerenciar fundos da banda" ou de "Power boost do artista", a outra janela fecha automaticamente caso esteja aberta, evitando sobreposição na tela.',
                en: 'Opening either the "Manage band funds" or "Artist power boost" modal now automatically closes the other one if open, avoiding overlapping windows.'
            }
        ]
    },
    {
        version: '1.7.138',
        date: '2027-01-01',
        entries: [
            {
                scope: 'complementos',
                modulePt: 'Banda - Manutenção da banda',
                moduleEn: 'Band - Band maintenance',
                pt: 'Adicionado o campo Power Boost (%) no painel da banda e uma janela própria ao clicar nele para escolher o tipo de boost (ex.: ambição ou repertório) e ativar via botão "Usar power boost!" em segundo plano.',
                en: 'Added the Power Boost (%) card to the band panel and a dedicated modal window on click to select the boost type (e.g. ambition or repertoire) and trigger "Release power boost!" in the background.'
            }
        ]
    },
    {
        version: '1.7.137',
        date: '2027-01-01',
        entries: [
            {
                scope: 'complementos',
                modulePt: 'Banda - Manutenção da banda',
                moduleEn: 'Band - Band maintenance',
                pt: 'Ao visualizar o perfil de outro personagem, o módulo agora consulta o próprio personagem logado (/World/Popmundo.aspx/Character) para exibir e operar corretamente as informações da sua banda.',
                en: 'When viewing another character\'s profile, the module now resolves your own logged-in character (/World/Popmundo.aspx/Character) to display and manage your own band\'s data.'
            }
        ]
    },
    {
        version: '1.7.136',
        date: '2027-01-01',
        entries: [
            {
                scope: 'complementos',
                modulePt: 'Banda - Manutenção da banda',
                moduleEn: 'Band - Band maintenance',
                pt: 'Corrigida a detecção do ID da banda ao abrir detalhes de um show (/Artist/PerformanceDetails/...), evitando confundir o ID do show com o ID do artista e eliminando o erro "Não há nenhum artista com a id ...".',
                en: 'Fixed band ID detection on show details pages (/Artist/PerformanceDetails/...), preventing show IDs from being mistaken for artist IDs and eliminating the "No artist with id ..." error.'
            }
        ]
    },
    {
        version: '1.7.135',
        date: '2027-01-01',
        entries: [
            {
                scope: 'complementos',
                modulePt: 'Banda - Capturador de shows',
                moduleEn: 'Band - Show capture',
                pt: 'Corrigida a coleta de "Preço do ingresso" (buscando em todas as caixas da página, não só na primeira) e de "Resenha do setlist" (também por rótulo da linha na tabela além do bloco padrão).',
                en: 'Fixed extraction of "Ticket price" (scanning all boxes on the page instead of only the first) and "Setlist review" (matching table row label in addition to the default container).'
            }
        ]
    },
    {
        version: '1.7.134',
        date: '2027-01-01',
        entries: [
            {
                scope: 'complementos',
                modulePt: 'Banda - Capturador de shows',
                moduleEn: 'Band - Show capture',
                pt: 'Removido o painel de Conquistas de Turnê do módulo, renomeado "Captura aprofundada" para "Captura recente" e adicionado o botão "Visualizar Capturas" que abre uma janela central com a tabela filtrável de todos os shows capturados e botão "Exportar CSV".',
                en: 'Removed the Tour Achievements panel from the module, renamed "Range capture" to "Recent capture", and added a "View Captures" button opening a centered searchable table modal of all captured shows with an "Export CSV" button.'
            }
        ]
    },
    {
        version: '1.7.133',
        date: '2027-01-01',
        entries: [
            {
                scope: 'basico',
                modulePt: 'Monitor',
                moduleEn: 'Monitor',
                pt: 'Nova opção nas Configurações do Monitor para escolher onde exibir os avisos consolidados de aniversário: Somente na página do personagem, Página do personagem e Monitor, ou Somente no Monitor.',
                en: 'Added a setting in Monitor Settings to choose where consolidated birthday banners are displayed: Character page only, Character page and Monitor, or Monitor only.'
            }
        ]
    },
    {
        version: '1.7.132',
        date: '2027-01-01',
        entries: [
            {
                scope: 'basico',
                modulePt: 'Janela Principal',
                moduleEn: 'Main Launcher',
                pt: 'Botões Spotify e YouTube alinhados lado a lado (50% / 50%) na mesma linha logo abaixo do Monitor.',
                en: 'Placed Spotify and YouTube buttons side by side (50% / 50%) on the same row directly below Monitor.'
            }
        ]
    },
    {
        version: '1.7.131',
        date: '2027-01-01',
        entries: [
            {
                scope: 'basico',
                modulePt: 'YouTube Player & Mini Player',
                moduleEn: 'YouTube Player & Mini Player',
                pt: 'Trocado o modo Pop-out pela reprodução totalmente embutida na própria aba do Popmundo dentro do painel do YouTube, com botão 📺 para mostrar/ocultar a tela do vídeo, troca de abas sem interromper o vídeo e retomada automática do segundo exato ao mudar de página.',
                en: 'Replaced Pop-out mode with full in-tab playback inside the YouTube panel, including a 📺 show/hide video toggle, seamless tab switching without interrupting the active video, and auto-resume from the exact timestamp across page loads.'
            }
        ]
    },
    {
        version: '1.7.130',
        date: '2027-01-01',
        entries: [
            {
                scope: 'basico',
                modulePt: 'YouTube Player & Mini Player',
                moduleEn: 'YouTube Player & Mini Player',
                pt: 'Adicionado botão com ícone do YouTube abaixo do Spotify para abrir o novo YouTube Player completo: busca de vídeos/músicas, playlists locais, importação de playlists públicas por URL, Aleatório/Repetir (🔁 / 🔁1) e Modo Pop-out em janela separada sem cortar a música ao navegar no Popmundo — mantendo a interceptação de links com botão ▶ no jogo.',
                en: 'Added a YouTube icon button below Spotify to open the new full YouTube Player: search videos/songs, local playlists, public playlist URL import, Shuffle/Repeat (🔁 / 🔁1), and continuous Pop-out window mode that does not interrupt playback across Popmundo page loads — while keeping ▶ link interception in-game.'
            }
        ]
    },
    {
        version: '1.7.129',
        date: '2027-01-01',
        entries: [
            {
                scope: 'basico',
                modulePt: 'Spotify Player',
                moduleEn: 'Spotify Player',
                pt: 'Corrigido o contraste dos botões minimizar (−) e fechar (×) do Spotify Player para ficarem visíveis em todos os temas (claros e escuros).',
                en: 'Fixed contrast on the Spotify Player minimize (−) and close (×) header buttons so they remain legible across all light and dark themes.'
            }
        ]
    },
    {
        version: '1.7.128',
        date: '2027-01-01',
        entries: [
            {
                scope: 'basico',
                modulePt: 'Spotify Player',
                moduleEn: 'Spotify Player',
                pt: 'Novo botão com ícone do Spotify abaixo do Monitor para abrir o player integrado (OAuth PKCE + Spotify Connect): controle Play/Pause/Repetir playlist ou música (🔁 / 🔁1), criar e editar playlists, adicionar/remover faixas e escolher dispositivos sem cortar a música ao navegar no jogo.',
                en: 'New Spotify icon button below Monitor to open the integrated Spotify player (OAuth PKCE + Spotify Connect): Play/Pause/Repeat playlist or single track (🔁 / 🔁1), create/edit playlists, add/remove tracks, and switch devices without interrupting playback across page loads.'
            }
        ]
    },
    {
        version: '1.7.127',
        date: '2027-01-01',
        entries: [
            {
                scope: 'basico',
                modulePt: 'Monitor',
                moduleEn: 'Monitor',
                pt: 'Notificações de alertas de personagens no Telegram agora são registradas por dia e enviadas no máximo 1 vez por dia por alerta (sem repetir aniversário de cônjuge/noivo(a) ou avisos a cada verificação).',
                en: 'Character alert Telegram notifications are now tracked per day and sent at most once per day per alert (no longer repeating spouse/fiancé(e) birthdays or alerts on every scan).'
            }
        ]
    },
    {
        version: '1.7.126',
        date: '2027-01-01',
        entries: [
            {
                scope: 'basico',
                modulePt: 'Monitor',
                moduleEn: 'Monitor',
                pt: 'A auto-varredura não roda mais na tela de login nem logo ao entrar: após escolher um personagem, exibe uma barra dando opção de executar agora ou adiar/agendar entre 5 e 30 minutos (executando automaticamente após o tempo escolhido).',
                en: 'Auto-scan no longer runs on the login screen or immediately on entry: after selecting a character, shows an in-page banner to run now or defer/schedule for 5–30 minutes (executing automatically once that time elapses).'
            }
        ]
    },
    {
        version: '1.7.125',
        date: '2026-12-31',
        entries: [
            {
                scope: 'ambos',
                modulePt: 'Novidades & Atualizações',
                moduleEn: 'Updates & Changelog',
                pt: 'Nova janela automática de novidades exibida no primeiro acesso após atualizar o Popmundo Utils ou os Complementos no Tampermonkey, listando tudo desde a última versão instalada.',
                en: 'New automatic What\'s New window shown on the first page load after updating Popmundo Utils or Add-ons in Tampermonkey, listing all changes since your last installed version.'
            },
            {
                scope: 'basico',
                modulePt: 'Configurações',
                moduleEn: 'Settings',
                pt: 'Adicionado botão "Ver novidades e histórico" nas Configurações para consultar as versões anteriores quando quiser.',
                en: 'Added a "View changelog & history" button in Settings to inspect previous releases anytime.'
            }
        ]
    },
    {
        version: '1.7.124',
        date: '2026-12-31',
        entries: [
            {
                scope: 'basico',
                modulePt: 'Monitor',
                moduleEn: 'Monitor',
                pt: 'Removida a duplicação no Telegram entre o alerta do personagem e a seção "Hoje" para aniversário de cônjuge/noivo(a), e cada aniversário no mesmo dia agora aparece em sua própria linha em "Em breve no Calendário".',
                en: 'Removed duplicate spouse/fiancé(e) birthday lines between character alerts and the "Today" section on Telegram, and split multiple birthdays on the same day into separate lines under "Upcoming on Calendar".'
            }
        ]
    },
    {
        version: '1.7.123',
        date: '2026-12-31',
        entries: [
            {
                scope: 'complementos',
                modulePt: 'Char - Interação',
                moduleEn: 'Char - Interaction',
                pt: 'Ao concluir "Todos os chars" e voltar ao personagem inicial, fecha o módulo automaticamente, redireciona para a página inicial do personagem e agrupa todas as notificações verdes em uma única barra.',
                en: 'After finishing "All chars" and returning to the initial character, automatically closes the module, redirects to the character home page, and groups all green notifications into a single bar.'
            }
        ]
    },
    {
        version: '1.7.122',
        date: '2026-12-31',
        entries: [
            {
                scope: 'complementos',
                modulePt: 'Char - Interação',
                moduleEn: 'Char - Interaction',
                pt: 'Verificação real da troca de personagem com fallback por iframe oculto e leitura completa dos contatos na página de Relacionamentos.',
                en: 'Verified actual character switches with hidden iframe fallback and full contact extraction from Relationships tables.'
            }
        ]
    },
    {
        version: '1.7.121',
        date: '2026-12-31',
        entries: [
            {
                scope: 'complementos',
                modulePt: 'Char - Interação',
                moduleEn: 'Char - Interaction',
                pt: 'Corrigido o carregamento dos personagens da conta no balão "Todos os chars" (suporte à página de seleção, botão de imagem e fallback por iframe como em Guias).',
                en: 'Fixed account character loading in the "All chars" accordion (character selection page, ImageButton submit, and iframe fallback matching Guides).'
            }
        ]
    },
    {
        version: '1.7.120',
        date: '2026-12-31',
        entries: [
            {
                scope: 'complementos',
                modulePt: 'Char - Interação',
                moduleEn: 'Char - Interaction',
                pt: 'Adicionado balão "Todos os chars" para interagir sequencialmente em vários personagens da conta, com banner de progresso no topo e retorno ao personagem inicial.',
                en: 'Added "All chars" section to run interactions across multiple account characters sequentially, with a top progress banner and automatic return to the initial character.'
            }
        ]
    },
    {
        version: '1.7.119',
        date: '2026-12-31',
        entries: [
            {
                scope: 'basico',
                modulePt: 'Monitor',
                moduleEn: 'Monitor',
                pt: 'Adicionado atraso inicial de 10s na auto-varredura e banner visível no topo avisando quando a varredura está em andamento.',
                en: 'Added a 10s initial delay for scheduled auto-scans and a visible top banner while scanning is in progress.'
            }
        ]
    },
    {
        version: '1.7.118',
        date: '2026-12-31',
        entries: [
            {
                scope: 'basico',
                modulePt: 'Configurações & Guias',
                moduleEn: 'Settings & Guides',
                pt: 'Dados e conquistas do módulo Guias integrados ao Backup Global em Configurações.',
                en: 'Guides progress and achievements data integrated into Global Backup in Settings.'
            },
            {
                scope: 'basico',
                modulePt: 'Monitor',
                moduleEn: 'Monitor',
                pt: 'Envio diário único dos alertas do Calendário no Telegram (-2d, -1d e no próprio dia) e distinção correta entre Cônjuge e Noivo(a).',
                en: 'Once-daily Telegram Calendar alerts (-2d, -1d, and day-of) and accurate Spouse vs. Fiancé(e) distinction.'
            }
        ]
    }
];

export function compararVersoesSemver(a, b) {
    const pa = String(a || '').replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0);
    const pb = String(b || '').replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0);
    const len = Math.max(pa.length, pb.length, 3);
    for (let i = 0; i < len; i++) {
        const va = pa[i] || 0;
        const vb = pb[i] || 0;
        if (va > vb) return 1;
        if (va < vb) return -1;
    }
    return 0;
}

function chaveVersaoPorPacote(pacote) {
    return pacote === 'complementos' ? STORAGE_KEY_ULTIMA_VERSAO_COMP : STORAGE_KEY_ULTIMA_VERSAO_BASICO;
}

function lerChavePersistente(chave) {
    if (typeof GM_getValue === 'function') {
        try {
            const v = GM_getValue(chave, null);
            if (v !== null && v !== undefined && String(v).trim() !== '') {
                return String(v).trim();
            }
        } catch (_) {}
    }
    try {
        if (typeof localStorage !== 'undefined') {
            const ls = localStorage.getItem(chave);
            if (ls !== null && ls !== undefined && String(ls).trim() !== '') {
                return String(ls).trim();
            }
        }
    } catch (_) {}
    return '';
}

function salvarChavePersistente(chave, valor) {
    const valStr = String(valor || '').trim();
    if (!valStr) return;
    if (typeof GM_setValue === 'function') {
        try {
            GM_setValue(chave, valStr);
        } catch (_) {}
    }
    try {
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem(chave, valStr);
        }
    } catch (_) {}
}

export function lerUltimaVersaoVista(pacote) {
    return lerChavePersistente(chaveVersaoPorPacote(pacote));
}

export function salvarUltimaVersaoVista(pacote, versao) {
    salvarChavePersistente(chaveVersaoPorPacote(pacote), versao);
}

export function detectarUsoPrevioUtils() {
    for (const k of CHAVES_USO_PREVIO_UTILS) {
        if (lerChavePersistente(k)) return true;
    }
    return false;
}

export function verificarPendenciaAtualizacao(pacote, versaoAtual) {
    const atual = String(versaoAtual || '').trim();
    if (!atual) return { changed: false, fromVersion: '', toVersion: '' };

    const anterior = lerUltimaVersaoVista(pacote);
    if (!anterior) {
        if (detectarUsoPrevioUtils()) {
            return {
                changed: true,
                firstUpgradeNotice: true,
                fromVersion: '',
                toVersion: atual
            };
        }
        salvarUltimaVersaoVista(pacote, atual);
        return { changed: false, fromVersion: '', toVersion: atual };
    }

    const cmp = compararVersoesSemver(atual, anterior);
    if (cmp > 0) {
        return {
            changed: true,
            firstUpgradeNotice: false,
            fromVersion: anterior,
            toVersion: atual
        };
    }

    if (cmp < 0) {
        salvarUltimaVersaoVista(pacote, atual);
    }
    return { changed: false, fromVersion: anterior, toVersion: atual };
}

function itemPertenceAoIntervalo(ver, pend) {
    if (!pend || !pend.toVersion) return false;
    if (pend.firstUpgradeNotice || !pend.fromVersion) {
        return compararVersoesSemver(ver, pend.toVersion) === 0;
    }
    return compararVersoesSemver(ver, pend.fromVersion) > 0 && compararVersoesSemver(ver, pend.toVersion) <= 0;
}

export function filtrarNotasAtualizacao(pendencias = {}, opcoes = {}) {
    const mostrarTudo = Boolean(opcoes.mostrarTudo);
    const pBasico = pendencias?.basico || null;
    const pComp = pendencias?.complementos || null;
    const saida = [];

    CHANGELOG_RELEASES.forEach(rel => {
        const ver = rel.version;
        const itensFiltrados = [];

        (rel.entries || []).forEach(entry => {
            if (mostrarTudo) {
                itensFiltrados.push(entry);
                return;
            }
            const scope = entry.scope || 'ambos';
            const matchBasico = (scope === 'basico' || scope === 'ambos') && itemPertenceAoIntervalo(ver, pBasico);
            const matchComp = (scope === 'complementos' || scope === 'ambos') && itemPertenceAoIntervalo(ver, pComp);
            if (matchBasico || matchComp) {
                itensFiltrados.push(entry);
            }
        });

        if (itensFiltrados.length > 0) {
            saida.push({
                version: rel.version,
                date: rel.date || '',
                entries: itensFiltrados
            });
        }
    });

    return saida;
}

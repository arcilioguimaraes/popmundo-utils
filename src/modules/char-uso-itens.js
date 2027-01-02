import { criarJanelaModuloDireita } from '../core/window.js';
import { ehIngles, tUtils } from '../core/i18n.js';

export function criarModuloCharUsoItens() {
    const ID_JANELA_MODULO = 'popmundo-modulo-char-uso-itens';
    const ITEMS_PAGE_BASE = '/World/Popmundo.aspx/Character/Items/';
    const DELAY_MS = 350;
    const SWITCH_DELAY_MS = 550;
    const AFTER_RELOAD_MS = 300;
    const MOBILE_MENU_WAIT_MS = 450;
    const MAX_RETRIES = 2;

    const K_STATE = 'ppm_char_item_auto_state_v5';
    const K_MODES = 'ppm_char_item_auto_modes_v5';
    const K_CHARACTERS = 'ppm_char_item_auto_characters_v5';
    const K_CUSTOM_ITEMS = 'ppm_char_item_auto_custom_items_v1';
    const K_LAST_RUN_AT = 'ppm_char_item_auto_last_run_at_v1';
    const K_ORIGIN_CHAR = 'ppm_char_item_auto_origin_char_v1';
    const COOLDOWN_24H_MS = 24 * 60 * 60 * 1000;
    const SS_CLICKED = 'ppm_char_item_auto_clicked_v5';
    const ID_MODAL_CONFIRMAR = 'ppm-item-confirm-modal';

    const STYLE = {
        cardBg: '#1e2330',
        border: '1px solid #2f364a',
        font: '"Segoe UI",system-ui,-apple-system,Arial,sans-serif',
        btnStart: 'linear-gradient(135deg,#2d8a68,#226f53)',
        btnStop: 'linear-gradient(135deg,#c94a5a,#a63544)',
        btnSecondary: 'linear-gradient(135deg,#4b5d7a,#3a4962)',
        text: '#f1f5f9',
        subtext: '#94a3b8',
        warningBg: 'rgba(180,83,9,0.16)',
        warningBorder: '1px solid rgba(245,158,11,0.45)',
        warningText: '#fcd34d'
    };

    const hasGM =
        typeof GM_setValue === 'function' &&
        typeof GM_getValue === 'function' &&
        typeof GM_deleteValue === 'function';

    const store = {
        get(key, fallback) {
            if (hasGM) {
                return GM_getValue(key, fallback);
            }
            try {
                const raw = localStorage.getItem(key);
                return raw === null ? fallback : JSON.parse(raw);
            } catch {
                return fallback;
            }
        },
        set(key, value) {
            if (hasGM) {
                return GM_setValue(key, value);
            }
            try {
                localStorage.setItem(key, JSON.stringify(value));
            } catch { /* ignore */ }
        },
        del(key) {
            if (hasGM) {
                return GM_deleteValue(key);
            }
            try {
                localStorage.removeItem(key);
            } catch { /* ignore */ }
        }
    };

    const I18N = {
        en: {
            panelTitle: 'Char - Item Auto-Use',
            language: 'Language',
            characters: 'Characters',
            savedCount: '{count} saved',
            charactersHelp: 'One per line: <b>Name</b> or <b>Name | Character ID</b>. You can also import directly from your account.',
            importAccount: 'IMPORT ACCOUNT',
            importedCount: '{count} character(s) imported.',
            importUnavailable: 'Account character dropdown not found on this page.',
            save: 'SAVE',
            ready: 'Ready.',
            addAtLeastOne: 'Add at least one character name.',
            charactersSaved: '{count} character(s) saved.',
            lineError: 'Line {line}: invalid entry',
            extra1Only: 'Extra 1 only',
            extra2Only: 'Extra 2 only',
            directoryDefault: 'Both unchecked = Directory and Custom mode.',
            optionalExplanation: 'Extra 1 and Extra 2 contain optional items. Enable one only when you want every item from that list to be used.',
            warning: 'Every item in the selected list will be used. Check the four lists carefully before starting.',
            directory: 'Directory',
            custom: 'Custom',
            emptyCustom: 'No custom items added yet.',
            extra1: 'Extra 1',
            extra2: 'Extra 2',
            listHint: 'Open a list below to inspect its items.',
            start: 'START',
            stop: 'STOP',
            stopped: 'Stopped.',
            starting: 'Starting...',
            noSavedCharacters: 'No saved characters. Add or import characters first.',
            unknownStep: 'Unknown step: {step}',
            maxRetries: '{message} Maximum retries reached. Skipping.',
            retry: '{message} Retry {current}/{max}...',
            dropdownNotReady: 'Character dropdown is not ready.',
            alreadyOn: 'Already on {name}.',
            ambiguousName: '"{name}" matches more than one account character: {matches}. Use the full name. Skipping.',
            characterNotFound: '"{name}" was not found in the account character dropdown. Skipping.',
            switchButtonNotReady: 'Character switch button is not ready.',
            switching: 'Switching to {name}...',
            switchFailed: 'Character switch failed for {name}.',
            switchMismatch: 'Active character still does not match {name}. Retrying...',
            onItemsPage: "On {name}'s Items page.",
            navigatingItems: "Navigating to {name}'s Items page...",
            itemsUrlNotFound: 'Could not determine the Items page URL for {name}. Skipping.',
            noMatchingItem: 'No matching item found for {name}. Moving on.',
            queueBuilt: 'Queue built for {name}: {count} item(s).',
            finishedCharacter: 'Finished {name}. Moving to the next character...',
            queuedMissing: 'Queued item is no longer on the page: "{item}". Removing it.',
            noUseButton: 'No Use button for "{item}". Removing it.',
            usingItem: 'Using "{item}" on {name}...',
            usedContinuing: 'Used "{item}". Continuing...',
            useRejectedContinuing: 'Could not use "{item}" ({reason}). Continuing...',
            finishedAll: 'Finished all characters. Stopped.',
            finishedAllReturned: 'Finished all characters and returned to {name}. Stopped.',
            returningOrigin: 'Returning to initial character: {name}...',
            originCharNotFound: 'Initial character not found to return ({name}). Stopped.',
            characterListUpdated: 'Character list updated. Restarting from the first character...',
            resumingStep: 'Resuming: {step}',
            resumingQueue: 'Resuming: {name} ({count} left)',
            resumingFor: 'Resuming: {step} for {name}',
            modeChanged: 'Mode changed. Rebuilding queue...',
            lastUsedTitle: 'Last run',
            neverUsed: 'Never used',
            elapsedLabel: 'Elapsed:',
            ready24h: '✓ Ready to use (+24h)',
            readyNeverUsed: '✓ Ready to use',
            wait24h: '⏳ Wait — {remaining} left for 24h',
            itemIncluded: 'Included',
            itemNotIncluded: 'Not included',
            confirmIncludeTitle: 'Add to Custom list',
            confirmIncludeMsg: 'Do you want to include "{item}" in the Custom list so it runs automatically?',
            confirmYes: 'Yes, include',
            confirmCancel: 'Cancel',
            removeCustomTitle: 'Remove "{item}" from Custom list'
        },
        ptBR: {
            panelTitle: 'Char - Uso de Itens',
            language: 'Idioma',
            characters: 'Personagens',
            savedCount: '{count} salvo(s)',
            charactersHelp: 'Um por linha: <b>Nome</b> ou <b>Nome | ID do personagem</b>. Você também pode importar da conta.',
            importAccount: 'IMPORTAR DA CONTA',
            importedCount: '{count} personagem(ns) importado(s).',
            importUnavailable: 'Seletor de personagens não encontrado nesta página.',
            save: 'SALVAR',
            ready: 'Pronto.',
            addAtLeastOne: 'Adicione pelo menos um personagem.',
            charactersSaved: '{count} personagem(ns) salvo(s).',
            lineError: 'Linha {line}: formato inválido',
            extra1Only: 'Somente Extra 1',
            extra2Only: 'Somente Extra 2',
            directoryDefault: 'Ambas desmarcadas = modo Diretório e Personalizado.',
            optionalExplanation: 'Extra 1 e Extra 2 contêm itens opcionais. Ative somente uma delas quando quiser usar todos os itens daquela lista.',
            warning: 'Todos os itens da lista selecionada serão usados. Confira as quatro listas com atenção antes de iniciar.',
            directory: 'Diretório',
            custom: 'Personalizado',
            emptyCustom: 'Nenhum item personalizado adicionado.',
            extra1: 'Extra 1',
            extra2: 'Extra 2',
            listHint: 'Abra uma lista abaixo para conferir os itens.',
            start: 'INICIAR',
            stop: 'PARAR',
            stopped: 'Parado.',
            starting: 'Iniciando...',
            noSavedCharacters: 'Nenhum personagem salvo. Adicione ou importe personagens primeiro.',
            unknownStep: 'Etapa desconhecida: {step}',
            maxRetries: '{message} Limite de tentativas atingido. Pulando.',
            retry: '{message} Tentativa {current}/{max}...',
            dropdownNotReady: 'A lista de personagens ainda não está pronta.',
            alreadyOn: 'Já está em {name}.',
            ambiguousName: '"{name}" corresponde a mais de um personagem da conta: {matches}. Use o nome completo. Pulando.',
            characterNotFound: '"{name}" não foi encontrado na lista de personagens da conta. Pulando.',
            switchButtonNotReady: 'O botão para trocar de personagem ainda não está pronto.',
            switching: 'Trocando para {name}...',
            switchFailed: 'Não foi possível trocar para {name}.',
            switchMismatch: 'O personagem ativo ainda não é {name}. Tentando novamente...',
            onItemsPage: 'Na página de itens de {name}.',
            navigatingItems: 'Indo para a página de itens de {name}...',
            itemsUrlNotFound: 'Não foi possível localizar a página de itens de {name}. Pulando.',
            noMatchingItem: 'Nenhum item correspondente encontrado para {name}. Continuando.',
            queueBuilt: 'Fila criada para {name}: {count} item(ns).',
            finishedCharacter: '{name} concluído. Indo para o próximo personagem...',
            queuedMissing: 'O item da fila não está mais na página: "{item}". Removendo.',
            noUseButton: 'Não há botão Usar para "{item}". Removendo.',
            usingItem: 'Usando "{item}" em {name}...',
            usedContinuing: '"{item}" usado. Continuando...',
            useRejectedContinuing: 'Não foi possível usar "{item}" ({reason}). Continuando...',
            finishedAll: 'Todos os personagens foram concluídos. Parado.',
            finishedAllReturned: 'Todos os personagens foram concluídos e retornou para {name}. Parado.',
            returningOrigin: 'Retornando ao personagem inicial: {name}...',
            originCharNotFound: 'Personagem inicial não encontrado para retornar ({name}). Parado.',
            characterListUpdated: 'Lista de personagens atualizada. Reiniciando pelo primeiro personagem...',
            resumingStep: 'Retomando: {step}',
            resumingQueue: 'Retomando: {name} ({count} restante(s))',
            resumingFor: 'Retomando: {step} para {name}',
            modeChanged: 'Modo alterado. Recriando a fila...',
            lastUsedTitle: 'Último uso do script',
            neverUsed: 'Nunca usado',
            elapsedLabel: 'Tempo decorrido:',
            ready24h: '✓ Já pode ser usado (+24h)',
            readyNeverUsed: '✓ Pronto para usar',
            wait24h: '⏳ Aguarde — faltam {remaining} para 24h',
            itemIncluded: 'Incluído',
            itemNotIncluded: 'Não incluso',
            confirmIncludeTitle: 'Incluir no Personalizado',
            confirmIncludeMsg: 'Deseja incluir "{item}" na lista Personalizado para ser usado automaticamente?',
            confirmYes: 'Sim, incluir',
            confirmCancel: 'Cancelar',
            removeCustomTitle: 'Remover "{item}" da lista Personalizado'
        }
    };

    const DIRECTORY = [
        'Accordion',
        'Acoustic Guitar',
        'Bagpipes',
        'Banjo',
        'Bass Guitar',
        'Bell',
        'Cello',
        'Chapman Stick',
        'Clarinet',
        'Contrabass',
        'Didgeridoo',
        'DJ Twin-Turntable System',
        'Dobro Guitar',
        'Drums',
        'Dulcimer',
        'Electric Guitar',
        'Flute',
        'Goblet Drum',
        'Harmonica',
        'Harp',
        'Harpsichord',
        'Keyboard',
        'Lute',
        'Mandolin',
        'Microphone',
        'Oboe',
        'Pan-Pipes',
        'Piano',
        'Saxophone',
        'Trombone',
        'Trumpet',
        'Tuba',
        'Ukulele',
        'Violin',
        'Xylophone',
        'Zither',
        'Lonely Life Travel Guide',
        'Haiku',
        "Rubik's Cube",
        'Book of Secrets',
        'Illuminati Puzzle Pyramid',
        'Teenage Diary',
        "Captain's Dancing Slippers",
        'Snowglobe of Kadath',
        'Pearls of Kobe',
        'Joke',
        'Sonnet',
        'Pom-poms',
        'Festival Beer Stein',
        'Festival Cassette Player',
        'Cuddly Christmas Elf',
        'Cuddly Grinch',
        'Cuddly Snowman',
        'Rubber Duck',
        'Cuddly Santa',
        'Golden quill',
        'Picture of Grandparents',
        'Popmundo Perpetual Watch',
        'Certified Festival Press Card',
        'T-Shirt (R.I.P. Melvin)'
    ];

    const EXTRA_1 = [
        'MelvinsNotes Study Guide',
        'Missing O',
        'Basic Make-up kit',
        'Favorite Sitcom (Seasons 1-21)',
        'Spray-On Corpsepaint'
    ];

    const EXTRA_2 = [
        'Exotic snack',
        'Elvis sandwich',
        'Puro',
        'Cigar',
        'Certified Festival Press Card',
        'Basic Make-up kit',
        'Bottle of Singing Cactus Juice',
        'MLG Pro Energy Drink',
        'Small Bottle of Bliss',
        'Bottle of Festival Spirits',
        'Stjärnblom Draught Beer'
    ];

    const ITEM_CATALOG = {
        'Accordion': { ui: { en: 'Accordion', ptBR: 'Acordeão' }, aliases: ['Accordion', 'Acordeão'] },
        'Acoustic Guitar': { ui: { en: 'Acoustic Guitar', ptBR: 'Violão' }, aliases: ['Acoustic Guitar', 'Violão'] },
        'Bagpipes': { ui: { en: 'Bagpipes', ptBR: 'Gaita de fole' }, aliases: ['Bagpipes', 'Gaita de fole'] },
        'Banjo': { ui: { en: 'Banjo', ptBR: 'Banjo' }, aliases: ['Banjo'] },
        'Bass Guitar': { ui: { en: 'Bass Guitar', ptBR: 'Baixo' }, aliases: ['Bass Guitar', 'Baixo'] },
        'Bell': { ui: { en: 'Bell', ptBR: 'Sino' }, aliases: ['Bell', 'Sino'] },
        'Cello': { ui: { en: 'Cello', ptBR: 'Violoncelo' }, aliases: ['Cello', 'Violoncelo'] },
        'Chapman Stick': { ui: { en: 'Chapman Stick', ptBR: 'Pau elétrico' }, aliases: ['Chapman Stick', 'Pau elétrico'] },
        'Clarinet': { ui: { en: 'Clarinet', ptBR: 'Clarinete' }, aliases: ['Clarinet', 'Clarinete'] },
        'Contrabass': { ui: { en: 'Contrabass', ptBR: 'Contrabaixo acústico' }, aliases: ['Contrabass', 'Contrabaixo acústico'] },
        'Didgeridoo': { ui: { en: 'Didgeridoo', ptBR: 'Didgeridoo' }, aliases: ['Didgeridoo'] },
        'DJ Twin-Turntable System': { ui: { en: 'DJ Twin-Turntable System', ptBR: 'Mesa de DJ' }, aliases: ['DJ Twin-Turntable System', 'Mesa de DJ'] },
        'Dobro Guitar': { ui: { en: 'Dobro Guitar', ptBR: 'Guitarra dobro' }, aliases: ['Dobro Guitar', 'Guitarra dobro'] },
        'Drums': { ui: { en: 'Drums', ptBR: 'Bateria' }, aliases: ['Drums', 'Bateria'] },
        'Dulcimer': { ui: { en: 'Dulcimer', ptBR: 'Dulcimer' }, aliases: ['Dulcimer'] },
        'Electric Guitar': { ui: { en: 'Electric Guitar', ptBR: 'Guitarra' }, aliases: ['Electric Guitar', 'Guitarra'] },
        'Flute': { ui: { en: 'Flute', ptBR: 'Flauta' }, aliases: ['Flute', 'Flauta'] },
        'Goblet Drum': { ui: { en: 'Goblet Drum', ptBR: 'Tambor africano' }, aliases: ['Goblet Drum', 'Tambor africano'] },
        'Harmonica': { ui: { en: 'Harmonica', ptBR: 'Gaita' }, aliases: ['Harmonica', 'Gaita'] },
        'Harp': { ui: { en: 'Harp', ptBR: 'Harpa' }, aliases: ['Harp', 'Harpa'] },
        'Harpsichord': { ui: { en: 'Harpsichord', ptBR: 'Cravo' }, aliases: ['Harpsichord', 'Cravo'] },
        'Keyboard': { ui: { en: 'Keyboard', ptBR: 'Teclado' }, aliases: ['Keyboard', 'Teclado'] },
        'Lute': { ui: { en: 'Lute', ptBR: 'Alaúde' }, aliases: ['Lute', 'Alaúde'] },
        'Mandolin': { ui: { en: 'Mandolin', ptBR: 'Bandolim' }, aliases: ['Mandolin', 'Bandolim'] },
        'Microphone': { ui: { en: 'Microphone', ptBR: 'Microfone' }, aliases: ['Microphone', 'Microfone'] },
        'Oboe': { ui: { en: 'Oboe', ptBR: 'Oboé' }, aliases: ['Oboe', 'Oboé'] },
        'Pan-Pipes': { ui: { en: 'Pan-Pipes', ptBR: 'Flauta de pã' }, aliases: ['Pan-Pipes', 'Flauta de pã'] },
        'Piano': { ui: { en: 'Piano', ptBR: 'Piano' }, aliases: ['Piano'] },
        'Saxophone': { ui: { en: 'Saxophone', ptBR: 'Saxofone' }, aliases: ['Saxophone', 'Saxofone'] },
        'Trombone': { ui: { en: 'Trombone', ptBR: 'Trombone' }, aliases: ['Trombone'] },
        'Trumpet': { ui: { en: 'Trumpet', ptBR: 'Trompete' }, aliases: ['Trumpet', 'Trompete'] },
        'Tuba': { ui: { en: 'Tuba', ptBR: 'Tuba' }, aliases: ['Tuba'] },
        'Ukulele': { ui: { en: 'Ukulele', ptBR: 'Ukulele' }, aliases: ['Ukulele'] },
        'Violin': { ui: { en: 'Violin', ptBR: 'Violino' }, aliases: ['Violin', 'Violino'] },
        'Xylophone': { ui: { en: 'Xylophone', ptBR: 'Xilofone' }, aliases: ['Xylophone', 'Xilofone'] },
        'Zither': { ui: { en: 'Zither', ptBR: 'Cítara' }, aliases: ['Zither', 'Cítara'] },
        'Lonely Life Travel Guide': { ui: { en: 'Lonely Life Travel Guide', ptBR: 'Guia de viagens de uma vida solitária' }, aliases: ['Lonely Life Travel Guide', 'Guia de viagens de uma vida solitária'] },
        'Haiku': { ui: { en: 'Haiku', ptBR: 'Haiku' }, aliases: ['Haiku'] },
        "Rubik's Cube": { ui: { en: "Rubik's Cube", ptBR: 'Cubo mágico' }, aliases: ["Rubik's Cube", 'Cubo mágico'] },
        'Book of Secrets': {
            ui: { en: 'Book of Secrets', ptBR: 'Livro dos Segredos' },
            aliases: ['Book of Secrets', 'Libro dei segreti', 'Libro de secretos', 'Livro de Segredos', 'Livro dos Segredos', 'Sırlar Kitabı']
        },
        'Illuminati Puzzle Pyramid': {
            ui: { en: 'Illuminati Puzzle Pyramid', ptBR: 'Pirâmide Illuminati' },
            aliases: ['Illuminati Puzzle Pyramid', 'Puzzle piramidal de los Illuminati', 'Pirâmide Illuminati', 'İlluminati Piramit Bulmacası']
        },
        'Teenage Diary': {
            ui: { en: 'Teenage Diary', ptBR: 'Diário adolescente' },
            aliases: ['Teenage Diary', 'Diario adolescenziale', 'Diario de adolescente', 'Diário Adolescente', 'Diário adolescente', 'Ergen Günlüğü']
        },
        "Captain's Dancing Slippers": {
            ui: { en: "Captain's Dancing Slippers", ptBR: 'Sapatos de dança do Capitão' },
            aliases: ["Captain's Dancing Slippers", 'Sapatos de dança do Capitão']
        },
        'Snowglobe of Kadath': {
            ui: { en: 'Snowglobe of Kadath', ptBR: 'Globo de neve de Kadath' },
            aliases: ['Snowglobe of Kadath', 'Globo de neve de Kadath']
        },
        'Pearls of Kobe': {
            ui: { en: 'Pearls of Kobe', ptBR: 'Pérolas de Kobe' },
            aliases: ['Pearls of Kobe', 'Pérolas de Kobe']
        },
        'Joke': {
            ui: { en: 'Joke', ptBR: 'Piada' },
            aliases: ['Joke', 'Barzelletta', 'Chiste', 'Anedota', 'Piada', 'Fıkra']
        },
        'Sonnet': {
            ui: { en: 'Sonnet', ptBR: 'Soneto' },
            aliases: ['Sonnet', 'Sonetto', 'Soneto', 'Sone']
        },
        'Pom-poms': {
            ui: { en: 'Pom-poms', ptBR: 'Pompons' },
            aliases: ['Pom-poms', 'Pompons', 'Pompons (Rubro)']
        },
        'Festival Beer Stein': {
            ui: { en: 'Festival Beer Stein', ptBR: 'Caneca de Cerveja do Festival' },
            aliases: ['Festival Beer Stein', 'Caneca de Cerveja do Festival']
        },
        'Festival Cassette Player': {
            ui: { en: 'Festival Cassette Player', ptBR: 'Toca-fitas do Festival' },
            aliases: ['Festival Cassette Player', 'Toca-fitas do Festival']
        },
        'Cuddly Christmas Elf': {
            ui: { en: 'Cuddly Christmas Elf', ptBR: 'Duende de pelúcia' },
            aliases: ['Cuddly Christmas Elf', 'Duende de pelúcia']
        },
        'Cuddly Grinch': {
            ui: { en: 'Cuddly Grinch', ptBR: 'Grinch de pelúcia' },
            aliases: ['Cuddly Grinch', 'Grinch Coccoloso', 'Peluche del Grinch', 'Tickle me Elvis', 'Grinch de pelúcia', 'Grinch Bebeği']
        },
        'Cuddly Snowman': {
            ui: { en: 'Cuddly Snowman', ptBR: 'Boneco de neve de pelúcia' },
            aliases: ['Cuddly Snowman', 'Pupazzo di neve coccoloso', 'Peluche de muñeco de nieve', 'Boneco de Neve Aconchegante', 'Boneco de neve de pelúcia', 'Sevimli Kardan Adam']
        },
        'Rubber Duck': {
            ui: { en: 'Rubber Duck', ptBR: 'Patinho de Borracha' },
            aliases: ['Rubber Duck', 'Paperella di gomma', 'Patito de goma', 'Pato de Borracha', 'Patinho de Borracha', 'Plastik Ördek']
        },
        'Cuddly Santa': {
            ui: { en: 'Cuddly Santa', ptBR: 'Papai Noel de pelúcia' },
            aliases: ['Cuddly Santa', 'Babbo Natale coccoloso', 'Peluche de Papá Noel', 'Pai Natal fofinho', 'Papai Noel de pelúcia', 'Pelüş Noel Baba']
        },
        'Golden quill': {
            ui: { en: 'Golden quill', ptBR: 'Pena dourada' },
            aliases: ['Golden quill', 'Pena dourada']
        },
        'Picture of Grandparents': {
            ui: { en: 'Picture of Grandparents', ptBR: 'Fotografia dos avós' },
            aliases: ['Picture of Grandparents', 'Fotografia dos avós']
        },
        'Popmundo Perpetual Watch': {
            ui: { en: 'Popmundo Perpetual Watch', ptBR: 'Vira-Tempo' },
            aliases: ['Popmundo Perpetual Watch', 'Vira-Tempo']
        },
        'T-Shirt (R.I.P. Melvin)': {
            ui: { en: 'T-Shirt (R.I.P. Melvin)', ptBR: 'Camiseta (R.I.P. Melvin)' },
            aliases: ['T-Shirt (R.I.P. Melvin)', 'Camiseta (R.I.P. Melvin)', 'Tişört (R.I.P. Melvin)']
        },
        'MelvinsNotes Study Guide': {
            ui: { en: 'MelvinsNotes Study Guide', ptBR: 'Rascunhos de Melvin' },
            aliases: ['MelvinsNotes Study Guide', 'Notas de Melvin: Guía de estudio', 'Rascunhos de Melvin', 'MelvinsNotes Çalışma Rehberi']
        },
        'Missing O': {
            ui: { en: 'Missing O', ptBR: 'O "O" desaparecido' },
            aliases: ['Missing O', 'The Missing O', 'La O mancante', 'La O desaparecida', 'O "O" Perdido', 'O "O" desaparecido', 'Kayıp O']
        },
        'Basic Make-up kit': {
            ui: { en: 'Basic Make-up kit', ptBR: 'Kit básico de maquiagem' },
            aliases: ['Basic Make-up kit', 'Kit básico de maquiagem']
        },
        'Favorite Sitcom (Seasons 1-21)': {
            ui: { en: 'Favorite Sitcom (Seasons 1-21)', ptBR: 'Sitcom favorita (Temporadas 1-21)' },
            aliases: ['Favorite Sitcom (Seasons 1-21)', 'Sitcom favorita (Temporadas 1-21)']
        },
        'Spray-On Corpsepaint': {
            ui: { en: 'Spray-On Corpsepaint', ptBR: 'Spray Cadavérico' },
            aliases: ['Spray-On Corpsepaint', 'Lacca per trucco cadaverico', 'Spray de pintura corporal zombi', 'Spray de cadáver', 'Spray Cadavérico', 'Ceset Makyajı Sprey Boyası']
        },
        'Exotic snack': {
            ui: { en: 'Exotic snack', ptBR: 'Snack' },
            aliases: ['Exotic snack', 'Snack']
        },
        'Elvis sandwich': {
            ui: { en: 'Elvis sandwich', ptBR: 'Sanduíche' },
            aliases: ['Elvis sandwich', 'Sanduíche']
        },
        'Puro': { ui: { en: 'Puro', ptBR: 'Puro' }, aliases: ['Puro'] },
        'Cigar': { ui: { en: 'Cigar', ptBR: 'Charuto' }, aliases: ['Cigar', 'Charuto'] },
        'Certified Festival Press Card': {
            ui: { en: 'Certified Festival Press Card', ptBR: 'Crachá de Imprensa Oficial do Festival' },
            aliases: ['Certified Festival Press Card', 'Crachá de Imprensa Oficial do Festival']
        },
        'Bottle of Singing Cactus Juice': {
            ui: { en: 'Bottle of Singing Cactus Juice', ptBR: 'Suquinho do Cacto Cantor' },
            aliases: ['Bottle of Singing Cactus Juice', 'Suquinho do Cacto Cantor']
        },
        'MLG Pro Energy Drink': {
            ui: { en: 'MLG Pro Energy Drink', ptBR: 'Bebida energética MLG Pro' },
            aliases: ['MLG Pro Energy Drink', 'Drink Energetico MLG Pro', 'Bebida energética Pro MLG', 'Bebida energética MLG Pro', 'MLG Pro Enerji İçeceği']
        },
        'Small Bottle of Bliss': {
            ui: { en: 'Small Bottle of Bliss', ptBR: 'Garrafa pequena de Felicidade' },
            aliases: ['Small Bottle of Bliss', 'Piccola bottiglia di felicità', 'Botellita de Felicidad', 'Garrafa Pequena de Felicidade', 'Garrafa pequena de Felicidade', 'Küçük Bir Şişe Mutluluk']
        },
        'Bottle of Festival Spirits': {
            ui: { en: 'Bottle of Festival Spirits', ptBR: 'Garrafa de bebida do Festival' },
            aliases: ['Bottle of Festival Spirits', 'Bottiglia di spirito festivaliero', 'Botella de licor del Festival', 'Bebida Espirituosa do Festival', 'Garrafa de bebida do Festival', 'Festival Ruhlarını Barındıran Şişe']
        },
        'Stjärnblom Draught Beer': {
            ui: { en: 'Stjärnblom Draught Beer', ptBR: 'Cerveja Stjärnblom Draught' },
            aliases: ['Stjärnblom Draught Beer', 'Birra alla spina Stjärnblom', 'Cerveza de barril Stjärnblom', 'Fino à Stjärnblom', 'Cerveja Stjärnblom Draught', 'Stjärnblom Fıçı Bira']
        }
    };

    const RANDOM_ACTION_DELAY = Object.freeze({
        minMs: 950,
        maxMs: 1100,
        longPauseChance: 0,
        longPauseMinMs: 0,
        longPauseMaxMs: 0
    });

    let activeTimerId = null;
    let lastRunTimerId = null;
    let bootStarted = false;
    let visibilityBound = false;
    let instanciaAtiva = null;
    let activeShell = null;
    let lastStatusMessage = '';
    let lastStatusTime = '';

    let containerBody = null;
    let statusElement = null;
    let lastRunElement = null;
    let charactersTextarea = null;
    let charactersCountElement = null;
    let charactersMessageElement = null;

    function getLastRunAt() {
        const bruto = Number(store.get(K_LAST_RUN_AT, 0));
        return Number.isFinite(bruto) && bruto > 0 ? bruto : null;
    }

    function saveLastRunAt(ts = Date.now()) {
        const valor = Math.round(Number(ts) || Date.now());
        const anterior = getLastRunAt();
        if (anterior && (valor - anterior) < COOLDOWN_24H_MS) {
            updateLastRunDisplay();
            return anterior;
        }
        store.set(K_LAST_RUN_AT, valor);
        updateLastRunDisplay();
        return valor;
    }

    function formatDurationShort(ms) {
        const totalMin = Math.max(0, Math.floor(ms / 60000));
        const horas = Math.floor(totalMin / 60);
        const mins = totalMin % 60;
        if (horas <= 0) {
            return `${mins}min`;
        }
        return `${horas}h ${String(mins).padStart(2, '0')}min`;
    }

    function updateLastRunDisplay() {
        if (!lastRunElement) return;
        const ts = getLastRunAt();
        if (!ts) {
            lastRunElement.innerHTML = `
                <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">
                    <span style="color:${STYLE.subtext};">${escapeHtml(t('lastUsedTitle'))}: <b style="color:${STYLE.text};">${escapeHtml(t('neverUsed'))}</b></span>
                    <span style="padding:2px 7px;border-radius:999px;font-size:10px;font-weight:700;background:rgba(16,185,129,0.16);border:1px solid rgba(52,211,153,0.45);color:#86efac;">
                        ${escapeHtml(t('readyNeverUsed'))}
                    </span>
                </div>
            `;
            return;
        }

        const agora = Date.now();
        const decorridoMs = Math.max(0, agora - ts);
        const restanteMs = Math.max(0, COOLDOWN_24H_MS - decorridoMs);
        const podeUsar = decorridoMs >= COOLDOWN_24H_MS;
        const dataFormatada = new Date(ts).toLocaleString(currentLocale(), {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });

        const badgeCss = podeUsar
            ? 'background:rgba(16,185,129,0.16);border:1px solid rgba(52,211,153,0.5);color:#86efac;'
            : 'background:rgba(245,158,11,0.16);border:1px solid rgba(251,191,36,0.5);color:#fde68a;';
        const badgeTexto = podeUsar
            ? t('ready24h')
            : t('wait24h', { remaining: formatDurationShort(restanteMs) });

        lastRunElement.innerHTML = `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:4px;flex-wrap:wrap;">
                <span style="color:${STYLE.subtext};font-size:10.5px;">${escapeHtml(t('lastUsedTitle'))}:</span>
                <strong style="color:${STYLE.text};font-size:10.5px;">${escapeHtml(dataFormatada)}</strong>
            </div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">
                <span style="color:${STYLE.subtext};font-size:10.5px;">${escapeHtml(t('elapsedLabel'))} <b style="color:${STYLE.text};">${escapeHtml(formatDurationShort(decorridoMs))}</b></span>
                <span style="padding:2px 7px;border-radius:999px;font-size:10px;font-weight:700;${badgeCss}">
                    ${escapeHtml(badgeTexto)}
                </span>
            </div>
        `;
    }

    function closeConfirmIncludeModal() {
        const prev = document.getElementById(ID_MODAL_CONFIRMAR);
        if (prev && prev.parentNode) {
            prev.parentNode.removeChild(prev);
        }
    }

    function getActiveThemeSafe() {
        try {
            const uWin = typeof unsafeWindow !== 'undefined' && unsafeWindow ? unsafeWindow : window;
            const t = uWin.__pmUtilsCurrentTema || window.__pmUtilsCurrentTema || null;
            return t && typeof t === 'object' ? t : null;
        } catch (_) {
            return null;
        }
    }

    function openConfirmIncludeModal(itemName, onConfirm) {
        closeConfirmIncludeModal();
        const alvo = document.body || document.documentElement;
        if (!alvo) return;

        const tema = getActiveThemeSafe();
        const isPadrao = !tema || tema.isPadrao !== false;
        const bgCol = isPadrao ? '#181b22' : (tema.bg || '#181b22');
        const textCol = isPadrao ? '#f1f5f9' : (tema.text || '#1f2933');
        const borderCol = isPadrao ? '#3c4459' : (tema.border || '#3c4459');
        const hdrBgCol = isPadrao ? '#232732' : (tema.headerBg || tema.surface || '#232732');
        const hdrTextCol = isPadrao ? '#ffffff' : (tema.headerText || textCol);
        const hdrBorderCol = isPadrao ? '#2e3442' : (tema.cardBorder || borderCol);
        const secBgCol = isPadrao ? '#2b303d' : (tema.card || tema.surface || '#eef2f5');
        const secTextCol = isPadrao ? '#cbd5e1' : textCol;
        const secBorderCol = isPadrao ? '#3c4354' : borderCol;
        const priBgCol = isPadrao ? STYLE.btnStart : (tema.primaryBtn || tema.accent || STYLE.btnStart);
        const priTextCol = isPadrao ? '#ffffff' : (tema.primaryBtnText || '#ffffff');
        const priBorderCol = isPadrao ? '#34d399' : (tema.primaryBtn || tema.accent || '#34d399');

        const modal = document.createElement('div');
        modal.id = ID_MODAL_CONFIRMAR;
        modal.setAttribute('data-pm-utils-window', '1');
        modal.style.cssText = [
            'position:fixed',
            'top:50%',
            'left:50%',
            'transform:translate(-50%,-50%)',
            'width:330px',
            'max-width:calc(100vw - 24px)',
            'z-index:2147483647',
            `background:${bgCol}`,
            `color:${textCol}`,
            `border:1px solid ${borderCol}`,
            'border-radius:12px',
            'box-shadow:0 16px 40px rgba(0,0,0,0.65)',
            'overflow:hidden',
            'font-family:"Segoe UI",system-ui,-apple-system,Arial,sans-serif',
            'font-size:12px',
            'box-sizing:border-box'
        ].join(';');

        const hdr = document.createElement('div');
        hdr.className = 'pmw-shell-hdr';
        hdr.style.cssText = `display:flex;align-items:center;justify-content:space-between;gap:8px;padding:9px 11px;background:${hdrBgCol};border-bottom:1px solid ${hdrBorderCol};`;

        const titleEl = document.createElement('span');
        titleEl.className = 'pmw-shell-title';
        titleEl.textContent = t('confirmIncludeTitle');
        titleEl.style.cssText = `font-size:12.5px;font-weight:700;color:${hdrTextCol};`;

        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'pmw-shell-btn pmw-shell-close';
        closeBtn.textContent = '×';
        closeBtn.style.cssText = 'width:24px;height:22px;display:inline-flex;align-items:center;justify-content:center;background:#3a1f24;color:#fecdd3;border:1px solid #7c3541;border-radius:6px;font-size:13px;font-weight:700;cursor:pointer;';
        closeBtn.onclick = closeConfirmIncludeModal;

        hdr.appendChild(titleEl);
        hdr.appendChild(closeBtn);

        const body = document.createElement('div');
        body.style.cssText = 'padding:11px 12px;display:flex;flex-direction:column;gap:10px;';

        const msgEl = document.createElement('div');
        msgEl.className = 'pmw-modal-msg';
        msgEl.textContent = t('confirmIncludeMsg', { item: itemName });
        msgEl.style.cssText = `font-size:11.5px;line-height:1.4;color:${textCol};`;

        const actions = document.createElement('div');
        actions.style.cssText = 'display:flex;align-items:center;justify-content:flex-end;gap:6px;';

        const btnCancel = document.createElement('button');
        btnCancel.id = 'ppm-item-confirm-cancel';
        btnCancel.type = 'button';
        btnCancel.className = 'pmw-btn-sec';
        btnCancel.textContent = t('confirmCancel');
        btnCancel.style.cssText = `padding:6px 10px;border-radius:6px;border:1px solid ${secBorderCol};background:${secBgCol};color:${secTextCol};font-size:11px;font-weight:600;cursor:pointer;`;
        btnCancel.onclick = closeConfirmIncludeModal;

        const btnYes = document.createElement('button');
        btnYes.id = 'ppm-item-confirm-yes';
        btnYes.type = 'button';
        btnYes.className = 'pmu-primary-action-btn';
        btnYes.textContent = t('confirmYes');
        btnYes.style.cssText = `padding:6px 12px;border-radius:6px;border:1px solid ${priBorderCol};background:${priBgCol};color:${priTextCol};font-size:11px;font-weight:700;cursor:pointer;`;
        btnYes.onclick = () => {
            closeConfirmIncludeModal();
            if (typeof onConfirm === 'function') onConfirm();
        };

        actions.appendChild(btnCancel);
        actions.appendChild(btnYes);
        body.appendChild(msgEl);
        body.appendChild(actions);
        modal.appendChild(hdr);
        modal.appendChild(body);
        alvo.appendChild(modal);
    }

    function removeItemInclusionBadges() {
        if (typeof document.querySelectorAll !== 'function') return;
        document.querySelectorAll('.ppm-item-inclusion-wrap, .ppm-item-inclusion-badge').forEach(el => {
            if (el.parentNode) el.parentNode.removeChild(el);
        });
    }

    function buildAliasSetFromList(list) {
        const set = new Set();
        for (const canonical of uniq(list)) {
            for (const alias of getItemAliases(canonical)) {
                const norm = normaliseItemName(alias);
                if (norm) set.add(norm);
            }
        }
        return set;
    }

    function addCustomItem(itemName) {
        const limpo = String(itemName || '').replace(/\s+/g, ' ').trim();
        if (!limpo) return;
        const atual = getCustomItems();
        setCustomItems([...atual, limpo]);
        refreshCustomListUi();
        syncItemInclusionBadges();
        rebuildIfRunning();
    }

    function removeCustomItemByName(itemName) {
        const target = normaliseItemName(itemName);
        if (!target) return;
        const filtrado = getCustomItems().filter(x => normaliseItemName(x) !== target);
        setCustomItems(filtrado);
        refreshCustomListUi();
        syncItemInclusionBadges();
        rebuildIfRunning();
    }

    function refreshCustomListUi() {
        if (!containerBody) return;
        const details = containerBody.querySelector('#ppm-item-custom-details');
        if (!details) return;
        const customList = getCustomItems();
        const summary = details.querySelector('summary');
        if (summary) {
            summary.textContent = `${t('custom')} (${customList.length})`;
        }
        const contentDiv = details.querySelector('#ppm-item-custom-body');
        if (!contentDiv) return;
        contentDiv.innerHTML = '';
        if (customList.length === 0) {
            const emptyEl = document.createElement('span');
            emptyEl.textContent = t('emptyCustom');
            emptyEl.style.fontStyle = 'italic';
            contentDiv.appendChild(emptyEl);
            return;
        }
        customList.forEach(item => {
            const row = document.createElement('div');
            row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:6px;padding:2px 0;';
            const nameSpan = document.createElement('span');
            nameSpan.textContent = `• ${item}`;
            nameSpan.style.cssText = 'min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
            const delBtn = document.createElement('button');
            delBtn.type = 'button';
            delBtn.className = 'ppm-custom-panel-del';
            delBtn.setAttribute('data-custom-item', item);
            delBtn.textContent = '×';
            delBtn.title = t('removeCustomTitle', { item });
            delBtn.style.cssText = 'width:16px;height:16px;padding:0;border-radius:4px;border:1px solid #ef4444;background:#7f1d1d;color:#fecaca;font-size:11px;font-weight:700;line-height:1;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;';
            delBtn.onclick = ev => {
                ev.preventDefault();
                ev.stopPropagation();
                removeCustomItemByName(item);
            };
            row.appendChild(nameSpan);
            row.appendChild(delBtn);
            contentDiv.appendChild(row);
        });
    }

    function syncItemInclusionBadges() {
        if (!document.getElementById(ID_JANELA_MODULO)) {
            removeItemInclusionBadges();
            closeConfirmIncludeModal();
            return;
        }
        const path = String(window.location.pathname || '');
        if (!/^\/World\/Popmundo\.aspx\/Character\/Items/i.test(path)) {
            return;
        }

        const sidemenu = document.getElementById('ppm-sidemenu');
        if (sidemenu) {
            const hasOwnLinks = Boolean(sidemenu.querySelector('a[href*="/Character/Diary"], a[href*="/Character/Focus"], a[href*="/Character/Improve"], a[href*="/Character/Items"]'));
            if (!hasOwnLinks && document.querySelector('a[href*="/Character/Interact"], a[href*="/Character/OfferGift"]')) {
                removeItemInclusionBadges();
                return;
            }
        }

        const activeAliases = buildAliasSetFromList(getActiveList());
        const customAliases = buildAliasSetFromList(getCustomItems());
        const rows = getItemRows();

        rows.forEach(row => {
            const link = row.querySelector('a[href*="/ItemDetails/"]');
            if (!link || !link.parentNode) return;
            const itemName = getRowItemName(row);
            if (!itemName) return;

            const norm = normaliseItemName(itemName);
            const included = activeAliases.has(norm);
            const isInCustom = included && customAliases.has(norm);

            let wrap = link.parentNode.querySelector('.ppm-item-inclusion-wrap');
            if (!wrap) {
                wrap = document.createElement('span');
                wrap.className = 'ppm-item-inclusion-wrap';
                wrap.style.cssText = 'display:inline-flex;align-items:center;gap:4px;margin-left:6px;vertical-align:middle;';
                link.parentNode.appendChild(wrap);
            }
            wrap.innerHTML = '';

            if (included) {
                const badge = document.createElement('span');
                badge.className = 'ppm-item-inclusion-badge';
                badge.setAttribute('data-included', '1');
                badge.textContent = t('itemIncluded');
                badge.style.cssText = 'display:inline-flex;align-items:center;padding:1px 6px;border-radius:999px;font-size:10px;font-weight:700;line-height:1.35;background:#dcfce7;color:#166534;border:1px solid #86efac;';
                wrap.appendChild(badge);

                if (isInCustom) {
                    const btnRem = document.createElement('button');
                    btnRem.type = 'button';
                    btnRem.className = 'ppm-item-custom-remove';
                    btnRem.setAttribute('data-item-name', itemName);
                    btnRem.textContent = '×';
                    btnRem.title = t('removeCustomTitle', { item: itemName });
                    btnRem.style.cssText = 'width:16px;height:16px;padding:0;border-radius:999px;border:1px solid #fca5a5;background:#fee2e2;color:#b91c1c;font-size:11px;font-weight:700;line-height:1;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;';
                    btnRem.addEventListener('click', ev => {
                        ev.preventDefault();
                        ev.stopPropagation();
                        removeCustomItemByName(itemName);
                    });
                    wrap.appendChild(btnRem);
                }
            } else {
                const btnAdd = document.createElement('button');
                btnAdd.type = 'button';
                btnAdd.className = 'ppm-item-inclusion-badge ppm-item-inclusion-add';
                btnAdd.setAttribute('data-included', '0');
                btnAdd.setAttribute('data-item-name', itemName);
                btnAdd.textContent = t('itemNotIncluded');
                btnAdd.title = t('confirmIncludeMsg', { item: itemName });
                btnAdd.style.cssText = 'display:inline-flex;align-items:center;padding:1px 6px;border-radius:999px;font-size:10px;font-weight:700;line-height:1.35;background:#f1f5f9;color:#475569;border:1px solid #cbd5e1;cursor:pointer;';
                btnAdd.addEventListener('click', ev => {
                    ev.preventDefault();
                    ev.stopPropagation();
                    openConfirmIncludeModal(itemName, () => addCustomItem(itemName));
                });
                wrap.appendChild(btnAdd);
            }
        });
    }

    function cancelarTimerAtivo() {
        if (activeTimerId !== null) {
            clearTimeout(activeTimerId);
            activeTimerId = null;
        }
    }

    function agendarTimer(fn, ms) {
        cancelarTimerAtivo();
        activeTimerId = setTimeout(() => {
            activeTimerId = null;
            fn();
        }, ms);
        return activeTimerId;
    }

    function escapeHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function getLanguage() {
        return ehIngles() ? 'en' : 'ptBR';
    }

    function t(key, variables = {}) {
        const language = getLanguage();
        const dictionary = I18N[language] || I18N.ptBR;
        let value = dictionary[key] ?? I18N.en[key] ?? key;
        for (const [name, replacement] of Object.entries(variables)) {
            value = String(value).replaceAll(`{${name}}`, String(replacement));
        }
        return value;
    }

    function currentLocale() {
        return getLanguage() === 'ptBR' ? 'pt-BR' : 'en-GB';
    }

    function normaliseQueueEntry(entry) {
        if (typeof entry === 'string') {
            return { canonical: entry, pageName: entry };
        }
        if (entry && typeof entry === 'object' && entry.pageName) {
            return {
                canonical: String(entry.canonical || entry.pageName),
                pageName: String(entry.pageName)
            };
        }
        return null;
    }

    function ensureStateShape(state) {
        if (!state || typeof state !== 'object') {
            return null;
        }
        if (!Array.isArray(state.pageQueue)) {
            state.pageQueue = [];
        }
        state.pageQueue = state.pageQueue.map(normaliseQueueEntry).filter(Boolean);
        if (typeof state.retries !== 'number') {
            state.retries = 0;
        }
        if (typeof state.charIndex !== 'number') {
            state.charIndex = 0;
        }
        if (!state.step) {
            state.step = 'switchChar';
        }
        if (!state.originChar || typeof state.originChar !== 'object') {
            state.originChar = null;
        }
        return state;
    }

    function getState() {
        return ensureStateShape(store.get(K_STATE, null));
    }

    function setState(state) {
        store.set(K_STATE, state);
    }

    function clearState() {
        cancelarTimerAtivo();
        store.del(K_STATE);
        try {
            sessionStorage.removeItem(SS_CLICKED);
        } catch { /* ignore */ }
    }

    function isRunning() {
        const state = getState();
        return Boolean(state && state.running);
    }

    function getModes() {
        const modes = store.get(K_MODES, null);
        return {
            extra1: Boolean(modes && modes.extra1),
            extra2: Boolean(modes && modes.extra2)
        };
    }

    function setModes(modes) {
        store.set(K_MODES, {
            extra1: Boolean(modes.extra1),
            extra2: Boolean(modes.extra2)
        });
    }

    function stripUnreadSuffix(text) {
        return String(text || '')
            .replace(/[\u2605\u2606]/g, '')
            .replace(/\s*\(\d+\s+(?:(?:new|unread)\s+messages?|novas?\s+mensage(?:m|ns)|mensage(?:m|ns)\s+n[ãa]o\s+lidas?|n[ãa]o\s+lidas?\s+mensage(?:m|ns))\)\s*$/i, '')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function cleanCharacterName(name) {
        return stripUnreadSuffix(name);
    }

    function cleanCharacterId(id) {
        const value = String(id || '').trim();
        return /^\d+$/.test(value) ? value : '';
    }

    function ehOpcaoSelecaoInvalida(name, optValue = '') {
        const txt = cleanCharacterName(name);
        if (!txt) return true;
        if (/ir\s+para\s+a\s+p[áa]gina|sele[çc][ãa]o\s+de\s+personagem|escolh[ae]\s+(?:o\s+)?personagem|go\s+to\s+character\s+selection|character\s+selection\s+page|choose\s+(?:a\s+)?character|select\s+(?:a\s+)?character|ver\s+todos|show\s+all|more\s+characters/i.test(txt)) {
            return true;
        }
        const val = String(optValue || '').trim();
        if (val && (/^(?:-?\d+|choose|select|all|more|none)$/i.test(val) || /^0{8}-0{4}-0{4}-0{4}-0{12}$/i.test(val))) {
            return true;
        }
        return false;
    }

    function normaliseCharacterList(list) {
        const result = [];
        const seen = new Set();
        for (const entry of Array.isArray(list) ? list : []) {
            const name = cleanCharacterName(entry && entry.name);
            const id = cleanCharacterId(entry && entry.id);
            if (ehOpcaoSelecaoInvalida(name)) continue;
            const key = id ? `id:${id}` : `name:${name.toLowerCase()}`;
            if (seen.has(key)) continue;
            seen.add(key);
            result.push({ name, id });
        }
        return result;
    }

    function getCharacters() {
        const saved = store.get(K_CHARACTERS, null);
        if (Array.isArray(saved)) {
            return normaliseCharacterList(saved);
        }
        store.set(K_CHARACTERS, []);
        return [];
    }

    function setCharacters(list) {
        const cleaned = normaliseCharacterList(list);
        store.set(K_CHARACTERS, cleaned);
        return cleaned;
    }

    function atualizarIdPersonagemPorNome(nome, novoId) {
        const idLimpo = cleanCharacterId(novoId);
        if (!idLimpo || !nome) return;
        const lista = getCharacters();
        let alterou = false;
        const atualizada = lista.map(entry => {
            if (namesMatch(entry.name, nome) && entry.id !== idLimpo) {
                alterou = true;
                return { name: entry.name, id: idLimpo };
            }
            return entry;
        });
        if (alterou) {
            setCharacters(atualizada);
            refreshCharacterEditor();
        }
    }

    function charactersToText(list = getCharacters()) {
        return list.map(c => (c.id ? `${c.name} | ${c.id}` : c.name)).join('\n');
    }

    function parseCharactersText(raw) {
        const characters = [];
        const errors = [];
        const seen = new Set();
        const lines = String(raw || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean);

        lines.forEach((line, index) => {
            let name = '';
            let id = '';
            const separated = line.match(/^(.+?)\s*(?:\||,|;|\t)\s*(\d+)$/);
            const spaceSeparated = line.match(/^(.+?\D)\s+(\d+)$/);

            if (separated) {
                name = cleanCharacterName(separated[1]);
                id = cleanCharacterId(separated[2]);
            } else if (spaceSeparated) {
                name = cleanCharacterName(spaceSeparated[1]);
                id = cleanCharacterId(spaceSeparated[2]);
            } else {
                name = cleanCharacterName(line);
            }

            if (!name) {
                errors.push(t('lineError', { line: index + 1 }));
                return;
            }
            if (ehOpcaoSelecaoInvalida(name)) {
                return;
            }

            const key = id ? `id:${id}` : `name:${name.toLowerCase()}`;
            if (seen.has(key)) return;
            seen.add(key);
            characters.push({ name, id });
        });

        return { characters, errors };
    }

    function getCustomItems() {
        const saved = store.get(K_CUSTOM_ITEMS, []);
        if (!Array.isArray(saved)) return [];
        return uniq(saved.map(x => String(x || '').replace(/\s+/g, ' ').trim()).filter(Boolean));
    }

    function setCustomItems(list) {
        const clean = uniq((Array.isArray(list) ? list : []).map(x => String(x || '').replace(/\s+/g, ' ').trim()).filter(Boolean));
        store.set(K_CUSTOM_ITEMS, clean);
        return clean;
    }

    function getActiveList() {
        const modes = getModes();
        if (modes.extra1) return EXTRA_1.slice();
        if (modes.extra2) return EXTRA_2.slice();
        return uniq([...DIRECTORY, ...getCustomItems()]);
    }

    function normaliseItemName(value) {
        return String(value || '')
            .normalize('NFKD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/\u00a0/g, ' ')
            .replace(/[’‘]/g, "'")
            .replace(/[“”]/g, '"')
            .replace(/[‐‑‒–—]/g, '-')
            .replace(/\s+/g, ' ')
            .trim()
            .toLowerCase();
    }

    function getItemDefinition(canonical) {
        return ITEM_CATALOG[canonical] || {
            ui: { en: canonical, ptBR: canonical },
            aliases: [canonical]
        };
    }

    function getItemDisplayName(canonical) {
        const definition = getItemDefinition(canonical);
        return definition.ui?.[getLanguage()] || definition.ui?.en || canonical;
    }

    function uniq(array) {
        const seen = new Set();
        const result = [];
        for (const value of array || []) {
            const key = normaliseItemName(value);
            if (!key || seen.has(key)) continue;
            seen.add(key);
            result.push(value);
        }
        return result;
    }

    function getItemAliases(canonical) {
        const definition = getItemDefinition(canonical);
        return uniq([
            canonical,
            definition.ui?.en,
            definition.ui?.ptBR,
            ...(Array.isArray(definition.aliases) ? definition.aliases : [])
        ]);
    }

    function getRandomActionDelay() {
        const base = RANDOM_ACTION_DELAY.minMs + Math.random() * (RANDOM_ACTION_DELAY.maxMs - RANDOM_ACTION_DELAY.minMs);
        return Math.round(base);
    }

    function scheduleAutomaticAction(callback) {
        return agendarTimer(() => {
            if (!isRunning()) return;
            callback();
        }, getRandomActionDelay());
    }

    function wait(milliseconds) {
        return new Promise(resolve => setTimeout(resolve, milliseconds));
    }

    function waitForElement(getter, timeout = 2200, interval = 200) {
        return new Promise(resolve => {
            const startedAt = Date.now();
            (function check() {
                let element = null;
                try {
                    element = getter();
                } catch { /* ignore */ }
                if (element) {
                    resolve(element);
                    return;
                }
                if (Date.now() - startedAt >= timeout) {
                    resolve(null);
                    return;
                }
                setTimeout(check, interval);
            })();
        });
    }

    function getMobileMenuButton() {
        return document.querySelector("#ctl00_ctl10_aMobMenu, a[id$='_aMobMenu'], a.top-menu-mobmenu-display");
    }

    function getDropdown() {
        return document.querySelector("select[id$='_ucCharacterBar_ddlCurrentCharacter'], select[id*='ddlCurrentCharacter']");
    }

    function getSwitchButton() {
        const porId = document.querySelector("input[id$='_ucCharacterBar_btnChangeCharacter'], input[id*='btnChangeCharacter'], button[id*='btnChangeCharacter']");
        if (porId) return porId;
        const ddl = getDropdown();
        if (ddl && ddl.parentElement) {
            return ddl.parentElement.querySelector('input[type="image"], input[type="submit"], button');
        }
        return null;
    }

    function isVisible(element) {
        if (!element) return false;
        const style = getComputedStyle(element);
        const rectangle = element.getBoundingClientRect();
        return style.display !== 'none' && style.visibility !== 'hidden' && rectangle.width > 0 && rectangle.height > 0;
    }

    async function openMobileMenuIfNeeded() {
        const dropdown = getDropdown();
        const switchButton = getSwitchButton();
        if (dropdown && switchButton && isVisible(dropdown) && isVisible(switchButton)) {
            return;
        }
        const menuButton = getMobileMenuButton();
        if (!menuButton) return;
        try {
            menuButton.click();
        } catch { /* ignore */ }
        await wait(MOBILE_MENU_WAIT_MS);
    }

    function normalizeLabel(text) {
        return stripUnreadSuffix(text);
    }

    function namesMatch(first, second) {
        return normalizeLabel(first).toLowerCase() === normalizeLabel(second).toLowerCase();
    }

    function configuredNameMatchesLabel(configuredName, dropdownLabel) {
        const configured = normalizeLabel(configuredName).toLowerCase();
        const label = normalizeLabel(dropdownLabel).toLowerCase();
        if (!configured || !label) return false;
        if (configured === label) return true;
        return label.startsWith(`${configured} (`);
    }

    function getCurrentCharName() {
        const dropdown = getDropdown();
        if (!dropdown) return null;
        const selected = dropdown.options[dropdown.selectedIndex];
        return selected ? normalizeLabel(selected.text) : null;
    }

    function ehPaginaDeErroAcesso() {
        const notif = document.getElementById('ppm-notifications');
        const txt = String(notif?.textContent || '').replace(/\s+/g, ' ').trim();
        return /voc[êe]\s+n[ãa]o\s+pode\s+fazer\s+isso\s+aqui|you\s+cannot\s+do\s+that\s+here/i.test(txt);
    }

    function lerIdPersonagemAtivoNaPagina() {
        const sidemenu = document.getElementById('ppm-sidemenu');
        if (sidemenu) {
            const linkItems = sidemenu.querySelector('a[href*="/Character/Items/"]');
            if (linkItems) {
                const m = (linkItems.getAttribute('href') || '').match(/\/Character\/Items\/(\d+)(?:[/?#]|$)/i);
                if (m && m[1]) return m[1];
            }
            const linksChar = Array.from(sidemenu.querySelectorAll('a[href*="/Character/"]'));
            for (const a of linksChar) {
                const m = (a.getAttribute('href') || '').match(/\/Character\/(?:Items|Diary|Blog|Relations)?\/?(\d+)(?:[/?#]|$)/i);
                if (m && m[1]) return m[1];
            }
        }
        const idHolder = document.querySelector('#ppm-content .idHolder, #ppm-sidemenu .idHolder');
        const idTxt = String(idHolder?.textContent || '').trim();
        if (/^\d+$/.test(idTxt) && !ehPaginaDeErroAcesso()) {
            return idTxt;
        }
        if (sidemenu && !ehPaginaDeErroAcesso()) {
            const mPath = (window.location.pathname || '').match(/\/Character\/(?:Items\/)?(\d+)(?:\/|$)/i);
            if (mPath && mPath[1]) return mPath[1];
        }
        return '';
    }

    function lerLinkItensAtivoNaPagina() {
        const sidemenu = document.getElementById('ppm-sidemenu');
        if (sidemenu) {
            const a = sidemenu.querySelector('a[href*="/Character/Items"]');
            if (a && a.getAttribute('href')) return a.getAttribute('href');
        }
        return '';
    }

    function ehOpcaoPaginaSelecaoChar(opt) {
        if (!opt) return false;
        const txt = String(opt.text || opt.textContent || '').replace(/\s+/g, ' ').trim();
        return /ir\s+para\s+a\s+p[áa]gina|sele[çc][ãa]o\s+de\s+personagem|go\s+to\s+(?:the\s+)?character\s+selection|character\s+selection\s+page|choose\s+(?:a\s+)?character/i.test(txt);
    }

    function encontrarOpcaoSelecaoNoDropdown(dropdown) {
        if (!dropdown || !dropdown.options) return null;
        return Array.from(dropdown.options).find(opt => ehOpcaoPaginaSelecaoChar(opt)) || null;
    }

    function tentarEscolherNaPaginaSelecao(targetName, targetId = '') {
        const normAlvo = normalizeLabel(targetName).toLowerCase();
        const scope = document.getElementById('ppm-content') || document.querySelector('#ctl00_cphLeftColumn') || document.body;
        if (!scope || typeof scope.querySelectorAll !== 'function') return false;
        const boxes = Array.from(scope.querySelectorAll('.box'));
        for (const box of boxes) {
            if (box.closest?.('#ppm-sidemenu, #ctl00_cphRightColumn')) continue;
            const h2 = box.querySelector?.('h2, h3, a[href*="/Character/"]');
            const boxName = normalizeLabel(h2?.textContent || '').toLowerCase();
            const idTxt = String(box.querySelector?.('.idHolder')?.textContent || '').trim();
            const bateId = targetId && idTxt && String(targetId) === idTxt;
            const bateNome = normAlvo && boxName === normAlvo;
            if (!bateId && !bateNome) continue;
            const btn = Array.from(box.querySelectorAll?.('input[type="submit"], button, input[type="button"]') || []).find(el => {
                const v = String(el.value || el.textContent || '').trim();
                return /^(?:escolher|selecionar|jogar|choose|select|play)\b/i.test(v) || /ChooseCharacter/i.test(`${el.id || ''} ${el.name || ''}`);
            });
            if (btn && typeof btn.click === 'function') {
                btn.click();
                return true;
            }
        }
        return false;
    }

    function captureCurrentCharacterSnapshot() {
        const name = getCurrentCharName();
        const id = lerIdPersonagemAtivoNaPagina();
        const dropdown = getDropdown();
        const guid = dropdown && dropdown.value ? String(dropdown.value).trim() : '';
        if (!name && !id && !guid) return null;
        return {
            name: name || '',
            id: id || '',
            guid: guid || ''
        };
    }

    function isOnOriginCharacter(origin) {
        if (!origin) return false;
        if ((origin.name || origin.id) && personagemAtivoCorrespondeAoAlvo(origin)) {
            return true;
        }
        const dropdown = getDropdown();
        if (dropdown && origin.guid && String(dropdown.value || '').trim() === String(origin.guid).trim()) {
            return true;
        }
        return false;
    }

    function findGuidByName(name) {
        const dropdown = getDropdown();
        if (!dropdown) {
            return { guid: null, ambiguous: false, matches: [] };
        }
        const options = [...dropdown.options];
        const exact = options.find(option => namesMatch(option.text, name));
        if (exact) {
            return { guid: exact.value, ambiguous: false, matches: [normalizeLabel(exact.text)] };
        }
        const partialMatches = options.filter(option => configuredNameMatchesLabel(name, option.text));
        if (partialMatches.length === 1) {
            return { guid: partialMatches[0].value, ambiguous: false, matches: [normalizeLabel(partialMatches[0].text)] };
        }
        return {
            guid: null,
            ambiguous: partialMatches.length > 1,
            matches: partialMatches.map(option => normalizeLabel(option.text))
        };
    }

    function personagemAtivoCorrespondeAoAlvo(character) {
        if (!character) return false;
        const current = getCurrentCharName();
        if (!current) return false;

        const dropdown = getDropdown();
        const matchInfo = findGuidByName(character.name);
        if (matchInfo.ambiguous) {
            return false;
        }

        if (!configuredNameMatchesLabel(character.name, current)) {
            return false;
        }

        if (character.id) {
            const ativoId = lerIdPersonagemAtivoNaPagina();
            if (ativoId && ativoId !== character.id) {
                return false;
            }
        } else if (dropdown) {
            return Boolean(matchInfo.guid);
        }

        return true;
    }

    function isOnItemsPageFor(character, state = null) {
        if (!character || ehPaginaDeErroAcesso()) return false;
        const path = location.pathname || '';
        if (!/\/Character\/Items(?:\/\d+)?\/?$/i.test(path)) return false;

        const mUrl = path.match(/\/Character\/Items\/(\d+)(?:$|[/?#])/i);
        const urlId = mUrl && mUrl[1] ? mUrl[1] : '';

        if (character.id) {
            if (urlId) return urlId === String(character.id);
            return personagemAtivoCorrespondeAoAlvo(character);
        }

        if (urlId) {
            if (state && state.lastProcessedCharId && urlId === String(state.lastProcessedCharId)) {
                return false;
            }
            if (state && state.originChar && state.originChar.id && urlId === String(state.originChar.id) && !isOnOriginCharacter(state.originChar)) {
                return false;
            }
        }

        return personagemAtivoCorrespondeAoAlvo(character);
    }

    function trySwitchCharacter(guid) {
        const dropdown = getDropdown();
        const switchButton = getSwitchButton();
        if (!dropdown || !switchButton || !guid) {
            return false;
        }
        dropdown.value = guid;
        dropdown.dispatchEvent(new Event('change', { bubbles: true }));

        let controlName = switchButton.name || '';
        if (!controlName && dropdown.name) {
            controlName = dropdown.name.replace(/ddlCurrentCharacter$/, 'btnChangeCharacter');
        }

        const form = dropdown.form || document.forms[0];
        if (form && controlName) {
            const eventTarget = form.querySelector('input[name="__EVENTTARGET"]');
            const eventArgument = form.querySelector('input[name="__EVENTARGUMENT"]');
            if (eventTarget) eventTarget.value = controlName;
            if (eventArgument) eventArgument.value = '';
        }
        try {
            switchButton.click();
            return true;
        } catch { /* ignore */ }
        try {
            if (controlName && typeof window.__doPostBack === 'function') {
                window.__doPostBack(controlName, '');
                return true;
            }
        } catch { /* ignore */ }
        if (form) {
            try {
                form.submit();
                return true;
            } catch { /* ignore */ }
        }
        return false;
    }

    function getItemRows() {
        return [...document.querySelectorAll('tr')].filter(row => row.querySelector('a[href*="/ItemDetails/"]'));
    }

    function getRowItemName(row) {
        const link = row.querySelector('a[href*="/ItemDetails/"]');
        return link ? link.textContent.trim() : '';
    }

    function findUseButton(row) {
        return row.querySelector('input[title="Use"], input[title="Usar"], input[id$="_btnUse"], input[name$="$btnUse"]');
    }

    function getPageNames() {
        return getItemRows().map(getRowItemName).filter(Boolean);
    }

    function buildQueueFromPage() {
        const wantedList = getActiveList();
        const pageNames = getPageNames();
        const namesMap = new Map();

        for (const pageName of pageNames) {
            const key = normaliseItemName(pageName);
            if (!namesMap.has(key)) namesMap.set(key, []);
            namesMap.get(key).push(pageName);
        }

        const queue = [];
        const queuedPageNames = new Set();

        for (const canonical of uniq(wantedList)) {
            const aliases = getItemAliases(canonical);
            let matchedNames = [];
            for (const alias of aliases) {
                const matches = namesMap.get(normaliseItemName(alias));
                if (matches && matches.length) {
                    matchedNames = matches;
                    break;
                }
            }
            for (const pageName of matchedNames) {
                const pageKey = normaliseItemName(pageName);
                if (queuedPageNames.has(pageKey)) continue;
                queuedPageNames.add(pageKey);
                queue.push({ canonical, pageName });
            }
        }

        return queue;
    }

    function findRowByExactName(name) {
        const target = normaliseItemName(name);
        for (const row of getItemRows()) {
            if (normaliseItemName(getRowItemName(row)) === target) {
                return row;
            }
        }
        return null;
    }

    function detectarErroUsoNaPagina() {
        const seletores = [
            '#ppm-notifications',
            '.notification-error',
            '.error',
            '.warning',
            '.alert-danger',
            '.validation-summary-errors',
            '[id$="_pnlMessage"]'
        ];
        const textos = [];
        for (const sel of seletores) {
            document.querySelectorAll(sel).forEach(el => {
                const txt = String(el.textContent || '').replace(/\s+/g, ' ').trim();
                if (txt) textos.push(txt);
            });
        }
        const combinado = textos.join(' | ');
        if (!combinado) return '';
        if (/^(?:nenhuma\s+nova\s+informa[çc][ãa]o|no\s+new\s+information)/i.test(combinado)) return '';
        if (/erro|error|n[ãa]o\s+(?:pode|é\s+poss[íi]vel|foi\s+poss[íi]vel|consigo)|esperar|aguardar|cooldown|recarga|j[áa]\s+(?:usei|usou|utiliz)|already\s+used|cannot|couldn't|cansad|tired|ocupad|busy|imposs[íi]vel/i.test(combinado)) {
            return combinado.slice(0, 120);
        }
        return '';
    }

    function log(message) {
        lastStatusTime = new Date().toLocaleTimeString(currentLocale());
        lastStatusMessage = String(message || '');
        if (statusElement) {
            statusElement.innerHTML = `<b style="color:#93c5fd">[${escapeHtml(lastStatusTime)}]</b> ${escapeHtml(lastStatusMessage)}`;
        }
    }

    function retryOrSkip(state, message, skipFunction) {
        state.retries = (state.retries || 0) + 1;
        if (state.retries > MAX_RETRIES) {
            log(t('maxRetries', { message }));
            if (skipFunction) skipFunction();
            return;
        }
        setState(state);
        log(t('retry', { message, current: state.retries, max: MAX_RETRIES }));
        agendarTimer(execute, 1200);
    }

    function execute() {
        const state = getState();
        if (!state || !state.running) return;
        if (document.querySelector('input[id*="txtPassword" i], input[name*="txtPassword" i], input[type="password"]')) {
            stopRun();
            return;
        }
        const character = getCharacters()[state.charIndex];
        switch (state.step) {
            case 'switchChar':
                return stepSwitch(state, character);
            case 'goItems':
                return stepGoItems(state, character);
            case 'buildQueue':
                return stepBuildQueue(state, character);
            case 'useQueue':
                return stepUseQueue(state, character);
            case 'returnOrigin':
                return stepReturnOrigin(state);
            default:
                log(t('unknownStep', { step: state.step }));
        }
    }

    async function stepSwitch(state, character) {
        if (!isRunning()) return;
        if (!character) {
            finishRun(state);
            return;
        }

        await openMobileMenuIfNeeded();
        if (!isRunning()) return;

        const dropdown = await waitForElement(getDropdown);
        if (!isRunning()) return;

        if (!dropdown) {
            retryOrSkip(state, t('dropdownNotReady'), () => advanceChar(state));
            return;
        }

        if (personagemAtivoCorrespondeAoAlvo(character)) {
            if (!character.id) {
                const idDescoberto = lerIdPersonagemAtivoNaPagina();
                if (idDescoberto) atualizarIdPersonagemPorNome(character.name, idDescoberto);
            }
            log(t('alreadyOn', { name: character.name }));
            state.retries = 0;
            state.awaitingSwitchReload = false;
            state.step = 'goItems';
            setState(state);
            agendarTimer(execute, SWITCH_DELAY_MS);
            return;
        }

        if (/\/ChooseCharacter/i.test(location.pathname || '') && tentarEscolherNaPaginaSelecao(character.name, character.id)) {
            state.retries = 0;
            state.awaitingSwitchReload = true;
            state.step = 'switchChar';
            setState(state);
            return;
        }

        if (state.awaitingSwitchReload) {
            state.awaitingSwitchReload = false;
            retryOrSkip(state, t('switchMismatch', { name: character.name }), () => advanceChar(state));
            return;
        }

        const matchResult = findGuidByName(character.name);
        let guid = matchResult.guid;
        if (!guid) {
            const optSel = !matchResult.ambiguous ? encontrarOpcaoSelecaoNoDropdown(dropdown) : null;
            if (optSel && optSel.value) {
                guid = optSel.value;
            } else {
                if (matchResult.ambiguous) {
                    log(t('ambiguousName', { name: character.name, matches: matchResult.matches.join(', ') }));
                } else {
                    log(t('characterNotFound', { name: character.name }));
                }
                advanceChar(state);
                return;
            }
        }

        const switchButton = await waitForElement(getSwitchButton);
        if (!isRunning()) return;

        if (!switchButton) {
            retryOrSkip(state, t('switchButtonNotReady'), () => advanceChar(state));
            return;
        }

        log(t('switching', { name: character.name }));
        state.retries = 0;
        state.awaitingSwitchReload = true;
        state.step = 'switchChar';
        setState(state);

        scheduleAutomaticAction(() => {
            if (!trySwitchCharacter(guid)) {
                const latest = getState() || state;
                latest.awaitingSwitchReload = false;
                retryOrSkip(latest, t('switchFailed', { name: character.name }), () => advanceChar(latest));
            }
        });
    }

    function stepGoItems(state, character) {
        if (!isRunning()) return;
        if (!character) {
            finishRun(state);
            return;
        }

        const dropdown = getDropdown();
        if (dropdown && !personagemAtivoCorrespondeAoAlvo(character)) {
            state.step = 'switchChar';
            state.awaitingSwitchReload = false;
            setState(state);
            agendarTimer(execute, DELAY_MS);
            return;
        }

        if (!character.id) {
            const idDescoberto = lerIdPersonagemAtivoNaPagina();
            if (idDescoberto) {
                atualizarIdPersonagemPorNome(character.name, idDescoberto);
                character = { name: character.name, id: idDescoberto };
            }
        }

        if (isOnItemsPageFor(character, state)) {
            log(t('onItemsPage', { name: character.name }));
            state.retries = 0;
            state.step = 'buildQueue';
            setState(state);
            agendarTimer(execute, DELAY_MS);
            return;
        }

        let targetUrl = character.id
            ? (ITEMS_PAGE_BASE + character.id)
            : lerLinkItensAtivoNaPagina();

        if (!targetUrl && personagemAtivoCorrespondeAoAlvo(character)) {
            // Na página Bem-Vindo (ou sem #ppm-sidemenu após troca de personagem), /Character/Items abre os itens do char ativo
            targetUrl = '/World/Popmundo.aspx/Character/Items';
        }

        if (!targetUrl) {
            log(t('itemsUrlNotFound', { name: character.name }));
            advanceChar(state);
            return;
        }

        log(t('navigatingItems', { name: character.name }));
        state.retries = 0;
        state.step = 'buildQueue';
        setState(state);
        scheduleAutomaticAction(() => {
            location.href = targetUrl;
        });
    }

    function stepBuildQueue(state, character) {
        if (!isRunning()) return;
        if (!character) {
            finishRun(state);
            return;
        }
        if (!character.id) {
            const idDescoberto = lerIdPersonagemAtivoNaPagina();
            if (idDescoberto) {
                atualizarIdPersonagemPorNome(character.name, idDescoberto);
                character = { name: character.name, id: idDescoberto };
            }
        }

        if (!isOnItemsPageFor(character, state)) {
            state.step = 'goItems';
            setState(state);
            agendarTimer(execute, DELAY_MS);
            return;
        }

        const queue = buildQueueFromPage();
        state.pageQueue = queue.slice();
        state.retries = 0;
        if (!queue.length) {
            log(t('noMatchingItem', { name: character.name }));
            advanceChar(state);
            return;
        }

        log(t('queueBuilt', { name: character.name, count: queue.length }));
        state.step = 'useQueue';
        setState(state);
        agendarTimer(execute, DELAY_MS);
    }

    function stepUseQueue(state, character) {
        if (!isRunning()) return;
        if (!character) {
            finishRun(state);
            return;
        }
        if (!isOnItemsPageFor(character, state)) {
            state.step = 'goItems';
            setState(state);
            agendarTimer(execute, DELAY_MS);
            return;
        }

        const queue = Array.isArray(state.pageQueue) ? state.pageQueue : [];
        if (!queue.length) {
            log(t('finishedCharacter', { name: character.name }));
            advanceChar(state);
            return;
        }

        const nextItem = normaliseQueueEntry(queue[0]);
        const pageName = nextItem.pageName;
        const displayName = getItemDisplayName(nextItem.canonical);

        const row = findRowByExactName(pageName);
        if (!row) {
            log(t('queuedMissing', { item: displayName }));
            state.pageQueue.shift();
            state.retries = 0;
            setState(state);
            agendarTimer(execute, DELAY_MS);
            return;
        }

        const useButton = findUseButton(row);
        if (!useButton || useButton.disabled) {
            log(t('noUseButton', { item: displayName }));
            state.pageQueue.shift();
            state.retries = 0;
            setState(state);
            agendarTimer(execute, DELAY_MS);
            return;
        }

        log(t('usingItem', { item: displayName, name: character.name }));
        try {
            sessionStorage.setItem(SS_CLICKED, '1');
        } catch { /* ignore */ }
        state.retries = 0;
        setState(state);

        scheduleAutomaticAction(() => {
            try {
                useButton.click();
            } catch (error) {
                console.error('[Popmundo Utils][CharUsoItens] Falha ao clicar Usar:', error);
                const latest = getState() || state;
                try {
                    sessionStorage.removeItem(SS_CLICKED);
                } catch { /* ignore */ }
                latest.pageQueue.shift();
                setState(latest);
                agendarTimer(execute, DELAY_MS);
            }
        });
    }

    function continueAfterUseReload() {
        const state = getState();
        if (!state || !state.running || state.step !== 'useQueue') {
            return false;
        }
        let clicked = false;
        try {
            clicked = sessionStorage.getItem(SS_CLICKED) === '1';
        } catch { /* ignore */ }
        if (!clicked) return false;

        try {
            sessionStorage.removeItem(SS_CLICKED);
        } catch { /* ignore */ }

        if (Array.isArray(state.pageQueue) && state.pageQueue.length) {
            const used = normaliseQueueEntry(state.pageQueue.shift());
            setState(state);
            const itemLabel = getItemDisplayName(used.canonical);
            const motivoErro = detectarErroUsoNaPagina();
            if (motivoErro) {
                log(t('useRejectedContinuing', { item: itemLabel, reason: motivoErro }));
            } else {
                saveLastRunAt();
                log(t('usedContinuing', { item: itemLabel }));
            }
        }

        agendarTimer(execute, AFTER_RELOAD_MS);
        return true;
    }

    function advanceChar(state) {
        const atual = getCharacters()[state.charIndex];
        state.lastProcessedCharId = (atual && atual.id) || lerIdPersonagemAtivoNaPagina() || state.lastProcessedCharId || '';
        state.retries = 0;
        state.awaitingSwitchReload = false;
        state.pageQueue = [];
        state.charIndex++;
        if (state.charIndex >= getCharacters().length) {
            finishRun(state);
            return;
        }
        state.step = 'switchChar';
        setState(state);
        agendarTimer(execute, SWITCH_DELAY_MS);
    }

    function finalizeAndStopRun(state, returnedOrigin) {
        cancelarTimerAtivo();
        state.running = false;
        state.awaitingSwitchReload = false;
        state.charIndex = 0;
        state.step = 'done';
        state.pageQueue = [];
        state.retries = 0;
        setState(state);
        saveLastRunAt();
        if (returnedOrigin && state.originChar && state.originChar.name) {
            log(t('finishedAllReturned', { name: state.originChar.name }));
        } else {
            log(t('finishedAll'));
        }
        updateStartButton();
    }

    async function stepReturnOrigin(state) {
        if (!isRunning()) return;
        const origin = state && state.originChar;
        if (!origin || (!origin.name && !origin.guid && !origin.id)) {
            finalizeAndStopRun(state, false);
            return;
        }

        await openMobileMenuIfNeeded();
        if (!isRunning()) return;

        const dropdown = await waitForElement(getDropdown);
        if (!isRunning()) return;

        const label = origin.name || origin.id || origin.guid;
        if (!dropdown) {
            retryOrSkip(state, t('dropdownNotReady'), () => finalizeAndStopRun(state, false));
            return;
        }

        if (isOnOriginCharacter(origin)) {
            finalizeAndStopRun(state, true);
            return;
        }

        if (/\/ChooseCharacter/i.test(location.pathname || '') && tentarEscolherNaPaginaSelecao(origin.name || '', origin.id || '')) {
            state.retries = 0;
            state.awaitingSwitchReload = true;
            state.step = 'returnOrigin';
            setState(state);
            return;
        }

        if (state.awaitingSwitchReload) {
            state.awaitingSwitchReload = false;
            retryOrSkip(state, t('switchMismatch', { name: label }), () => finalizeAndStopRun(state, false));
            return;
        }

        let guid = '';
        if (origin.guid) {
            const hasGuidOption = Array.from(dropdown.options || []).some(
                (opt) => String(opt.value || '').trim() === String(origin.guid).trim()
            );
            if (hasGuidOption) guid = String(origin.guid).trim();
        }
        if (!guid && origin.name) {
            const matchResult = findGuidByName(origin.name);
            if (matchResult && matchResult.guid) guid = matchResult.guid;
        }
        if (!guid) {
            const optSel = encontrarOpcaoSelecaoNoDropdown(dropdown);
            if (optSel && optSel.value) {
                guid = optSel.value;
            } else {
                log(t('originCharNotFound', { name: label }));
                finalizeAndStopRun(state, false);
                return;
            }
        }

        const switchButton = await waitForElement(getSwitchButton);
        if (!isRunning()) return;

        if (!switchButton) {
            retryOrSkip(state, t('switchButtonNotReady'), () => finalizeAndStopRun(state, false));
            return;
        }

        log(t('returningOrigin', { name: label }));
        state.retries = 0;
        state.awaitingSwitchReload = true;
        state.step = 'returnOrigin';
        setState(state);

        scheduleAutomaticAction(() => {
            if (!trySwitchCharacter(guid)) {
                const latest = getState() || state;
                latest.awaitingSwitchReload = false;
                retryOrSkip(latest, t('switchFailed', { name: label }), () => finalizeAndStopRun(latest, false));
            }
        });
    }

    function finishRun(state) {
        const origin = state && state.originChar;
        if (origin && (origin.name || origin.guid || origin.id) && !isOnOriginCharacter(origin)) {
            state.retries = 0;
            state.awaitingSwitchReload = false;
            state.pageQueue = [];
            state.step = 'returnOrigin';
            setState(state);
            agendarTimer(execute, SWITCH_DELAY_MS);
            return;
        }
        finalizeAndStopRun(state, false);
    }

    function stopRun() {
        clearState();
        log(t('stopped'));
        updateStartButton();
    }

    function refreshCharacterEditor(editorText = null) {
        const characters = getCharacters();
        if (charactersTextarea) {
            charactersTextarea.value = editorText === null ? charactersToText(characters) : editorText;
        }
        if (charactersCountElement) {
            charactersCountElement.textContent = t('savedCount', { count: characters.length });
        }
    }

    function importarPersonagensDaConta() {
        const dropdown = getDropdown();
        const encontrados = [];
        const atuais = getCharacters();
        const mapaIdPorNome = new Map();

        atuais.forEach(c => {
            if (c.id) mapaIdPorNome.set(c.name.toLowerCase(), c.id);
        });

        document.querySelectorAll('a[href*="/Character/"]').forEach(a => {
            const m = (a.getAttribute('href') || '').match(/\/Character\/(?:Items\/)?(\d+)(?:[/?#]|$)/i);
            if (!m || !m[1]) return;
            const nomeLink = cleanCharacterName(a.textContent);
            if (nomeLink && nomeLink.length >= 2 && !/^(?:personagem|character|itens|items)$/i.test(nomeLink)) {
                mapaIdPorNome.set(nomeLink.toLowerCase(), m[1]);
            }
        });

        const idAtivo = lerIdPersonagemAtivoNaPagina();
        const nomeAtivo = getCurrentCharName();
        if (idAtivo && nomeAtivo) {
            mapaIdPorNome.set(nomeAtivo.toLowerCase(), idAtivo);
        }

        if (dropdown && dropdown.options && dropdown.options.length > 0) {
            Array.from(dropdown.options).forEach(opt => {
                const nome = normalizeLabel(opt.text);
                if (ehOpcaoSelecaoInvalida(nome, opt.value)) return;
                const id = mapaIdPorNome.get(nome.toLowerCase()) || '';
                encontrados.push({ name: nome, id });
            });
        }

        if (encontrados.length === 0) {
            if (charactersMessageElement) {
                charactersMessageElement.style.color = STYLE.warningText;
                charactersMessageElement.textContent = t('importUnavailable');
            }
            return;
        }

        const mesclados = setCharacters([...atuais, ...encontrados]);
        if (charactersTextarea) {
            charactersTextarea.value = charactersToText(mesclados);
        }
        if (charactersCountElement) {
            charactersCountElement.textContent = t('savedCount', { count: mesclados.length });
        }
        if (charactersMessageElement) {
            charactersMessageElement.style.color = '#86efac';
            charactersMessageElement.textContent = t('importedCount', { count: encontrados.length });
        }
    }

    function saveCharacterEditor() {
        if (!charactersTextarea) return;
        const parsed = parseCharactersText(charactersTextarea.value);
        if (parsed.errors.length) {
            if (charactersMessageElement) {
                charactersMessageElement.style.color = STYLE.warningText;
                charactersMessageElement.textContent = parsed.errors.slice(0, 3).join(' • ');
            }
            return;
        }
        if (!parsed.characters.length) {
            if (charactersMessageElement) {
                charactersMessageElement.style.color = STYLE.warningText;
                charactersMessageElement.textContent = t('addAtLeastOne');
            }
            return;
        }
        const saved = setCharacters(parsed.characters);
        charactersTextarea.value = charactersToText(saved);
        if (charactersCountElement) {
            charactersCountElement.textContent = t('savedCount', { count: saved.length });
        }
        if (charactersMessageElement) {
            charactersMessageElement.style.color = '#86efac';
            charactersMessageElement.textContent = t('charactersSaved', { count: saved.length });
        }

        const state = getState();
        if (state && state.running) {
            state.charIndex = 0;
            state.step = 'switchChar';
            state.awaitingSwitchReload = false;
            state.retries = 0;
            state.pageQueue = [];
            setState(state);
            log(t('characterListUpdated'));
            agendarTimer(execute, DELAY_MS);
        }
    }

    function makeButtonCSS(background) {
        return `
            width:100%;
            padding:7px 8px;
            border:1px solid rgba(255,255,255,0.14);
            border-radius:7px;
            background:${background};
            color:#ffffff;
            font-weight:700;
            font-size:10.5px;
            cursor:pointer;
            box-sizing:border-box;
        `;
    }

    function buildBodyMarkup() {
        const modes = getModes();
        return `
            <div style="background:${STYLE.cardBg};border:${STYLE.border};border-radius:8px;padding:8px;margin-bottom:8px;">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:5px;">
                    <strong style="font-size:11px;color:#ffffff;">${escapeHtml(t('characters'))}</strong>
                    <span id="ppm-item-character-count" style="font-size:10px;color:${STYLE.subtext};"></span>
                </div>

                <textarea
                    id="ppm-item-characters"
                    spellcheck="false"
                    placeholder="Mark Abousher&#10;Melanie Abousher | 374074"
                    style="width:100%;height:78px;box-sizing:border-box;padding:6px 8px;border:${STYLE.border};border-radius:7px;background:#12151e;color:${STYLE.text};font-family:${STYLE.font};font-size:11px;resize:vertical;outline:none;"
                ></textarea>

                <div style="margin-top:5px;color:${STYLE.subtext};font-size:10px;line-height:1.35;">
                    ${t('charactersHelp')}
                </div>

                <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:7px;">
                    <button id="ppm-item-import-characters" type="button" style="${makeButtonCSS('#252b3b')}">
                        ${escapeHtml(t('importAccount'))}
                    </button>
                    <button id="ppm-item-save-characters" class="pmu-dark-contrast-btn" type="button" style="${makeButtonCSS(STYLE.btnSecondary)}">
                        ${escapeHtml(t('save'))}
                    </button>
                </div>

                <div id="ppm-item-character-message" style="min-height:14px;margin-top:5px;color:${STYLE.subtext};font-size:10px;line-height:1.3;"></div>

                <div id="ppm-item-last-run-box" style="margin-top:6px;padding:6px 8px;border:${STYLE.border};border-radius:7px;background:#12151e;font-size:10.5px;line-height:1.35;"></div>
            </div>

            <div id="ppm-item-status" style="background:#12151e;border:${STYLE.border};border-radius:8px;padding:7px 8px;min-height:32px;line-height:1.4;font-size:11px;margin-bottom:8px;word-break:break-word;color:${STYLE.text};"></div>

            <div style="background:${STYLE.cardBg};border:${STYLE.border};border-radius:8px;padding:8px;margin-bottom:8px;line-height:1.4;">
                <label style="display:flex;align-items:center;gap:7px;font-size:11px;color:#ffffff;cursor:pointer;">
                    <input id="ppm-mode-extra1" type="checkbox" ${modes.extra1 ? 'checked' : ''} style="transform:scale(1.08);">
                    <span>${escapeHtml(t('extra1Only'))}</span>
                </label>

                <label style="display:flex;align-items:center;gap:7px;margin-top:6px;font-size:11px;color:#ffffff;cursor:pointer;">
                    <input id="ppm-mode-extra2" type="checkbox" ${modes.extra2 ? 'checked' : ''} style="transform:scale(1.08);">
                    <span>${escapeHtml(t('extra2Only'))}</span>
                </label>

                <div style="margin-top:6px;color:${STYLE.subtext};font-size:10px;line-height:1.35;">
                    ${escapeHtml(t('directoryDefault'))}
                    <br>
                    ${escapeHtml(t('optionalExplanation'))}
                </div>
            </div>

            <div style="background:${STYLE.cardBg};border:${STYLE.border};border-radius:8px;padding:8px;margin-bottom:8px;">
                <div style="padding:6px 8px;border:${STYLE.warningBorder};border-radius:6px;background:${STYLE.warningBg};color:${STYLE.warningText};font-size:10px;font-weight:600;line-height:1.35;">
                    ⚠ ${escapeHtml(t('warning'))}
                </div>

                <div style="margin-top:6px;color:${STYLE.subtext};font-size:10px;">
                    ${escapeHtml(t('listHint'))}
                </div>

                ${itemListMarkup(t('directory'), DIRECTORY)}
                ${customListMarkup()}
                ${itemListMarkup(t('extra1'), EXTRA_1)}
                ${itemListMarkup(t('extra2'), EXTRA_2)}
            </div>

            <button id="ppm-item-start" class="pmu-primary-action-btn${isRunning() ? ' is-running' : ''}" type="button" style="${makeButtonCSS(isRunning() ? STYLE.btnStop : STYLE.btnStart)}">
                ${escapeHtml(isRunning() ? t('stop') : t('start'))}
            </button>

            <div style="margin-top:8px;padding-top:6px;border-top:1px solid #2b3142;text-align:center;font-size:10px;color:#9ca3af;">
                ${tUtils('Atualizado por Arcilio (Criado por Amarita)', 'Updated by Arcilio (Created by Amarita)')}
            </div>
        `;
    }

    function customListMarkup() {
        const customList = getCustomItems();
        return `
            <details id="ppm-item-custom-details" style="margin-top:6px;border:${STYLE.border};border-radius:7px;background:#181b22;overflow:hidden;">
                <summary style="padding:6px 8px;cursor:pointer;font-weight:700;font-size:11px;color:${STYLE.text};user-select:none;">
                    ${escapeHtml(t('custom'))} (${customList.length})
                </summary>
                <div id="ppm-item-custom-body" style="max-height:145px;overflow-y:auto;padding:6px 8px;border-top:${STYLE.border};color:${STYLE.subtext};font-size:10px;line-height:1.45;"></div>
            </details>
        `;
    }

    function itemListMarkup(title, list) {
        const displayItems = list.map(getItemDisplayName);
        return `
            <details style="margin-top:6px;border:${STYLE.border};border-radius:7px;background:#181b22;overflow:hidden;">
                <summary style="padding:6px 8px;cursor:pointer;font-weight:700;font-size:11px;color:${STYLE.text};user-select:none;">
                    ${escapeHtml(title)} (${displayItems.length})
                </summary>
                <div style="max-height:145px;overflow-y:auto;padding:6px 8px;border-top:${STYLE.border};color:${STYLE.subtext};font-size:10px;line-height:1.45;">
                    ${displayItems.map(item => `• ${escapeHtml(item)}`).join('<br>')}
                </div>
            </details>
        `;
    }

    function updateStartButton() {
        const button = document.getElementById('ppm-item-start');
        if (!button) return;
        button.classList.toggle('is-running', isRunning());
        if (isRunning()) {
            button.textContent = t('stop');
            button.style.background = STYLE.btnStop;
        } else {
            button.textContent = t('start');
            button.style.background = STYLE.btnStart;
        }
    }

    function updateStatusFromState() {
        if (!statusElement) return;
        if (lastStatusMessage && lastStatusTime) {
            statusElement.innerHTML = `<b style="color:#93c5fd">[${escapeHtml(lastStatusTime)}]</b> ${escapeHtml(lastStatusMessage)}`;
            return;
        }
        const state = getState();
        if (!state || !state.running) {
            log(t('ready'));
            return;
        }
        if (state.step === 'returnOrigin' && state.originChar && (state.originChar.name || state.originChar.id || state.originChar.guid)) {
            log(t('returningOrigin', { name: state.originChar.name || state.originChar.id || state.originChar.guid }));
            return;
        }
        const character = getCharacters()[state.charIndex];
        if (!character) {
            log(t('resumingStep', { step: state.step }));
            return;
        }
        if (state.step === 'useQueue') {
            log(t('resumingQueue', { name: character.name, count: state.pageQueue.length }));
            return;
        }
        log(t('resumingFor', { step: state.step, name: character.name }));
    }

    function rebuildIfRunning() {
        const state = getState();
        if (!state || !state.running) return;
        if (state.step === 'buildQueue' || state.step === 'useQueue') {
            state.step = 'buildQueue';
            state.pageQueue = [];
            state.retries = 0;
            setState(state);
            log(t('modeChanged'));
            agendarTimer(execute, DELAY_MS);
        }
    }

    function bindBodyEvents() {
        if (!containerBody) return;

        const btnImport = containerBody.querySelector('#ppm-item-import-characters');
        if (btnImport) {
            btnImport.addEventListener('click', event => {
                event.preventDefault();
                event.stopPropagation();
                importarPersonagensDaConta();
            });
        }

        const btnSave = containerBody.querySelector('#ppm-item-save-characters');
        if (btnSave) {
            btnSave.addEventListener('click', event => {
                event.preventDefault();
                event.stopPropagation();
                saveCharacterEditor();
            });
        }

        const extraOne = containerBody.querySelector('#ppm-mode-extra1');
        const extraTwo = containerBody.querySelector('#ppm-mode-extra2');

        if (extraOne && extraTwo) {
            extraOne.addEventListener('change', () => {
                if (extraOne.checked) extraTwo.checked = false;
                setModes({ extra1: extraOne.checked, extra2: extraTwo.checked });
                syncItemInclusionBadges();
                rebuildIfRunning();
            });

            extraTwo.addEventListener('change', () => {
                if (extraTwo.checked) extraOne.checked = false;
                setModes({ extra1: extraOne.checked, extra2: extraTwo.checked });
                syncItemInclusionBadges();
                rebuildIfRunning();
            });
        }

        const btnStart = containerBody.querySelector('#ppm-item-start');
        if (btnStart) {
            btnStart.addEventListener('click', event => {
                event.preventDefault();
                event.stopPropagation();
                if (isRunning()) {
                    stopRun();
                    return;
                }
                const characters = getCharacters();
                if (!characters.length) {
                    log(t('noSavedCharacters'));
                    return;
                }
                const recordedOrigin = store.get(K_ORIGIN_CHAR, null);
                const liveOrigin = captureCurrentCharacterSnapshot();
                const originChar = (recordedOrigin && (recordedOrigin.name || recordedOrigin.guid || recordedOrigin.id))
                    ? recordedOrigin
                    : liveOrigin;
                const state = {
                    running: true,
                    awaitingSwitchReload: false,
                    charIndex: 0,
                    step: 'switchChar',
                    retries: 0,
                    pageQueue: [],
                    originChar
                };
                setState(state);
                try {
                    sessionStorage.removeItem(SS_CLICKED);
                } catch { /* ignore */ }
                log(t('starting'));
                updateStartButton();
                agendarTimer(execute, DELAY_MS);
            });
        }
    }

    function renderBody(editorDraft = null) {
        if (!containerBody) return;
        containerBody.innerHTML = buildBodyMarkup();
        statusElement = containerBody.querySelector('#ppm-item-status');
        lastRunElement = containerBody.querySelector('#ppm-item-last-run-box');
        charactersTextarea = containerBody.querySelector('#ppm-item-characters');
        charactersCountElement = containerBody.querySelector('#ppm-item-character-count');
        charactersMessageElement = containerBody.querySelector('#ppm-item-character-message');
        refreshCharacterEditor(editorDraft);
        refreshCustomListUi();
        bindBodyEvents();
        updateLastRunDisplay();
        updateStartButton();
        updateStatusFromState();
        syncItemInclusionBadges();
    }

    function iniciarSegundoPlano() {
        if (!visibilityBound) {
            visibilityBound = true;
            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState === 'visible' && isRunning() && activeTimerId === null) {
                    agendarTimer(execute, DELAY_MS);
                }
            });
        }
        if (bootStarted) return;
        bootStarted = true;

        if (continueAfterUseReload()) {
            return;
        }
        if (isRunning()) {
            agendarTimer(execute, DELAY_MS);
        }
    }

    function desmontar() {
        if (instanciaAtiva && typeof instanciaAtiva.desmontar === 'function') {
            instanciaAtiva.desmontar();
        }
    }

    function montar(opcoes = {}) {
        if (instanciaAtiva && typeof instanciaAtiva.desmontar === 'function') {
            instanciaAtiva.desmontar();
        }

        if (!isRunning()) {
            const originSnap = captureCurrentCharacterSnapshot();
            if (originSnap) {
                store.set(K_ORIGIN_CHAR, originSnap);
            }
        }

        iniciarSegundoPlano();

        const janelaShell = criarJanelaModuloDireita(
            ID_JANELA_MODULO,
            t('panelTitle'),
            '#ec4899',
            () => {
                if (isRunning()) {
                    stopRun();
                }
                desmontar();
                if (typeof opcoes.onFechar === 'function') opcoes.onFechar();
            }
        );
        if (!janelaShell) return null;

        janelaShell.janela.style.width = '336px';
        activeShell = janelaShell;
        containerBody = janelaShell.corpo;
        renderBody();

        if (lastRunTimerId !== null) {
            clearInterval(lastRunTimerId);
        }
        lastRunTimerId = setInterval(() => {
            updateLastRunDisplay();
        }, 30000);

        const controlador = {
            elemento: janelaShell.janela,
            desmontar() {
                if (lastRunTimerId !== null) {
                    clearInterval(lastRunTimerId);
                    lastRunTimerId = null;
                }
                removeItemInclusionBadges();
                closeConfirmIncludeModal();
                containerBody = null;
                activeShell = null;
                statusElement = null;
                lastRunElement = null;
                charactersTextarea = null;
                charactersCountElement = null;
                charactersMessageElement = null;
                janelaShell.destruir();
                if (instanciaAtiva === controlador) {
                    instanciaAtiva = null;
                }
            }
        };

        instanciaAtiva = controlador;
        return controlador;
    }

    function setIdioma() {
        if (activeShell && typeof activeShell.definirTitulo === 'function') {
            activeShell.definirTitulo(t('panelTitle'));
        }
        if (containerBody) {
            const editorDraft = charactersTextarea ? charactersTextarea.value : null;
            renderBody(editorDraft);
        }
    }

    return {
        id: 'char-uso-itens',
        get nome() {
            return tUtils('Char - Uso de Itens', 'Char - Item Auto-Use');
        },
        get nomeSelecao() {
            return tUtils('Char - Uso de Itens (Diário)', 'Char - Item Auto-Use (Daily)');
        },
        get descricao() {
            return tUtils(
                'Percorre os personagens salvos e usa automaticamente os itens das listas Diretório e Personalizado, ou Extra 1/Extra 2 quando escolhidos.',
                'Cycles through saved characters and automatically uses items from Directory and Custom lists, or Extra 1/Extra 2 when selected.'
            );
        },
        corDestaque: '#ec4899',
        iniciarSegundoPlano,
        setIdioma,
        montar,
        desmontar,
        exportBackup() {
            return {
                customItems: getCustomItems()
            };
        },
        importBackup(data) {
            if (!data || !Array.isArray(data.customItems)) return false;
            setCustomItems(data.customItems);
            refreshCustomListUi();
            syncItemInclusionBadges();
            return true;
        }
    };
}

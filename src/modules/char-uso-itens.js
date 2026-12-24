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
    const SS_CLICKED = 'ppm_char_item_auto_clicked_v5';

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
            directoryDefault: 'Both unchecked = Directory mode.',
            optionalExplanation: 'Extra 1 and Extra 2 contain optional items. Enable one only when you want every item from that list to be used.',
            warning: 'Every item in the selected list will be used. Check the three lists carefully before starting.',
            directory: 'Directory',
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
            characterListUpdated: 'Character list updated. Restarting from the first character...',
            resumingStep: 'Resuming: {step}',
            resumingQueue: 'Resuming: {name} ({count} left)',
            resumingFor: 'Resuming: {step} for {name}',
            modeChanged: 'Mode changed. Rebuilding queue...'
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
            directoryDefault: 'Ambas desmarcadas = modo Diretório.',
            optionalExplanation: 'Extra 1 e Extra 2 contêm itens opcionais. Ative somente uma delas quando quiser usar todos os itens daquela lista.',
            warning: 'Todos os itens da lista selecionada serão usados. Confira as três listas com atenção antes de iniciar.',
            directory: 'Diretório',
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
            characterListUpdated: 'Lista de personagens atualizada. Reiniciando pelo primeiro personagem...',
            resumingStep: 'Retomando: {step}',
            resumingQueue: 'Retomando: {name} ({count} restante(s))',
            resumingFor: 'Retomando: {step} para {name}',
            modeChanged: 'Modo alterado. Recriando a fila...'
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
    let bootStarted = false;
    let visibilityBound = false;
    let instanciaAtiva = null;
    let activeShell = null;
    let lastStatusMessage = '';
    let lastStatusTime = '';

    let containerBody = null;
    let statusElement = null;
    let charactersTextarea = null;
    let charactersCountElement = null;
    let charactersMessageElement = null;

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

    function cleanCharacterName(name) {
        return String(name || '').replace(/\s+/g, ' ').trim();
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

    function getActiveList() {
        const modes = getModes();
        if (modes.extra1) return EXTRA_1.slice();
        if (modes.extra2) return EXTRA_2.slice();
        return DIRECTORY.slice();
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
        return String(text || '')
            .replace(/\s*\(\d+\s+(?:new|unread)\s+message(?:s)?\)\s*$/i, '')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function namesMatch(first, second) {
        return normalizeLabel(first).toLowerCase() === normalizeLabel(second).toLowerCase();
    }

    function configuredNameMatchesLabel(configuredName, dropdownLabel) {
        const configured = normalizeLabel(configuredName).toLowerCase();
        const label = normalizeLabel(dropdownLabel).toLowerCase();
        if (!configured || !label) return false;
        if (configured === label) return true;
        return label.startsWith(`${configured} `);
    }

    function getCurrentCharName() {
        const dropdown = getDropdown();
        if (!dropdown) return null;
        const selected = dropdown.options[dropdown.selectedIndex];
        return selected ? normalizeLabel(selected.text) : null;
    }

    function lerIdPersonagemAtivoNaPagina() {
        const sidemenu = document.getElementById('ppm-sidemenu');
        const escopo = sidemenu || document.body;
        if (escopo) {
            const linkItems = escopo.querySelector('a[href*="/Character/Items/"]');
            if (linkItems) {
                const m = (linkItems.getAttribute('href') || '').match(/\/Character\/Items\/(\d+)(?:[/?#]|$)/i);
                if (m && m[1]) return m[1];
            }
            if (sidemenu) {
                const linksChar = Array.from(sidemenu.querySelectorAll('a[href*="/Character/"]'));
                for (const a of linksChar) {
                    const m = (a.getAttribute('href') || '').match(/\/Character\/(?:Items\/)?(\d+)(?:[/?#]|$)/i);
                    if (m && m[1]) return m[1];
                }
            }
        }
        const mPath = (window.location.pathname || '').match(/\/Character\/(?:Items\/)?(\d+)(?:\/|$)/i);
        return mPath && mPath[1] ? mPath[1] : '';
    }

    function lerLinkItensAtivoNaPagina() {
        const sidemenu = document.getElementById('ppm-sidemenu');
        if (sidemenu) {
            const a = sidemenu.querySelector('a[href*="/Character/Items/"]');
            if (a && a.getAttribute('href')) return a.getAttribute('href');
        }
        return '';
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

    function isOnItemsPageFor(character) {
        if (!character) return false;
        if (character.id) {
            return location.pathname.includes(`/Character/Items/${character.id}`);
        }
        return /\/Character\/Items\/\d+/i.test(location.pathname || '') && personagemAtivoCorrespondeAoAlvo(character);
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

        if (state.awaitingSwitchReload) {
            state.awaitingSwitchReload = false;
            retryOrSkip(state, t('switchMismatch', { name: character.name }), () => advanceChar(state));
            return;
        }

        const matchResult = findGuidByName(character.name);
        const guid = matchResult.guid;
        if (!guid) {
            if (matchResult.ambiguous) {
                log(t('ambiguousName', { name: character.name, matches: matchResult.matches.join(', ') }));
            } else {
                log(t('characterNotFound', { name: character.name }));
            }
            advanceChar(state);
            return;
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

        if (isOnItemsPageFor(character)) {
            log(t('onItemsPage', { name: character.name }));
            state.retries = 0;
            state.step = 'buildQueue';
            setState(state);
            agendarTimer(execute, DELAY_MS);
            return;
        }

        const targetUrl = character.id
            ? (ITEMS_PAGE_BASE + character.id)
            : lerLinkItensAtivoNaPagina();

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

        if (!isOnItemsPageFor(character)) {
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
        if (!isOnItemsPageFor(character)) {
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
                log(t('usedContinuing', { item: itemLabel }));
            }
        }

        agendarTimer(execute, AFTER_RELOAD_MS);
        return true;
    }

    function advanceChar(state) {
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

    function finishRun(state) {
        cancelarTimerAtivo();
        state.running = false;
        state.awaitingSwitchReload = false;
        state.charIndex = 0;
        state.step = 'done';
        state.pageQueue = [];
        state.retries = 0;
        setState(state);
        log(t('finishedAll'));
        updateStartButton();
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
                rebuildIfRunning();
            });

            extraTwo.addEventListener('change', () => {
                if (extraTwo.checked) extraOne.checked = false;
                setModes({ extra1: extraOne.checked, extra2: extraTwo.checked });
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
                const state = {
                    running: true,
                    awaitingSwitchReload: false,
                    charIndex: 0,
                    step: 'switchChar',
                    retries: 0,
                    pageQueue: []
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
        charactersTextarea = containerBody.querySelector('#ppm-item-characters');
        charactersCountElement = containerBody.querySelector('#ppm-item-character-count');
        charactersMessageElement = containerBody.querySelector('#ppm-item-character-message');
        refreshCharacterEditor(editorDraft);
        bindBodyEvents();
        updateStartButton();
        updateStatusFromState();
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

        const controlador = {
            elemento: janelaShell.janela,
            desmontar() {
                containerBody = null;
                activeShell = null;
                statusElement = null;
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
        get descricao() {
            return tUtils(
                'Percorre os personagens salvos e usa automaticamente os itens das listas Diretório, Extra 1 ou Extra 2 com suporte PT-BR/EN e pausa segura.',
                'Cycles through saved characters and automatically uses items from Directory, Extra 1, or Extra 2 lists with PT-BR/EN support and safe cooldown.'
            );
        },
        corDestaque: '#ec4899',
        iniciarSegundoPlano,
        setIdioma,
        montar,
        desmontar
    };
}

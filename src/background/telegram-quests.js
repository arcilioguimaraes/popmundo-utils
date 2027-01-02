import { tUtils, fmtUtils, ehIngles, localeUtils } from '../core/i18n.js';
import { registrarProvedorBackup } from '../core/backup.js';

// =========================================================================
// MÓDULO ISOLADO 5: Quests & Conquistas (oculto na caixa de seleção;
// aberto pelo botão "Guias" no painel principal)
// =========================================================================
export const ModuloTelegramQuests = (() => {
    const WIDGET_ID = 'ppm-utils-tg-quests-top';
    const STORAGE_WINDOW_KEY = 'ppm_utils_tg_quests_window_state_v1';
    const STORAGE_DATA_KEY = 'ppm_tg_quests_chars_progress_v1';
    const STORAGE_GAME_CHAR_KEY = 'ppm_tg_last_synced_game_char_v1';

    const QUESTS = [
        { nome: 'A Letra Escarlate', nomeEn: 'The Scarlet Letter', slug: 'ppmaletraescarlate' },
        { nome: 'Casca Mole', nomeEn: 'Soft Shell', slug: 'ppmcascamole' },
        { nome: 'Covil de Zumbis / Terror e Provocação', nomeEn: 'Zombie Lair / Terror & Provocation', slug: 'ppmcovildezumbis' },
        { nome: 'Dia de Santa Kobe', nomeEn: "Saint Kobe's Day", slug: 'ppmdiadesantakobe' },
        { nome: 'Segredos do Fundo do Mar', nomeEn: 'Secrets of the Deep Sea', slug: 'ppmsegredosdomar' },
        { nome: 'Sete Mares', nomeEn: 'Seven Seas', slug: 'ppmsetemares' },
        { nome: 'Torre Infernal', nomeEn: 'Infernal Tower', slug: 'TorreInfernal_PPM' },
        { nome: 'Visitei Antenora / Quem poderá nos ajudar?', nomeEn: 'Visited Antenora / Who Can Help Us?', slug: 'ppmantenora' },
        { nome: 'Wasteland', nomeEn: 'Wasteland', slug: 'ppmwasteland' }
    ];

    function obterNomeQuest(quest) {
        if (!quest) return '';
        return ehIngles() ? (quest.nomeEn || quest.nome) : quest.nome;
    }

    function obterQuestsOrdenadas() {
        const loc = localeUtils();
        return [...QUESTS].sort((a, b) => obterNomeQuest(a).localeCompare(obterNomeQuest(b), loc));
    }

    const CONQUISTAS_EN = {
        '10 fotografias publicadas': '10 Photographs published.',
        '10 operações do GATE bem sucedidas': 'Ten successful SWAT operations.',
        '10 pichações visíveis e contando!': '10 visible tags and counting!',
        '100 artigos publicados': '100 articles published',
        '100 fotografias publicadas': '100 Photographs published.',
        '100 operações do GATE bem sucedidas': '100 successful SWAT operations.',
        '100 pichações minhas visíveis neste momento. Eu domino este mundo!': '100 of my tags currently visible. I own this town!',
        '100 produções sobrenaturais': '100 Perfect Productions',
        '2° lugar no Festival': '2nd in the Festival',
        '200 artigos publicados': '200 Articles Published',
        '25 artigos publicados': '25 articles published',
        '2º lugar no Big Bang!': '2nd in the Big Bang!',
        '2º melhor do gênero no Big Bang': '2nd of Genre in the Big Bang',
        '3° lugar no Festival': '3rd in the Festival',
        '300 artigos publicados': '300 Articles Published',
        '320GB': '320GB',
        '3º lugar no Big Bang!': '3rd in the Big Bang!',
        '3º melhor do gênero no Big Bang': '3rd of Genre in the Big Bang',
        '400 artigos publicados': '400 Articles Published',
        '5 artigos publicados': '5 published articles',
        '500 artigos publicados': '500 Articles Published',
        '5000 dias!': '5000 days!',
        'A Conquista': 'The Achievement',
        'A erva-daninha flamejante': 'The Flaming Tumbleweed',
        'A estrela iridescente': 'The Iridescent Star',
        'A Letra Escarlate': 'The Scarlet Letter',
        'A Nevasca de 85': 'The Blizzard of 85',
        'A nevasca de 91': 'The Blizzard of 91',
        'A Nevasca de 98': 'The Blizzard of 98',
        'A Ordem dos Segredos': 'The Order of Secrets',
        'À Procura dos Setes!': 'Looking for Sevens!',
        'Aberração Alada': 'Winged Monstrosity',
        'Acertei cinco números na loteria municipal': 'Five correct numbers in the city lottery',
        'Acertei o Vencedor do Festival!': 'Picked the Festival Winner!',
        'Acertei quatro números na loteria municipal': 'Four correct numbers in the city lottery',
        'Acertei três números na loteria municipal': 'Matched three numbers in the city lottery',
        'Acertei três ou mais números na loteria municipal por 15 vezes': 'Had three or more correct numbers the city lottery 15 times',
        'Ajudei em uma nova descoberta científica': 'Contributed to a scientific breakthrough.',
        'Álbum mais vendido': 'Best Selling Full Length Album',
        'Alcancei a posição #2 na lista "Quem está no topo?"': 'Was rated #2 on the Who Is Winning list',
        'Alcancei a posição #3 na lista "Quem está no topo?"': 'Was rated #3 on the Who Is Winning list',
        'Alcancei a posição #5 na lista "Quem está no topo?"': 'Was rated #5 on the Who Is Winning list',
        'Amém Kobe, Habemus Chave!': 'Amen Kobe, We Have the Key!',
        'Ao infinito e além': 'Above and Beyond',
        'Apaguei 10 incêndios': 'Put out ten fires',
        'Apaguei 100 incêndios': 'Put out 100 fires',
        'Apaguei meu primeiro incêndio': 'Put out my first fire',
        'Assalto à Hill Street': 'Hill Street Heist',
        'Atravessei a floresta': 'Crossed the forest',
        'Aventureiros Épicos #1': 'Epic Adventurers #1',
        'Aventureiros Épicos #2': 'Epic Adventurers #2',
        'Banda de garagem': 'Garage Band',
        'Bardo lendário': 'Fabled Bard',
        'Bardos Lendários de Fantasia': 'Fabled Bards of Fantasia',
        'Bodas de Algodão': 'Cotton Anniversary',
        'Bodas de Estanho': 'Tin Anniversary',
        'Bodas de Madeira': 'Wood Anniversary',
        'Bodas de Ouro': 'Gold Wedding Anniversary',
        'Bodas de Platina': 'Platinum Wedding Anniversary',
        'Bodas de Prata': 'Silver Wedding Anniversary',
        'Bodas de Unobtanium': 'Unobtanium Wedding Anniversary',
        'Bodas de Vinho': 'Wine Anniversary',
        'Bon Voyage!': 'Bon Voyage!',
        'Caçador de monstros': 'Monster Hunter',
        'Caçador de monstros lendário': 'Legendary Monster Hunter',
        'Cacei 1 novo jogador': 'Head hunted 1 new player',
        'Cacei 10 novos jogadores': 'Head hunted 10 new players',
        'Cachorro no Cio!': 'Dog in Heat!',
        'Cantus Cactus Viginti': 'Cantus Cactus Viginti',
        'Cara, Cadê Minha Conquista?': 'Dude, Where\'s My Achievement?',
        'Casca grossa': 'Hard Boiled',
        'Casca Mole': 'Soft Shell',
        'Casei!': 'Got Married!',
        'Celebrei 10 cerimônias de casamento': 'Performed 10 marriage ceremonies',
        'Celebrei 100 cerimônias de casamento': 'Performed 100 marriage ceremonies',
        'Celebrei minha primeira cerimônia de casamento': 'Performed my first marriage ceremony',
        'Celebrei o Ano Novo': 'Celebrated New Year',
        'Celebrei o Dia dos Namorados': 'Celebrated Valentine\'s Day',
        'Celebrei o Halloween': 'Celebrated Halloween',
        'Coletei 100 autógrafos': 'Collected 100 autographs',
        'Coletei 1000 autógrafos': 'Collected 1000 autographs',
        'Coletei 2000 autógrafos': 'Collected 2000 autographs',
        'Coletei 500 autógrafos': 'Collected 500 autographs',
        'Coletei meu primeiro autógrafo': 'Collected my first autograph',
        'Com o pé na cova': 'One Foot in the Grave',
        'Comecei uma companhia': 'Started a company for the first time.',
        'Completei 10 assaltos': 'Completed 10 heists',
        'Completei 10 desafios': 'Completed 10 challenges',
        'Completei 100 assaltos': 'Completed 100 heists',
        'Completei 100 desafios': 'Turned in 100 challenges',
        'Completei 1000 assaltos': 'Completed 1000 heists',
        'Completei 25 desafios': 'Completed 25 challenges',
        'Completei 5 desafios': 'Completed 5 challenges',
        'Completei 50 desafios': 'Completed 50 challenges',
        'Completei 500 assaltos': 'Completed 500 heists',
        'Completei meu primeiro assalto': 'Completed my first heist',
        'Completei meu primeiro desafio': 'Completed my first challenge',
        'Completei meu primeiro guia': 'Completed my first guide',
        'Completei os Desejos da Mamãe': 'Completed Mama\'s Wishes',
        'Completei um mandato como Chefe de Justiça': 'Served an entire term as Chief Justice',
        'Completei um mandato como Prefeito(a)': 'Served an entire term as Mayor',
        'Completei uma turnê COLOSSAL': 'Completed a God Smacking World Tour',
        'Completei uma turnê excelente': 'Completed a great tour',
        'Completei uma Turnê Mundial': 'Completed a World Tour',
        'Completei uma turnê sobrenatural': 'Completed a supernatural tour',
        'Completei uma turnê SURREAL': 'Completed a GSG World Tour',
        'Composição para iniciantes': 'Songwriting for beginners',
        'Compositor de um a-side mais vendido': 'Composer of a best-selling A-side',
        'Compositor de um b-side mais vendido': 'Composer of a best-selling B-side',
        'Compositor em um álbum mais vendido': 'Composer on a best-selling album',
        'Compus 10 grandes sucessos!': 'Wrote 10 big hits!',
        'Compus 25 grandes sucessos!': 'Composed 25 hits!',
        'Compus 5 grandes sucessos!': 'Wrote 5 big hits!',
        'Compus 50 grandes sucessos!': 'Composed 50 hits!',
        'Compus meu primeiro grande sucesso!': 'Wrote my first big hit!',
        'Conhecimento é poder': 'Knowledge is power',
        'Conquista Pro Bono': 'Pro Bono Achievement',
        'Conteúdo especial publicado': 'Special Content Contributor',
        'Coroa de Atlântida': 'Crown of Atlantis',
        'Covil de Zumbis': 'Zombie Lair',
        'Criei um clube social': 'Created a social club',
        'Crime Farmacêutico': 'Pharmaceutical Felony',
        'Criminoso procurado': 'Wanted criminal',
        'Cruzei o deserto': 'Crossed the desert',
        'Curei 100 pacientes': 'Cured 100 patients',
        'Curei 1000 pacientes': 'Cured 1000 patients',
        'Curei meu primeiro paciente': 'Healed my first patient',
        'Daqui até a eternidade': 'From Here to Eternity',
        'Decoração de ferro de bravura': 'Iron Decoration of Valor',
        'Dei 10 festas de lançamento': 'Threw 10 release parties',
        'Dei 25 festas de lançamento': 'Threw 25 release parties',
        'Dei 50 festas de lançamento': 'Threw 50 release parties',
        'Dei minha primeira festa de lançamento': 'Hosted my first release party',
        'Delírio congelante de 144': 'Frostveil Madness of 144',
        'Descanse em paz': 'Rest in Peace',
        'Descobri 10 tesouros!': 'Discovered 10 treasures!',
        'Descobri 20 tesouros!': 'Discovered 20 treasures!',
        'Descobri 5 tesouros!': 'Discovered 5 treasures!',
        'Descobri meu primeiro tesouro!': 'Discovered my first treasure!',
        'Descobri uma variedade de doença antes desconhecida': 'Discovered a previously unknown strain of disease',
        'Descobridor dos Sete Mares': 'Discoverer of the Seven Seas',
        'Desfrutei de 10 prazeres diferentes do Kobe Sutra': 'Enjoyed 10 different Kobe Sutra pleasures',
        'Desfrutei de 20 prazeres diferentes do Kobe Sutra': 'Enjoyed 20 different Kobe Sutra pleasures',
        'Desfrutei de 5 prazeres diferentes do Kobe Sutra': 'Enjoyed 5 different Kobe Sutra pleasures',
        'Desfrutei de 60 prazeres diferentes do Kobe Sutra': 'Enjoyed 60 different Kobe Sutra pleasures',
        'Desfrutei do Kobe Sutra pela primeira vez': 'Enjoyed the Kobe Sutra for the first time',
        'Desvendei 10 mistérios!': 'Solved 10 mysteries!',
        'Desvendei 20 mistérios!': 'Solved 20 mysteries!',
        'Desvendei 5 mistérios!': 'Solved 5 mysteries!',
        'Desvendei meu primeiro mistério!': 'Solved my first mystery!',
        'Determinei o destino do Kraken': 'Determined the fate of the Kraken',
        'Discente na Universidade Bubba': 'Bubba University Alumni',
        'Disco de diamante - 2.500.000 discos vendidos': 'Diamond Record - 2,500,000 albums sold',
        'Disco de ouro - 500.000 discos vendidos': 'Gold Record - 500,000 albums sold',
        'Disco de platina - 1.000.000 discos vendidos': 'Platinum Album - 1000000 records sold',
        'Doidão 420': 'Stoner 420',
        'Dominei La Casa de Papel': 'Mastered La Casa de Papel',
        'Dominei minha primeira manobra!': 'Mastered my first trick!',
        'Dominei todas as manobras do livro!': 'Mastered every trick in the book!',
        'Drogas são ruins, taokei.': 'Drugs are bad, mkay.',
        'Efeito dominó': 'Domino Effect',
        'Em Ma Baker confiamos': 'In Ma Baker We Trust',
        'Embaixador do jogo': 'Game Ambassador',
        'Emblema de Gratidão dos Desenvolvedores': 'Developer\'s Gear of Gratitude',
        'Encomenda Postal': 'Going Postal',
        'Encontrei a agulha!': 'Found the needle!',
        'Encontrei a Verdadeira Beleza': 'Found True Beauty',
        'Encontrei o Amor Verdadeiro': 'Found True Love',
        'Enfrentei meus medos': 'Faced My Fears',
        'Entidade do Rock\'n\'Rolla': 'The Ayatollah of Rock and Rolla',
        'Entrei em um Clube Social': 'Joined a Social Club',
        'Entrei no TOP 10 na lista "Quem está no topo?"': 'Got into the TOP 10 Who Is Winning list',
        'Entrei para o Mile High Club': 'Joined the Mile High Club',
        'Escalei a montanha': 'Climbed the mountain',
        'Escapei da prisão': 'Broke out of jail',
        'Escapei do braço forte da lei': 'Escaped the long arm of the law',
        'Escapei do braço forte da lei pela 100ª vez': 'Escaped the long arm of the law for the 100th time.',
        'Escapei do braço forte da lei pela 10ª vez': 'Escaped the long arm of the law for the tenth time.',
        'Espionagem corporativa': 'Corporate Espionage',
        'Espírito natalino': 'Christmas Spirit',
        'Espírito natalino II': 'Christmas Spirit II',
        'Espírito natalino III': 'Spirit of Christmas III',
        'Estrela do Natal 150': 'Christmas Star 150',
        'Eu ajudo o jogo!': 'I support the game!',
        'Eu não tenho medo de zumbis': 'I Ain\'t Afraid of No Zombies',
        'Explorador de masmorras': 'Dungeon Explorer',
        'Figuras Históricas': 'Historical Figures',
        'Fiquem todos calmos, isto é um assalto!': 'Everybody be cool, this is a robbery!',
        'Fiz amor pela primeira vez com o amor da minha vida': 'Made love for the first time with the love of my life',
        'Fiz Hang Ten em toda parte!': 'Hung Ten Everywhere!',
        'Fiz meu primeiro show': 'Played my first show',
        'Fiz meu primeiro show decente': 'Played my first decent show',
        'Fiz meu primeiro show excelente': 'Played my first great show',
        'Fiz meu primeiro show para 10000 pessoas': 'Played my first show for 10,000 people',
        'Fiz meu primeiro show para mais de 100 pessoas': 'Played my first show for over 100 people',
        'Fiz meu primeiro show para mais de 1000 pessoas': 'Played my first show for over 1,000 people',
        'Fiz meu primeiro show sobrenatural': 'Played my first supernatural show',
        'Fiz meu primeiro show sublime': 'Played my first sublime show',
        'Fiz meu primeiro show SURREAL': 'Performed my first GOD SMACKINGLY GLORIOUS concert',
        'Fiz minha primeira manobra!': 'Landed my first trick!',
        'Fiz sexo grupal pela primeira vez': 'Had group sex for the first time',
        'Fiz todas as manobras do livro!': 'Landed every trick in the book!',
        'Flawless Bank Job World Tour': 'Flawless Bank Job World Tour',
        'Foi por um triz... mas pelo menos eu previ um dos top 5 competidores!': 'Close but no cigar... but at least I predicted a top 5 contender!',
        'Free Bird': 'Free Bird',
        'Fui a uma festa de lançamento': 'Went to a release party',
        'Fui promovido(a) de Vice-Prefeito(a) a Prefeito(a)': 'Was promoted from Vice Mayor to Mayor',
        'Ganhei o Big Bang!': 'Won the Big Bang!',
        'Grande Mestre!': 'The Grand Master!',
        'Gravei meu primeiro clipe': 'Recorded my first music video',
        'Gravei minha primeira música em estúdio': 'Recorded my first song in a studio',
        'Guarde-o em segredo e a salvo!': 'Keep it secret, keep it safe!',
        'Guerreiro da estrada': 'Road Warrior',
        'Guerreiro lendário': 'Fabled Warrior',
        'Guerreiros Lendários de Fantasia': 'Legendary Fantasy Warriors',
        'Hall da Fama Popmundiano': 'Popmundo Hall of Fame',
        'Hall Infame do The Great Heist': 'Great Heist Hall of Infamy',
        'Hang Ten em 10 praias': 'Hung Ten at 10 beaches',
        'Hang Ten em 20 praias': 'Hung Ten at 20 beaches',
        'Hang Ten em 30 praias': 'Hung Ten at 30 beaches',
        'Hang Ten em 40 praias': 'Hung Ten at 40 beaches',
        'Hang Ten!': 'Hang Ten!',
        'Heróis da Torre Infernal': 'Heroes of the Towering Inferno',
        'High Maintenance': 'High Maintenance',
        'High Times': 'High Times',
        'Hoje é festa lá no meu apê': 'It\'s my party and I\'ll cry if I want to',
        'Ignis Fatuus': 'The Will-o\'-the-Wisp',
        'Inimigo público': 'Public Enemy',
        'Inimigo público #1': 'Public Enemy #1',
        'Inimigo público #2': 'Public Enemy #2',
        'Inimigo público #3': 'Public Enemy #3',
        'Invadi o Fort Melvin': 'Raided Fort Melvin',
        'Invadi uma festa de lançamento': 'Crashed a release party',
        'Já vai tarde!': 'Good riddance!',
        'Jogador Nº 1': 'Player #1',
        'Jogos de Inverno - Ano 124': 'Winter Games - Year 124',
        'Joguei na loteria municipal': 'Played the city lottery',
        'Julguei 100 casos': 'Judged 100 verdicts',
        'Julguei 1000 casos': 'Judged 1000 verdicts',
        'Julguei meu primeiro caso': 'Judged my first verdict.',
        'Lá e de volta outra vez': 'There and Back Again',
        'Lá e de volta outra vez, de novo': 'There and Back Again, Again',
        'Ladino lendário': 'Fabled Thief',
        'Ladinos Lendários de Fantasia': 'Legendary Fantasy Rogues',
        'Lágrimas na Chuva': 'Tears in Rain',
        'Lancei meu primeiro disco': 'Released my first album',
        'Lancei meu primeiro single': 'Released my first single',
        'Legionários do Submundo': 'Netherworld Legionnaires',
        'Lenda de Wasteland': 'Wasteland Legend',
        'Limite do baralho atingido': 'Reached my Hand Limit.',
        'Mãe, eu tô no "Altas Horas"': 'Mom, I\'m on "Altas Horas"',
        'Mãe, eu tô no "Bom Dia"': 'Mom, I\'m on "Bom Dia"',
        'Mãe, eu tô no "Cultura Livre"': 'Mom, I\'m on "Cultura Livre"',
        'Mãe, eu tô no "Garotas Rebeldes"': 'Mom, I\'m on "Garotas Rebeldes"',
        'Mãe, eu tô no "Popânico"': 'Mom, I\'m on "Popânico"',
        'Mãe, eu tô no "Qual É a Música?"': 'Mom, I\'m on "Qual É a Música?"',
        'Mago lendário': 'Fabled Wizard',
        'Magos Lendários de Fantasia': 'Legendary Fantasy Mages',
        'Mais procurado pelo FBI': 'FBI\'s Most Wanted',
        'Maravilhas em mosaico': 'Mosaic Marvels',
        'Mate o Kraken!': 'Kill the Kraken!',
        'Matei 100 zumbis': 'Killed 100 zombies',
        'Matei 1000 zumbis': 'Killed 1,000 zombies',
        'Matei 128000 zumbis': '128000 zombies killed',
        'Matei 16000 zumbis': 'Killed 16,000 zombies',
        'Matei 2000 zumbis': 'Killed 2,000 zombies',
        'Matei 32000 zumbis': 'Killed 32,000 zombies',
        'Matei 4000 zumbis': 'Killed 4,000 zombies',
        'Matei 500 zumbis': 'Killed 500 zombies',
        'Matei 64000 zumbis': 'Killed 64,000 zombies',
        'Matei 8000 zumbis': 'Killed 8,000 zombies',
        'Matei meu primeiro zumbi': 'Killed my first zombie',
        'Me tornei pai/mãe': 'Became a parent',
        'Medalha de bronze de bravura': 'Bronze Medal of Valor',
        'Medalha de ouro de bravura': 'Gold Medal of Valor',
        'Medalha de prata de bravura': 'Silver Medal of Valor',
        'Melhor do gênero no Big Bang!': 'Best of Genre in the Big Bang!',
        'Melhor Show do Ano': 'Best Show of the Year',
        'Mergulhador Profano': 'Profane Diver',
        'Mestre do Kobe Sutra': 'Kobe Sutra Master',
        'Mestre do Kobe Sutra Avançado': 'Advanced Kobe Sutra Master',
        'Minha banda alcançou o #1 na parada de vídeos': 'My band reached #1 on the video chart',
        'Minha banda alcançou o #1 nas paradas das rádios': 'My band became #1 on the radio chart',
        'Minha banda alcançou o Top-10 da parada de vídeos': 'My band reached the Top 10 Video chart',
        'Minha banda alcançou o Top-10 das paradas das rádios': 'My band reached the Top 10 Radio chart',
        'Minha banda alcançou o Top-40 da parada de vídeos': 'My band reached the Top 40 Video chart',
        'Minha banda alcançou o Top-40 das paradas das rádios': 'My band reached Top-40 on the radio charts',
        'Minha bola de cristal não é tão cristalina': 'My crystal ball ain\'t so crystal clear',
        'Minha primeira operação do GATE bem sucedida': 'My first successful SWAT operation.',
        'Minhas únicas fronteiras são as do coração': 'My land\'s only borders lie around my heart',
        'Não passe pelo ponto de partida, não colete $200': 'Do Not Pass Go, Do Not Collect $200',
        'Não poupei despesas!': 'Spared No Expense!',
        'Nec Plus Ultra': 'Nec Plus Ultra',
        'Nota 1000 em xadrez': 'Reached a chess rating of 1000',
        'Nota 1500 em xadrez': 'Reached a chess rating of 1500',
        'Nota 2000 em xadrez': 'Reached a chess rating of 2000',
        'Nota 2500 em xadrez': 'Reached a chess rating of 2500',
        'O Alquimista': 'The Alchemist',
        'O Cacto Cantor': 'The Singing Cactus',
        'O Crime Perfeito': 'The Perfect Crime',
        'O Diabo foi para a Georgia': 'The Devil Went Down to Georgia',
        'O Ladrão Natalino de 104': 'The Christmas Thief of 104',
        'O show tem que continuar!': 'The Show Must Go On!',
        'Oito Dias na Semana!': 'Eight Days a Week!',
        'Orgulho da Ma Baker': 'Ma Baker\'s Pride',
        'Paraíso Frustrado!': 'Paradise Foiled!',
        'Participei de 100 atividades': 'Participated in 100 activities',
        'Participei de 25 atividades': 'Participated in 25 activities',
        'Participei de 5 atividades': 'Participated in 5 activities',
        'Participei no beta e tudo o que consegui foi essa conquista ridícula': 'Participated in a beta and all I got was this lousy achievement',
        'Pega fogo cabaré': 'Burn Baby Burn',
        'Perigo invisível': 'Under the Radar',
        'Perigo invisível II': 'Under the Radar II',
        'Perigo invisível III': 'Under the Radar III',
        'Pesadelo a 20.000 pés': 'Nightmare at 20,000 Feet',
        'Pierre Hotel é o próximo!': 'Let\'s do Pierre Hotel next!',
        'Playlist perfeita': 'Perfect Playlist',
        'Pop\'o\'gheddon': 'Pop\'o\'gheddon',
        'Prendi 100 criminosos': 'Arrested 100 criminals',
        'Prendi 1000 criminosos': 'Arrested 1000 criminals',
        'Prendi um criminoso': 'Arrested my first criminal.',
        'Primeira fotografia publicada': 'First published photograph',
        'Procurado em 10 cidades': 'Wanted in 10 cities',
        'Procurado em 20 cidades': 'Wanted in 20 cities',
        'Procurado em 40 cidades': 'Wanted in 40 cities',
        'Procurado em 5 cidades': 'Wanted in 5 cities',
        'Produção sobrenatural': 'Supernatural production',
        'Produtor de um a-side mais vendido': 'Producer on a Best Selling A-Side',
        'Produtor de um b-side mais vendido': 'Producer on a Best Selling B-Side',
        'Produtor em um álbum mais vendido': 'Producer on a best-selling album',
        'Produzi minha primeira faixa': 'Produced my first track',
        'Profissa do Zombie Dash': 'Zombie Dash Pro',
        'Propus um combate': 'Threw Down the Gauntlet',
        'Quase ganhei o Popopalooza': 'Almost won the Popopalooza',
        'Quem poderá nos ajudar?': 'Who Can Help Us?',
        'Recebi a Tríade do Popmundo': 'Awarded the Popmundo Triad',
        'Recibo em braile': 'Braille Receipt',
        'Recibo Excelsior': 'Excelsior Receipt',
        'Resgate Lunar': 'Lunar Rescue',
        'Resgatei um prisioneiro': 'Rescued a Jailbird',
        'RESPEITO! Pichei minha primeira marca': 'RESPECT! Sprayed my first tag',
        'Roubei um item': 'Stole an item for the first time.',
        'Roubo ao arquivo do diabo': 'Robbed the Devil\'s Archive',
        'Saiba quando descartá-las': 'Know when to fold \'em',
        'Saiba quando segurá-las': 'Know when to hold \'em',
        'Salve o Kraken!': 'Save the Kraken!',
        'Segredos do fundo do mar': 'Secrets of the Deep',
        'Sete da Sorte!': 'Lucky Number Seven!',
        'Single de diamante - 6.000.000 de cópias vendidas': 'Diamond Single - 6000000 copies sold',
        'Single de ouro - 1.000.000 de cópias vendidas': 'Gold Single - 1,000,000 copies sold',
        'Single de platina - 2.000.000 de cópias vendidas': 'Platinum Single - 2,000,000 copies sold',
        'Single mais vendido': 'Best-selling single',
        'Sobrevivente do Whamageddon': 'Whamageddon Survivor',
        'Sobrevivi à quinta rodada do Popopalooza': 'I survived round five of the Popopalooza',
        'Sobrevivi ao 720 Flip Voador!': 'Survived the Flying 720 Flip!',
        'Soltei um coelho na natureza!': 'Set a rabbit free in the wild!',
        'Som Livre': 'His Master\'s Voice',
        'Starchild': 'Starchild',
        'Suave na Nave': 'Smooth Sailing',
        'Terror e Provação': 'Terror and Ordeal',
        'The Bank Job': 'The Bank Job',
        'The Hoff': 'The Hoff',
        'The Office': 'The Office',
        'Thomas Crown vai ao museu': 'Thomas Crown Goes to the Museum',
        'Time do Kraken': 'Team Kraken',
        'Time do Nautilus': 'Team Nautilus',
        'Tomb Raider': 'Tomb Raider',
        'Top 10 num combate de espionagem corporativa': 'Top 10 Corporate Espionage Gauntlet Award',
        'Top 10 num combate de espionagem de escritório': 'Top 10 Office Espionage Gauntlet Award',
        'Top 10 num combate de roubo a banco': 'Top 10 Bank Job Gauntlet Award',
        'Top 10 num combate de roubo a estúdio de gravação': 'Top 10 Record Studio Gauntlet Award',
        'Top 10 num combate de roubo à Hill Street': 'Top 10 Hill Street Gauntlet Award',
        'Top 10 num combate de roubo a hospital': 'Top 10 Hospital Heist Gauntlet Award',
        'Top 10 num combate de roubo a hotel': 'Top 10 Hotel Robbery Gauntlet Award',
        'Top 10 num combate de roubo aos correios': 'Top 10 Mail Robbery Gauntlet Award',
        'Top 10 num combate de roubo de obras de arte': 'Top 10 Art Theft Gauntlet Award',
        'Top 10 num combate de roubo de túmulos': 'Top 10 Tomb Raider Gauntlet Award',
        'Toquei em 10 cidades com minha banda': 'Played in 10 cities with my band',
        'Toquei em 100 shows': 'Played 100 shows',
        'Toquei em 1000 shows': 'Played 1,000 shows',
        'Toquei em 15 cidades com minha banda': 'Played in 15 cities with my band',
        'Toquei em 2000 shows': 'Performed 2000 Shows',
        'Toquei em 25 cidades com minha banda': 'Played in 25 cities with my band',
        'Toquei em 3000 shows': 'Performed 3000 Shows',
        'Toquei em 35 cidades com minha banda': 'Played in 35 cities with my band',
        'Toquei em 5 cidades com minha banda': 'Played in 5 cities with my band',
        'Toquei em 500 shows': 'Played 500 shows',
        'Toquei no Festival': 'Played in the festival',
        'Tornei-me Chefe de Polícia': 'Became Chief of Police',
        'Tornei-me chefe de um Clube Social': 'Became leader of a Social Club',
        'Tornei-me o artista #1': 'Became the #1 artist',
        'Tornei-me VIP': 'Became VIP',
        'Três Setes!': 'Three Sevens!',
        'Tríades do Popmundo #1': 'Popmundo Triads #1',
        'Tríades do Popmundo #2': 'Popmundo Triads Nr. 2',
        'Última banda a resistir': 'Last Band Standing',
        'Uma situação espinhosa': 'A Prickly Predicament',
        'Usei a saída mais fácil': 'Took the Easy Way Out',
        'Vencedor num combate de espionagem corporativa': 'Corporate Espionage Gauntlet Winner!',
        'Vencedor num combate de espionagem de escritório': 'Office Espionage Gauntlet Winner!',
        'Vencedor num combate de roubo a banco': 'Bank Job Gauntlet Winner!',
        'Vencedor num combate de roubo a estúdio de gravação': 'Record Studio Gauntlet Winner!',
        'Vencedor num combate de roubo à Hill Street': 'Hill Street Gauntlet Winner!',
        'Vencedor num combate de roubo a hospital': 'Hospital Heist Gauntlet Winner!',
        'Vencedor num combate de roubo a hotel': 'Hotel Robbery Gauntlet Winner!',
        'Vencedor num combate de roubo aos correios': 'Mail Robbery Gauntlet Winner!',
        'Vencedor num combate de roubo de obras de arte': 'Art Theft Gauntlet Winner!',
        'Vencedor num combate de roubo de túmulos': 'Tomb Raider Gauntlet Winner!',
        'Venci minha primeira partida de xadrez': 'Won my first ranked chess game',
        'Venci o Festival': 'Won the Festival',
        'Vendi a alma há 1 ano': 'Sold my soul 1 year ago',
        'Vendi a alma há 1 mês': 'Sold my soul 1 month ago',
        'Vendi a alma há 1 semana': 'Sold my soul 1 week ago',
        'Vendi a alma há 10 anos!': 'Played the game 10 years!',
        'Vendi a alma há 12 anos!': 'Played the game 12 years!',
        'Vendi a alma há 14 anos!': 'Played the game 14 years!',
        'Vendi a alma há 16 anos!': 'Played the game 16 years!',
        'Vendi a alma há 18 anos!': 'Played the game 18 years!',
        'Vendi a alma há 2 anos': 'Sold my soul 2 years ago',
        'Vendi a alma há 20 anos!': 'Played the game 20 years!',
        'Vendi a alma há 4 anos': 'Sold my soul 4 years ago',
        'Vendi a alma há 6 anos': 'Sold my soul 6 years ago',
        'Vendi a alma há 8 anos': 'Played the game 8 years',
        'Vida de pirata!': 'A Pirate\'s Life!',
        'Vilões Infames #1': 'Infamous Villains #1',
        'Vilões Infames #2': 'Infamous Villains Nr. 2',
        'Visitei a Terra dos Mortos': 'Visited the Land of the Dead',
        'Visitei Antenora': 'Visited Antenora',
        'Visitei o Shifty Underground Club': 'Visited the Shifty Underground Club',
        'Viva La Revolución!': 'Viva La Revolución!',
        'Voadores do Polo Norte': 'North Pole Flyers'
    };

    function obterNomeConquista(chavePt) {
        return ehIngles() ? (CONQUISTAS_EN[chavePt] || chavePt) : chavePt;
    }

    const CONQUISTAS_TODAS = [
        '10 fotografias publicadas',
        '10 operações do GATE bem sucedidas',
        '10 pichações visíveis e contando!',
        '100 artigos publicados',
        '100 fotografias publicadas',
        '100 operações do GATE bem sucedidas',
        '100 pichações minhas visíveis neste momento. Eu domino este mundo!',
        '100 produções sobrenaturais',
        '2° lugar no Festival',
        '200 artigos publicados',
        '25 artigos publicados',
        '2º lugar no Big Bang!',
        '2º melhor do gênero no Big Bang',
        '3° lugar no Festival',
        '300 artigos publicados',
        '320GB',
        '3º lugar no Big Bang!',
        '3º melhor do gênero no Big Bang',
        '400 artigos publicados',
        '5 artigos publicados',
        '500 artigos publicados',
        '5000 dias!',
        'A Conquista',
        'A erva-daninha flamejante',
        'A estrela iridescente',
        'A Letra Escarlate',
        'A Nevasca de 85',
        'A nevasca de 91',
        'A Nevasca de 98',
        'A Ordem dos Segredos',
        'À Procura dos Setes!',
        'Aberração Alada',
        'Acertei cinco números na loteria municipal',
        'Acertei o Vencedor do Festival!',
        'Acertei quatro números na loteria municipal',
        'Acertei três números na loteria municipal',
        'Acertei três ou mais números na loteria municipal por 15 vezes',
        'Ajudei em uma nova descoberta científica',
        'Álbum mais vendido',
        'Alcancei a posição #2 na lista "Quem está no topo?"',
        'Alcancei a posição #3 na lista "Quem está no topo?"',
        'Alcancei a posição #5 na lista "Quem está no topo?"',
        'Amém Kobe, Habemus Chave!',
        'Ao infinito e além',
        'Apaguei 10 incêndios',
        'Apaguei 100 incêndios',
        'Apaguei meu primeiro incêndio',
        'Assalto à Hill Street',
        'Atravessei a floresta',
        'Aventureiros Épicos #1',
        'Aventureiros Épicos #2',
        'Banda de garagem',
        'Bardo lendário',
        'Bardos Lendários de Fantasia',
        'Bodas de Algodão',
        'Bodas de Estanho',
        'Bodas de Madeira',
        'Bodas de Ouro',
        'Bodas de Platina',
        'Bodas de Prata',
        'Bodas de Unobtanium',
        'Bodas de Vinho',
        'Bon Voyage!',
        'Caçador de monstros',
        'Caçador de monstros lendário',
        'Cacei 1 novo jogador',
        'Cacei 10 novos jogadores',
        'Cachorro no Cio!',
        'Cantus Cactus Viginti',
        'Cara, Cadê Minha Conquista?',
        'Casca grossa',
        'Casca Mole',
        'Casei!',
        'Celebrei 10 cerimônias de casamento',
        'Celebrei 100 cerimônias de casamento',
        'Celebrei minha primeira cerimônia de casamento',
        'Celebrei o Ano Novo',
        'Celebrei o Dia dos Namorados',
        'Celebrei o Halloween',
        'Coletei 100 autógrafos',
        'Coletei 1000 autógrafos',
        'Coletei 2000 autógrafos',
        'Coletei 500 autógrafos',
        'Coletei meu primeiro autógrafo',
        'Com o pé na cova',
        'Comecei uma companhia',
        'Completei 10 assaltos',
        'Completei 10 desafios',
        'Completei 100 assaltos',
        'Completei 100 desafios',
        'Completei 1000 assaltos',
        'Completei 25 desafios',
        'Completei 5 desafios',
        'Completei 50 desafios',
        'Completei 500 assaltos',
        'Completei meu primeiro assalto',
        'Completei meu primeiro desafio',
        'Completei meu primeiro guia',
        'Completei os Desejos da Mamãe',
        'Completei um mandato como Chefe de Justiça',
        'Completei um mandato como Prefeito(a)',
        'Completei uma turnê COLOSSAL',
        'Completei uma turnê excelente',
        'Completei uma Turnê Mundial',
        'Completei uma turnê sobrenatural',
        'Completei uma turnê SURREAL',
        'Composição para iniciantes',
        'Compositor de um a-side mais vendido',
        'Compositor de um b-side mais vendido',
        'Compositor em um álbum mais vendido',
        'Compus 10 grandes sucessos!',
        'Compus 25 grandes sucessos!',
        'Compus 5 grandes sucessos!',
        'Compus 50 grandes sucessos!',
        'Compus meu primeiro grande sucesso!',
        'Conhecimento é poder',
        'Conquista Pro Bono',
        'Conteúdo especial publicado',
        'Coroa de Atlântida',
        'Covil de Zumbis',
        'Criei um clube social',
        'Crime Farmacêutico',
        'Criminoso procurado',
        'Cruzei o deserto',
        'Curei 100 pacientes',
        'Curei 1000 pacientes',
        'Curei meu primeiro paciente',
        'Daqui até a eternidade',
        'Decoração de ferro de bravura',
        'Dei 10 festas de lançamento',
        'Dei 25 festas de lançamento',
        'Dei 50 festas de lançamento',
        'Dei minha primeira festa de lançamento',
        'Delírio congelante de 144',
        'Descanse em paz',
        'Descobri 10 tesouros!',
        'Descobri 20 tesouros!',
        'Descobri 5 tesouros!',
        'Descobri meu primeiro tesouro!',
        'Descobri uma variedade de doença antes desconhecida',
        'Descobridor dos Sete Mares',
        'Desfrutei de 10 prazeres diferentes do Kobe Sutra',
        'Desfrutei de 20 prazeres diferentes do Kobe Sutra',
        'Desfrutei de 5 prazeres diferentes do Kobe Sutra',
        'Desfrutei de 60 prazeres diferentes do Kobe Sutra',
        'Desfrutei do Kobe Sutra pela primeira vez',
        'Desvendei 10 mistérios!',
        'Desvendei 20 mistérios!',
        'Desvendei 5 mistérios!',
        'Desvendei meu primeiro mistério!',
        'Determinei o destino do Kraken',
        'Discente na Universidade Bubba',
        'Disco de diamante - 2.500.000 discos vendidos',
        'Disco de ouro - 500.000 discos vendidos',
        'Disco de platina - 1.000.000 discos vendidos',
        'Doidão 420',
        'Dominei La Casa de Papel',
        'Dominei minha primeira manobra!',
        'Dominei todas as manobras do livro!',
        'Drogas são ruins, taokei.',
        'Efeito dominó',
        'Em Ma Baker confiamos',
        'Embaixador do jogo',
        'Emblema de Gratidão dos Desenvolvedores',
        'Encomenda Postal',
        'Encontrei a agulha!',
        'Encontrei a Verdadeira Beleza',
        'Encontrei o Amor Verdadeiro',
        'Enfrentei meus medos',
        'Entidade do Rock\'n\'Rolla',
        'Entrei em um Clube Social',
        'Entrei no TOP 10 na lista "Quem está no topo?"',
        'Entrei para o Mile High Club',
        'Escalei a montanha',
        'Escapei da prisão',
        'Escapei do braço forte da lei',
        'Escapei do braço forte da lei pela 100ª vez',
        'Escapei do braço forte da lei pela 10ª vez',
        'Espionagem corporativa',
        'Espírito natalino',
        'Espírito natalino II',
        'Espírito natalino III',
        'Estrela do Natal 150',
        'Eu ajudo o jogo!',
        'Eu não tenho medo de zumbis',
        'Explorador de masmorras',
        'Figuras Históricas',
        'Fiquem todos calmos, isto é um assalto!',
        'Fiz amor pela primeira vez com o amor da minha vida',
        'Fiz Hang Ten em toda parte!',
        'Fiz meu primeiro show',
        'Fiz meu primeiro show decente',
        'Fiz meu primeiro show excelente',
        'Fiz meu primeiro show para 10000 pessoas',
        'Fiz meu primeiro show para mais de 100 pessoas',
        'Fiz meu primeiro show para mais de 1000 pessoas',
        'Fiz meu primeiro show sobrenatural',
        'Fiz meu primeiro show sublime',
        'Fiz meu primeiro show SURREAL',
        'Fiz minha primeira manobra!',
        'Fiz sexo grupal pela primeira vez',
        'Fiz todas as manobras do livro!',
        'Flawless Bank Job World Tour',
        'Foi por um triz... mas pelo menos eu previ um dos top 5 competidores!',
        'Free Bird',
        'Fui a uma festa de lançamento',
        'Fui promovido(a) de Vice-Prefeito(a) a Prefeito(a)',
        'Ganhei o Big Bang!',
        'Grande Mestre!',
        'Gravei meu primeiro clipe',
        'Gravei minha primeira música em estúdio',
        'Guarde-o em segredo e a salvo!',
        'Guerreiro da estrada',
        'Guerreiro lendário',
        'Guerreiros Lendários de Fantasia',
        'Hall da Fama Popmundiano',
        'Hall Infame do The Great Heist',
        'Hang Ten em 10 praias',
        'Hang Ten em 20 praias',
        'Hang Ten em 30 praias',
        'Hang Ten em 40 praias',
        'Hang Ten!',
        'Heróis da Torre Infernal',
        'High Maintenance',
        'High Times',
        'Hoje é festa lá no meu apê',
        'Ignis Fatuus',
        'Inimigo público',
        'Inimigo público #1',
        'Inimigo público #2',
        'Inimigo público #3',
        'Invadi o Fort Melvin',
        'Invadi uma festa de lançamento',
        'Já vai tarde!',
        'Jogador Nº 1',
        'Jogos de Inverno - Ano 124',
        'Joguei na loteria municipal',
        'Julguei 100 casos',
        'Julguei 1000 casos',
        'Julguei meu primeiro caso',
        'Lá e de volta outra vez',
        'Lá e de volta outra vez, de novo',
        'Ladino lendário',
        'Ladinos Lendários de Fantasia',
        'Lágrimas na Chuva',
        'Lancei meu primeiro disco',
        'Lancei meu primeiro single',
        'Legionários do Submundo',
        'Lenda de Wasteland',
        'Limite do baralho atingido',
        'Mãe, eu tô no "Altas Horas"',
        'Mãe, eu tô no "Bom Dia"',
        'Mãe, eu tô no "Cultura Livre"',
        'Mãe, eu tô no "Garotas Rebeldes"',
        'Mãe, eu tô no "Popânico"',
        'Mãe, eu tô no "Qual É a Música?"',
        'Mago lendário',
        'Magos Lendários de Fantasia',
        'Mais procurado pelo FBI',
        'Maravilhas em mosaico',
        'Mate o Kraken!',
        'Matei 100 zumbis',
        'Matei 1000 zumbis',
        'Matei 128000 zumbis',
        'Matei 16000 zumbis',
        'Matei 2000 zumbis',
        'Matei 32000 zumbis',
        'Matei 4000 zumbis',
        'Matei 500 zumbis',
        'Matei 64000 zumbis',
        'Matei 8000 zumbis',
        'Matei meu primeiro zumbi',
        'Me tornei pai/mãe',
        'Medalha de bronze de bravura',
        'Medalha de ouro de bravura',
        'Medalha de prata de bravura',
        'Melhor do gênero no Big Bang!',
        'Melhor Show do Ano',
        'Mergulhador Profano',
        'Mestre do Kobe Sutra',
        'Mestre do Kobe Sutra Avançado',
        'Minha banda alcançou o #1 na parada de vídeos',
        'Minha banda alcançou o #1 nas paradas das rádios',
        'Minha banda alcançou o Top-10 da parada de vídeos',
        'Minha banda alcançou o Top-10 das paradas das rádios',
        'Minha banda alcançou o Top-40 da parada de vídeos',
        'Minha banda alcançou o Top-40 das paradas das rádios',
        'Minha bola de cristal não é tão cristalina',
        'Minha primeira operação do GATE bem sucedida',
        'Minhas únicas fronteiras são as do coração',
        'Não passe pelo ponto de partida, não colete $200',
        'Não poupei despesas!',
        'Nec Plus Ultra',
        'Nota 1000 em xadrez',
        'Nota 1500 em xadrez',
        'Nota 2000 em xadrez',
        'Nota 2500 em xadrez',
        'O Alquimista',
        'O Cacto Cantor',
        'O Crime Perfeito',
        'O Diabo foi para a Georgia',
        'O Ladrão Natalino de 104',
        'O show tem que continuar!',
        'Oito Dias na Semana!',
        'Orgulho da Ma Baker',
        'Paraíso Frustrado!',
        'Participei de 100 atividades',
        'Participei de 25 atividades',
        'Participei de 5 atividades',
        'Participei no beta e tudo o que consegui foi essa conquista ridícula',
        'Pega fogo cabaré',
        'Perigo invisível',
        'Perigo invisível II',
        'Perigo invisível III',
        'Pesadelo a 20.000 pés',
        'Pierre Hotel é o próximo!',
        'Playlist perfeita',
        'Pop\'o\'gheddon',
        'Prendi 100 criminosos',
        'Prendi 1000 criminosos',
        'Prendi um criminoso',
        'Primeira fotografia publicada',
        'Procurado em 10 cidades',
        'Procurado em 20 cidades',
        'Procurado em 40 cidades',
        'Procurado em 5 cidades',
        'Produção sobrenatural',
        'Produtor de um a-side mais vendido',
        'Produtor de um b-side mais vendido',
        'Produtor em um álbum mais vendido',
        'Produzi minha primeira faixa',
        'Profissa do Zombie Dash',
        'Propus um combate',
        'Quase ganhei o Popopalooza',
        'Quem poderá nos ajudar?',
        'Recebi a Tríade do Popmundo',
        'Recibo em braile',
        'Recibo Excelsior',
        'Resgate Lunar',
        'Resgatei um prisioneiro',
        'RESPEITO! Pichei minha primeira marca',
        'Roubei um item',
        'Roubo ao arquivo do diabo',
        'Saiba quando descartá-las',
        'Saiba quando segurá-las',
        'Salve o Kraken!',
        'Segredos do fundo do mar',
        'Sete da Sorte!',
        'Single de diamante - 6.000.000 de cópias vendidas',
        'Single de ouro - 1.000.000 de cópias vendidas',
        'Single de platina - 2.000.000 de cópias vendidas',
        'Single mais vendido',
        'Sobrevivente do Whamageddon',
        'Sobrevivi à quinta rodada do Popopalooza',
        'Sobrevivi ao 720 Flip Voador!',
        'Soltei um coelho na natureza!',
        'Som Livre',
        'Starchild',
        'Suave na Nave',
        'Terror e Provação',
        'The Bank Job',
        'The Hoff',
        'The Office',
        'Thomas Crown vai ao museu',
        'Time do Kraken',
        'Time do Nautilus',
        'Tomb Raider',
        'Top 10 num combate de espionagem corporativa',
        'Top 10 num combate de espionagem de escritório',
        'Top 10 num combate de roubo a banco',
        'Top 10 num combate de roubo a estúdio de gravação',
        'Top 10 num combate de roubo à Hill Street',
        'Top 10 num combate de roubo a hospital',
        'Top 10 num combate de roubo a hotel',
        'Top 10 num combate de roubo aos correios',
        'Top 10 num combate de roubo de obras de arte',
        'Top 10 num combate de roubo de túmulos',
        'Toquei em 10 cidades com minha banda',
        'Toquei em 100 shows',
        'Toquei em 1000 shows',
        'Toquei em 15 cidades com minha banda',
        'Toquei em 2000 shows',
        'Toquei em 25 cidades com minha banda',
        'Toquei em 3000 shows',
        'Toquei em 35 cidades com minha banda',
        'Toquei em 5 cidades com minha banda',
        'Toquei em 500 shows',
        'Toquei no Festival',
        'Tornei-me Chefe de Polícia',
        'Tornei-me chefe de um Clube Social',
        'Tornei-me o artista #1',
        'Tornei-me VIP',
        'Três Setes!',
        'Tríades do Popmundo #1',
        'Tríades do Popmundo #2',
        'Última banda a resistir',
        'Uma situação espinhosa',
        'Usei a saída mais fácil',
        'Vencedor num combate de espionagem corporativa',
        'Vencedor num combate de espionagem de escritório',
        'Vencedor num combate de roubo a banco',
        'Vencedor num combate de roubo a estúdio de gravação',
        'Vencedor num combate de roubo à Hill Street',
        'Vencedor num combate de roubo a hospital',
        'Vencedor num combate de roubo a hotel',
        'Vencedor num combate de roubo aos correios',
        'Vencedor num combate de roubo de obras de arte',
        'Vencedor num combate de roubo de túmulos',
        'Venci minha primeira partida de xadrez',
        'Venci o Festival',
        'Vendi a alma há 1 ano',
        'Vendi a alma há 1 mês',
        'Vendi a alma há 1 semana',
        'Vendi a alma há 10 anos!',
        'Vendi a alma há 12 anos!',
        'Vendi a alma há 14 anos!',
        'Vendi a alma há 16 anos!',
        'Vendi a alma há 18 anos!',
        'Vendi a alma há 2 anos',
        'Vendi a alma há 20 anos!',
        'Vendi a alma há 4 anos',
        'Vendi a alma há 6 anos',
        'Vendi a alma há 8 anos',
        'Vida de pirata!',
        'Vilões Infames #1',
        'Vilões Infames #2',
        'Visitei a Terra dos Mortos',
        'Visitei Antenora',
        'Visitei o Shifty Underground Club',
        'Viva La Revolución!',
        'Voadores do Polo Norte'
    ].sort((a, b) => a.localeCompare(b, 'pt-BR'));

    const CONQUISTAS_POPMUNDO = [
        '10 fotografias publicadas',
        '10 operações do GATE bem sucedidas',
        '10 pichações visíveis e contando!',
        '100 artigos publicados',
        '100 fotografias publicadas',
        '100 operações do GATE bem sucedidas',
        '100 pichações minhas visíveis neste momento. Eu domino este mundo!',
        '100 produções sobrenaturais',
        '2° lugar no Festival',
        '200 artigos publicados',
        '25 artigos publicados',
        '2º lugar no Big Bang!',
        '2º melhor do gênero no Big Bang',
        '3° lugar no Festival',
        '300 artigos publicados',
        '3º lugar no Big Bang!',
        '3º melhor do gênero no Big Bang',
        '400 artigos publicados',
        '5 artigos publicados',
        '500 artigos publicados',
        '5000 dias!',
        'A Conquista',
        'A erva-daninha flamejante',
        'A estrela iridescente',
        'A Letra Escarlate',
        'A Nevasca de 85',
        'A nevasca de 91',
        'A Nevasca de 98',
        'A Ordem dos Segredos',
        'Aberração Alada',
        'Acertei cinco números na loteria municipal',
        'Acertei o Vencedor do Festival!',
        'Acertei quatro números na loteria municipal',
        'Acertei três números na loteria municipal',
        'Acertei três ou mais números na loteria municipal por 15 vezes',
        'Ajudei em uma nova descoberta científica',
        'Álbum mais vendido',
        'Alcancei a posição #2 na lista "Quem está no topo?"',
        'Alcancei a posição #3 na lista "Quem está no topo?"',
        'Alcancei a posição #5 na lista "Quem está no topo?"',
        'Amém Kobe, Habemus Chave!',
        'Ao infinito e além',
        'Apaguei 10 incêndios',
        'Apaguei 100 incêndios',
        'Apaguei meu primeiro incêndio',
        'Atravessei a floresta',
        'Aventureiros Épicos #1',
        'Aventureiros Épicos #2',
        'Banda de garagem',
        'Bardo lendário',
        'Bardos Lendários de Fantasia',
        'Bodas de Algodão',
        'Bodas de Estanho',
        'Bodas de Madeira',
        'Bodas de Ouro',
        'Bodas de Platina',
        'Bodas de Prata',
        'Bodas de Unobtanium',
        'Bodas de Vinho',
        'Bon Voyage!',
        'Caçador de monstros',
        'Caçador de monstros lendário',
        'Cacei 1 novo jogador',
        'Cacei 10 novos jogadores',
        'Cachorro no Cio!',
        'Cantus Cactus Viginti',
        'Cara, Cadê Minha Conquista?',
        'Casca grossa',
        'Casca Mole',
        'Casei!',
        'Celebrei 10 cerimônias de casamento',
        'Celebrei 100 cerimônias de casamento',
        'Celebrei minha primeira cerimônia de casamento',
        'Celebrei o Ano Novo',
        'Celebrei o Dia dos Namorados',
        'Celebrei o Halloween',
        'Coletei 100 autógrafos',
        'Coletei 1000 autógrafos',
        'Coletei 2000 autógrafos',
        'Coletei 500 autógrafos',
        'Coletei meu primeiro autógrafo',
        'Com o pé na cova',
        'Comecei uma companhia',
        'Completei 10 desafios',
        'Completei 100 desafios',
        'Completei 25 desafios',
        'Completei 5 desafios',
        'Completei 50 desafios',
        'Completei meu primeiro desafio',
        'Completei meu primeiro guia',
        'Completei os Desejos da Mamãe',
        'Completei um mandato como Chefe de Justiça',
        'Completei um mandato como Prefeito(a)',
        'Completei uma turnê COLOSSAL',
        'Completei uma turnê excelente',
        'Completei uma Turnê Mundial',
        'Completei uma turnê sobrenatural',
        'Completei uma turnê SURREAL',
        'Composição para iniciantes',
        'Compositor de um a-side mais vendido',
        'Compositor de um b-side mais vendido',
        'Compositor em um álbum mais vendido',
        'Compus 10 grandes sucessos!',
        'Compus 25 grandes sucessos!',
        'Compus 5 grandes sucessos!',
        'Compus 50 grandes sucessos!',
        'Compus meu primeiro grande sucesso!',
        'Conhecimento é poder',
        'Conquista Pro Bono',
        'Conteúdo especial publicado',
        'Coroa de Atlântida',
        'Covil de Zumbis',
        'Criei um clube social',
        'Cruzei o deserto',
        'Curei 100 pacientes',
        'Curei 1000 pacientes',
        'Curei meu primeiro paciente',
        'Daqui até a eternidade',
        'Decoração de ferro de bravura',
        'Dei 10 festas de lançamento',
        'Dei 25 festas de lançamento',
        'Dei 50 festas de lançamento',
        'Dei minha primeira festa de lançamento',
        'Delírio congelante de 144',
        'Descanse em paz',
        'Descobri 10 tesouros!',
        'Descobri 20 tesouros!',
        'Descobri 5 tesouros!',
        'Descobri meu primeiro tesouro!',
        'Descobri uma variedade de doença antes desconhecida',
        'Descobridor dos Sete Mares',
        'Desfrutei de 10 prazeres diferentes do Kobe Sutra',
        'Desfrutei de 20 prazeres diferentes do Kobe Sutra',
        'Desfrutei de 5 prazeres diferentes do Kobe Sutra',
        'Desfrutei de 60 prazeres diferentes do Kobe Sutra',
        'Desfrutei do Kobe Sutra pela primeira vez',
        'Desvendei 10 mistérios!',
        'Desvendei 20 mistérios!',
        'Desvendei 5 mistérios!',
        'Desvendei meu primeiro mistério!',
        'Determinei o destino do Kraken',
        'Disco de diamante - 2.500.000 discos vendidos',
        'Disco de ouro - 500.000 discos vendidos',
        'Disco de platina - 1.000.000 discos vendidos',
        'Doidão 420',
        'Dominei minha primeira manobra!',
        'Dominei todas as manobras do livro!',
        'Drogas são ruins, taokei.',
        'Embaixador do jogo',
        'Emblema de Gratidão dos Desenvolvedores',
        'Encontrei a agulha!',
        'Encontrei a Verdadeira Beleza',
        'Encontrei o Amor Verdadeiro',
        'Enfrentei meus medos',
        'Entidade do Rock\'n\'Rolla',
        'Entrei em um Clube Social',
        'Entrei no TOP 10 na lista "Quem está no topo?"',
        'Entrei para o Mile High Club',
        'Escalei a montanha',
        'Espírito natalino',
        'Espírito natalino II',
        'Espírito natalino III',
        'Estrela do Natal 150',
        'Eu ajudo o jogo!',
        'Eu não tenho medo de zumbis',
        'Explorador de masmorras',
        'Figuras Históricas',
        'Fiz amor pela primeira vez com o amor da minha vida',
        'Fiz Hang Ten em toda parte!',
        'Fiz meu primeiro show',
        'Fiz meu primeiro show decente',
        'Fiz meu primeiro show excelente',
        'Fiz meu primeiro show para 10000 pessoas',
        'Fiz meu primeiro show para mais de 100 pessoas',
        'Fiz meu primeiro show para mais de 1000 pessoas',
        'Fiz meu primeiro show sobrenatural',
        'Fiz meu primeiro show sublime',
        'Fiz meu primeiro show SURREAL',
        'Fiz minha primeira manobra!',
        'Fiz sexo grupal pela primeira vez',
        'Fiz todas as manobras do livro!',
        'Foi por um triz... mas pelo menos eu previ um dos top 5 competidores!',
        'Free Bird',
        'Fui a uma festa de lançamento',
        'Fui promovido(a) de Vice-Prefeito(a) a Prefeito(a)',
        'Ganhei o Big Bang!',
        'Grande Mestre!',
        'Gravei meu primeiro clipe',
        'Gravei minha primeira música em estúdio',
        'Guarde-o em segredo e a salvo!',
        'Guerreiro da estrada',
        'Guerreiro lendário',
        'Guerreiros Lendários de Fantasia',
        'Hall da Fama Popmundiano',
        'Hang Ten em 10 praias',
        'Hang Ten em 20 praias',
        'Hang Ten em 30 praias',
        'Hang Ten em 40 praias',
        'Hang Ten!',
        'Heróis da Torre Infernal',
        'High Maintenance',
        'High Times',
        'Hoje é festa lá no meu apê',
        'Ignis Fatuus',
        'Invadi uma festa de lançamento',
        'Já vai tarde!',
        'Jogador Nº 1',
        'Jogos de Inverno - Ano 124',
        'Joguei na loteria municipal',
        'Julguei 100 casos',
        'Julguei 1000 casos',
        'Julguei meu primeiro caso',
        'Lá e de volta outra vez',
        'Lá e de volta outra vez, de novo',
        'Ladino lendário',
        'Ladinos Lendários de Fantasia',
        'Lágrimas na Chuva',
        'Lancei meu primeiro disco',
        'Lancei meu primeiro single',
        'Legionários do Submundo',
        'Lenda de Wasteland',
        'Mãe, eu tô no "Altas Horas"',
        'Mãe, eu tô no "Bom Dia"',
        'Mãe, eu tô no "Cultura Livre"',
        'Mãe, eu tô no "Garotas Rebeldes"',
        'Mãe, eu tô no "Popânico"',
        'Mãe, eu tô no "Qual É a Música?"',
        'Mago lendário',
        'Magos Lendários de Fantasia',
        'Maravilhas em mosaico',
        'Mate o Kraken!',
        'Matei 100 zumbis',
        'Matei 1000 zumbis',
        'Matei 128000 zumbis',
        'Matei 16000 zumbis',
        'Matei 2000 zumbis',
        'Matei 32000 zumbis',
        'Matei 4000 zumbis',
        'Matei 500 zumbis',
        'Matei 64000 zumbis',
        'Matei 8000 zumbis',
        'Matei meu primeiro zumbi',
        'Me tornei pai/mãe',
        'Medalha de bronze de bravura',
        'Medalha de ouro de bravura',
        'Medalha de prata de bravura',
        'Melhor do gênero no Big Bang!',
        'Melhor Show do Ano',
        'Mergulhador Profano',
        'Mestre do Kobe Sutra',
        'Mestre do Kobe Sutra Avançado',
        'Minha banda alcançou o #1 na parada de vídeos',
        'Minha banda alcançou o #1 nas paradas das rádios',
        'Minha banda alcançou o Top-10 da parada de vídeos',
        'Minha banda alcançou o Top-10 das paradas das rádios',
        'Minha banda alcançou o Top-40 da parada de vídeos',
        'Minha banda alcançou o Top-40 das paradas das rádios',
        'Minha bola de cristal não é tão cristalina',
        'Minha primeira operação do GATE bem sucedida',
        'Minhas únicas fronteiras são as do coração',
        'Não poupei despesas!',
        'Nec Plus Ultra',
        'Nota 1000 em xadrez',
        'Nota 1500 em xadrez',
        'Nota 2000 em xadrez',
        'Nota 2500 em xadrez',
        'O Alquimista',
        'O Cacto Cantor',
        'O Diabo foi para a Georgia',
        'O Ladrão Natalino de 104',
        'O show tem que continuar!',
        'Oito Dias na Semana!',
        'Paraíso Frustrado!',
        'Participei de 100 atividades',
        'Participei de 25 atividades',
        'Participei de 5 atividades',
        'Participei no beta e tudo o que consegui foi essa conquista ridícula',
        'Pega fogo cabaré',
        'Pesadelo a 20.000 pés',
        'Playlist perfeita',
        'Pop\'o\'gheddon',
        'Prendi 100 criminosos',
        'Prendi 1000 criminosos',
        'Prendi um criminoso',
        'Primeira fotografia publicada',
        'Produção sobrenatural',
        'Produtor de um a-side mais vendido',
        'Produtor de um b-side mais vendido',
        'Produtor em um álbum mais vendido',
        'Produzi minha primeira faixa',
        'Profissa do Zombie Dash',
        'Quase ganhei o Popopalooza',
        'Quem poderá nos ajudar?',
        'Recebi a Tríade do Popmundo',
        'Resgate Lunar',
        'RESPEITO! Pichei minha primeira marca',
        'Salve o Kraken!',
        'Segredos do fundo do mar',
        'Single de diamante - 6.000.000 de cópias vendidas',
        'Single de ouro - 1.000.000 de cópias vendidas',
        'Single de platina - 2.000.000 de cópias vendidas',
        'Single mais vendido',
        'Sobrevivente do Whamageddon',
        'Sobrevivi à quinta rodada do Popopalooza',
        'Sobrevivi ao 720 Flip Voador!',
        'Soltei um coelho na natureza!',
        'Starchild',
        'Suave na Nave',
        'Terror e Provação',
        'The Hoff',
        'Time do Kraken',
        'Time do Nautilus',
        'Toquei em 10 cidades com minha banda',
        'Toquei em 100 shows',
        'Toquei em 1000 shows',
        'Toquei em 15 cidades com minha banda',
        'Toquei em 2000 shows',
        'Toquei em 25 cidades com minha banda',
        'Toquei em 3000 shows',
        'Toquei em 35 cidades com minha banda',
        'Toquei em 5 cidades com minha banda',
        'Toquei em 500 shows',
        'Toquei no Festival',
        'Tornei-me Chefe de Polícia',
        'Tornei-me chefe de um Clube Social',
        'Tornei-me o artista #1',
        'Tornei-me VIP',
        'Tríades do Popmundo #1',
        'Tríades do Popmundo #2',
        'Última banda a resistir',
        'Uma situação espinhosa',
        'Venci minha primeira partida de xadrez',
        'Venci o Festival',
        'Vendi a alma há 1 ano',
        'Vendi a alma há 1 mês',
        'Vendi a alma há 1 semana',
        'Vendi a alma há 10 anos!',
        'Vendi a alma há 12 anos!',
        'Vendi a alma há 14 anos!',
        'Vendi a alma há 16 anos!',
        'Vendi a alma há 18 anos!',
        'Vendi a alma há 2 anos',
        'Vendi a alma há 20 anos!',
        'Vendi a alma há 4 anos',
        'Vendi a alma há 6 anos',
        'Vendi a alma há 8 anos',
        'Vida de pirata!',
        'Vilões Infames #1',
        'Vilões Infames #2',
        'Visitei a Terra dos Mortos',
        'Visitei Antenora',
        'Viva La Revolución!',
        'Voadores do Polo Norte'
    ].sort((a, b) => a.localeCompare(b, 'pt-BR'));

    const CONQUISTAS_TGH = [
        '320GB',
        'À Procura dos Setes!',
        'Assalto à Hill Street',
        'Completei 10 assaltos',
        'Completei 100 assaltos',
        'Completei 1000 assaltos',
        'Completei 500 assaltos',
        'Completei meu primeiro assalto',
        'Crime Farmacêutico',
        'Criminoso procurado',
        'Discente na Universidade Bubba',
        'Dominei La Casa de Papel',
        'Efeito dominó',
        'Em Ma Baker confiamos',
        'Encomenda Postal',
        'Escapei da prisão',
        'Escapei do braço forte da lei',
        'Escapei do braço forte da lei pela 100ª vez',
        'Escapei do braço forte da lei pela 10ª vez',
        'Espionagem corporativa',
        'Fiquem todos calmos, isto é um assalto!',
        'Flawless Bank Job World Tour',
        'Hall Infame do The Great Heist',
        'Inimigo público',
        'Inimigo público #1',
        'Inimigo público #2',
        'Inimigo público #3',
        'Invadi o Fort Melvin',
        'Limite do baralho atingido',
        'Mais procurado pelo FBI',
        'Não passe pelo ponto de partida, não colete $200',
        'O Crime Perfeito',
        'Orgulho da Ma Baker',
        'Perigo invisível',
        'Perigo invisível II',
        'Perigo invisível III',
        'Pierre Hotel é o próximo!',
        'Procurado em 10 cidades',
        'Procurado em 20 cidades',
        'Procurado em 40 cidades',
        'Procurado em 5 cidades',
        'Propus um combate',
        'Recibo em braile',
        'Recibo Excelsior',
        'Resgatei um prisioneiro',
        'Roubei um item',
        'Roubo ao arquivo do diabo',
        'Saiba quando descartá-las',
        'Saiba quando segurá-las',
        'Sete da Sorte!',
        'Som Livre',
        'The Bank Job',
        'The Office',
        'Thomas Crown vai ao museu',
        'Tomb Raider',
        'Top 10 num combate de espionagem corporativa',
        'Top 10 num combate de espionagem de escritório',
        'Top 10 num combate de roubo a banco',
        'Top 10 num combate de roubo a estúdio de gravação',
        'Top 10 num combate de roubo à Hill Street',
        'Top 10 num combate de roubo a hospital',
        'Top 10 num combate de roubo a hotel',
        'Top 10 num combate de roubo aos correios',
        'Top 10 num combate de roubo de obras de arte',
        'Top 10 num combate de roubo de túmulos',
        'Três Setes!',
        'Usei a saída mais fácil',
        'Vencedor num combate de espionagem corporativa',
        'Vencedor num combate de espionagem de escritório',
        'Vencedor num combate de roubo a banco',
        'Vencedor num combate de roubo a estúdio de gravação',
        'Vencedor num combate de roubo à Hill Street',
        'Vencedor num combate de roubo a hospital',
        'Vencedor num combate de roubo a hotel',
        'Vencedor num combate de roubo aos correios',
        'Vencedor num combate de roubo de obras de arte',
        'Vencedor num combate de roubo de túmulos',
        'Visitei o Shifty Underground Club'
    ].sort((a, b) => a.localeCompare(b, 'pt-BR'));

    const TODAS_CONQUISTAS_UNICAS = new Set([...CONQUISTAS_TODAS, ...CONQUISTAS_POPMUNDO, ...CONQUISTAS_TGH]);

    // Telas: 'lista' | 'personagens' | 'progresso' | 'conquistas' | 'quest'
    // abaConquistas: '' | 'popmundo' | 'tgh' | 'todas'
    let telaAtual = 'lista';
    let abaConquistas = '';
    let questAtual = null;
    let postsCache = {}; // { [slug]: Array<Post> }
    let termoBusca = '';
    let termoBuscaPersonagem = '';
    let detectandoPersonagens = false;
    let feedbackDeteccao = null; // { msg, ok }
    let atualizandoConquistas = false;
    let feedbackConquistasSync = null; // { charId, msg, tipo }
    let minimizado = false;
    let fechado = true;
    let scrollSalvoAtual = 0;
    let carregando = false;
    let telaInicializada = false;

    let appData = carregarDadosApp();

    function obterOrigemAtualTg() {
        try {
            return typeof location !== 'undefined' && location && location.origin ? String(location.origin) : '';
        } catch {
            return '';
        }
    }

    function lerStorageTgJson(chave) {
        let gmObj = null;
        let localObj = null;

        if (typeof GM_getValue === 'function') {
            try {
                const val = GM_getValue(chave, null);
                if (typeof val === 'string' && val.trim()) {
                    gmObj = JSON.parse(val);
                } else if (val && typeof val === 'object') {
                    gmObj = val;
                }
            } catch {
                gmObj = null;
            }
        }

        try {
            const rawLocal = localStorage.getItem(chave);
            if (rawLocal && rawLocal.trim()) {
                localObj = JSON.parse(rawLocal);
            }
        } catch {
            localObj = null;
        }

        return { gmObj, localObj };
    }

    function gravarDualStorageTg(chave, valor) {
        const json = JSON.stringify(valor);
        if (typeof GM_setValue === 'function') {
            try {
                GM_setValue(chave, json);
            } catch {
                // Ignora erro de escrita no GM
            }
        }
        try {
            localStorage.setItem(chave, json);
        } catch {
            // Ignora erro de quota
        }
    }

    function normalizarDadosAppTg(raw) {
        const src = raw && typeof raw === 'object' ? raw : {};
        const chars = [];
        const vistosChar = new Set();
        if (Array.isArray(src.chars)) {
            src.chars.forEach((c) => {
                if (!c || (typeof c.id !== 'string' && typeof c.id !== 'number') || typeof c.nome !== 'string') return;
                const id = String(c.id).trim();
                const nome = c.nome.trim();
                if (!id || !nome || vistosChar.has(id)) return;
                vistosChar.add(id);
                chars.push({ id, nome, ...(c.fav ? { fav: true } : {}) });
            });
        }

        const progress = {};
        if (src.progress && typeof src.progress === 'object') {
            for (const [cidRaw, questsMap] of Object.entries(src.progress)) {
                const cid = String(cidRaw || '').trim();
                if (!cid || !questsMap || typeof questsMap !== 'object') continue;
                progress[cid] = {};
                for (const [slug, item] of Object.entries(questsMap)) {
                    if (!item || typeof item !== 'object') continue;
                    progress[cid][slug] = {
                        checkedIds: Array.isArray(item.checkedIds) ? Array.from(new Set(item.checkedIds.map(String))) : [],
                        completed: Boolean(item.completed),
                        totalKnown: typeof item.totalKnown === 'number' ? item.totalKnown : 0
                    };
                }
            }
        }

        const achievements = {};
        if (src.achievements && typeof src.achievements === 'object') {
            for (const [cidRaw, lista] of Object.entries(src.achievements)) {
                const cid = String(cidRaw || '').trim();
                if (!cid || !Array.isArray(lista)) continue;
                achievements[cid] = Array.from(new Set(lista.map(String).filter(Boolean)));
            }
        }

        const migratedOrigins = Array.isArray(src.migratedOrigins)
            ? Array.from(new Set(src.migratedOrigins.map(String).filter(Boolean)))
            : [];

        return {
            chars,
            activeCharId: typeof src.activeCharId === 'string' ? src.activeCharId.trim() : '',
            progress,
            achievements,
            migratedOrigins,
            updatedAt: typeof src.updatedAt === 'number' ? src.updatedAt : 0
        };
    }

    function temConteudoDadosAppTg(dados) {
        if (!dados || typeof dados !== 'object') return false;
        if (Array.isArray(dados.chars) && dados.chars.length > 0) return true;
        if (dados.progress && Object.keys(dados.progress).length > 0) return true;
        if (dados.achievements && Object.keys(dados.achievements).length > 0) return true;
        return false;
    }

    function mesclarDadosAppTg(base, extra) {
        const res = normalizarDadosAppTg(base);
        const src = normalizarDadosAppTg(extra);

        const idsBase = new Set(res.chars.map((c) => c.id));
        src.chars.forEach((c) => {
            if (!idsBase.has(c.id)) {
                res.chars.push({ ...c });
                idsBase.add(c.id);
            } else if (c.fav) {
                const alvo = res.chars.find((x) => x.id === c.id);
                if (alvo && !alvo.fav) alvo.fav = true;
            }
        });

        if (!res.activeCharId && src.activeCharId) {
            res.activeCharId = src.activeCharId;
        }

        for (const [cid, questsMap] of Object.entries(src.progress)) {
            if (!res.progress[cid]) res.progress[cid] = {};
            for (const [slug, item] of Object.entries(questsMap)) {
                const atual = res.progress[cid][slug];
                if (!atual) {
                    res.progress[cid][slug] = {
                        checkedIds: [...item.checkedIds],
                        completed: Boolean(item.completed),
                        totalKnown: item.totalKnown || 0
                    };
                } else {
                    atual.checkedIds = Array.from(new Set([...atual.checkedIds, ...item.checkedIds]));
                    atual.completed = Boolean(atual.completed || item.completed);
                    atual.totalKnown = Math.max(atual.totalKnown || 0, item.totalKnown || 0);
                }
            }
        }

        for (const [cid, lista] of Object.entries(src.achievements)) {
            const set = new Set([...(res.achievements[cid] || []), ...lista]);
            res.achievements[cid] = Array.from(set);
        }

        res.migratedOrigins = Array.from(new Set([...(res.migratedOrigins || []), ...(src.migratedOrigins || [])]));
        res.updatedAt = Math.max(res.updatedAt || 0, src.updatedAt || 0);
        return res;
    }

    function carregarDadosApp() {
        const { gmObj, localObj } = lerStorageTgJson(STORAGE_DATA_KEY);
        const origin = obterOrigemAtualTg();
        const gmNorm = gmObj ? normalizarDadosAppTg(gmObj) : null;
        const localNorm = localObj ? normalizarDadosAppTg(localObj) : null;

        if (gmNorm) {
            let alterado = false;
            let resultado = gmNorm;

            if (origin && !resultado.migratedOrigins.includes(origin)) {
                if (localNorm && temConteudoDadosAppTg(localNorm)) {
                    resultado = mesclarDadosAppTg(resultado, localNorm);
                }
                resultado.migratedOrigins.push(origin);
                alterado = true;
            }

            const precisaEspelharLocal = !localObj || JSON.stringify(localObj) !== JSON.stringify(resultado);
            if (alterado || precisaEspelharLocal) {
                if (alterado) resultado.updatedAt = Date.now();
                gravarDualStorageTg(STORAGE_DATA_KEY, resultado);
            }
            return resultado;
        }

        if (localNorm) {
            if (origin && !localNorm.migratedOrigins.includes(origin)) {
                localNorm.migratedOrigins.push(origin);
            }
            localNorm.updatedAt = localNorm.updatedAt || Date.now();
            if (typeof GM_setValue === 'function' && temConteudoDadosAppTg(localNorm)) {
                gravarDualStorageTg(STORAGE_DATA_KEY, localNorm);
            }
            return localNorm;
        }

        return normalizarDadosAppTg(null);
    }

    function recarregarDadosAppTg() {
        appData = carregarDadosApp();
        return appData;
    }

    function salvarDadosApp() {
        const origin = obterOrigemAtualTg();
        const payload = normalizarDadosAppTg(appData);
        if (origin && !payload.migratedOrigins.includes(origin)) {
            payload.migratedOrigins.push(origin);
        }
        payload.updatedAt = Date.now();
        appData = payload;
        gravarDualStorageTg(STORAGE_DATA_KEY, payload);
    }

    function atualizarDadosApp(mutatorFn) {
        recarregarDadosAppTg();
        const resultado = mutatorFn(appData);
        if (resultado !== false) {
            salvarDadosApp();
        }
        return resultado;
    }

    function getActiveChar() {
        if (!appData.activeCharId) return null;
        return appData.chars.find((c) => c.id === appData.activeCharId) || null;
    }

    function getQuestProgress(charId, slug) {
        if (!charId) return { checkedIds: [], completed: false, totalKnown: 0 };
        if (!appData.progress[charId]) appData.progress[charId] = {};
        if (!appData.progress[charId][slug]) {
            appData.progress[charId][slug] = { checkedIds: [], completed: false, totalKnown: 0 };
        }
        return appData.progress[charId][slug];
    }

    function getCharAchievements(charId) {
        if (!charId) return [];
        if (!appData.achievements) appData.achievements = {};
        if (!Array.isArray(appData.achievements[charId])) {
            appData.achievements[charId] = [];
        }
        return appData.achievements[charId];
    }

    function migrarIdCharAppData(oldId, newId) {
        const antigo = String(oldId || '').trim();
        const novo = String(newId || '').trim();
        if (!antigo || !novo || antigo === novo) return;

        if (appData.progress && appData.progress[antigo]) {
            if (!appData.progress[novo]) appData.progress[novo] = {};
            for (const [slug, item] of Object.entries(appData.progress[antigo])) {
                const atual = appData.progress[novo][slug];
                if (!atual) {
                    appData.progress[novo][slug] = item;
                } else {
                    atual.checkedIds = Array.from(new Set([...(atual.checkedIds || []), ...(item.checkedIds || [])]));
                    atual.completed = Boolean(atual.completed || item.completed);
                    atual.totalKnown = Math.max(atual.totalKnown || 0, item.totalKnown || 0);
                }
            }
            delete appData.progress[antigo];
        }

        if (appData.achievements && Array.isArray(appData.achievements[antigo])) {
            const set = new Set([...(appData.achievements[novo] || []), ...appData.achievements[antigo]]);
            appData.achievements[novo] = Array.from(set);
            delete appData.achievements[antigo];
        }

        if (appData.activeCharId === antigo) {
            appData.activeCharId = novo;
        }
    }

    function exportarDadosBackupGuias() {
        recarregarDadosAppTg();
        return {
            chars: (appData.chars || []).map(c => ({ ...c })),
            activeCharId: String(appData.activeCharId || ''),
            progress: JSON.parse(JSON.stringify(appData.progress || {})),
            achievements: JSON.parse(JSON.stringify(appData.achievements || {}))
        };
    }

    function aplicarDadosBackupGuias(dados) {
        const origem = dados && dados.data && typeof dados.data === 'object' ? dados.data : dados;
        if (!origem || !Array.isArray(origem.chars) || typeof origem.progress !== 'object') {
            return 0;
        }

        const charsLimpos = origem.chars
            .filter((c) => c && (typeof c.id === 'string' || typeof c.id === 'number') && typeof c.nome === 'string')
            .map((c) => ({
                id: String(c.id).trim(),
                nome: c.nome.trim(),
                ...(c.fav ? { fav: true } : {})
            }))
            .filter((c) => c.id && c.nome);

        const idsValidos = new Set(charsLimpos.map((c) => c.id));
        const progressLimpo = {};

        for (const [charId, questsMap] of Object.entries(origem.progress || {})) {
            if (!idsValidos.has(charId) || !questsMap || typeof questsMap !== 'object') continue;
            progressLimpo[charId] = {};
            for (const [slug, item] of Object.entries(questsMap)) {
                if (!item || typeof item !== 'object') continue;
                progressLimpo[charId][slug] = {
                    checkedIds: Array.isArray(item.checkedIds) ? item.checkedIds.map(String) : [],
                    completed: Boolean(item.completed),
                    totalKnown: typeof item.totalKnown === 'number' ? item.totalKnown : 0
                };
            }
        }

        const achievementsLimpo = {};
        if (origem.achievements && typeof origem.achievements === 'object') {
            for (const [charId, listaConq] of Object.entries(origem.achievements)) {
                if (!idsValidos.has(charId) || !Array.isArray(listaConq)) continue;
                achievementsLimpo[charId] = Array.from(
                    new Set(listaConq.map(String).filter((nome) => TODAS_CONQUISTAS_UNICAS.has(nome)))
                );
            }
        }

        const activeIdCandidato = String(origem.activeCharId || '').trim();
        const activeCharIdFinal = idsValidos.has(activeIdCandidato)
            ? activeIdCandidato
            : (charsLimpos.length ? charsLimpos[0].id : '');

        const origin = obterOrigemAtualTg();
        appData = {
            chars: charsLimpos,
            activeCharId: activeCharIdFinal,
            progress: progressLimpo,
            achievements: achievementsLimpo,
            migratedOrigins: origin ? [origin] : [],
            updatedAt: Date.now()
        };

        salvarDadosApp();
        if (!fechado && telaInicializada) {
            reRenderTelaAtualTg();
        } else {
            atualizarBarraChar();
        }
        return charsLimpos.length;
    }

    function carregarEstadoJanela() {
        try {
            const { gmObj, localObj } = lerStorageTgJson(STORAGE_WINDOW_KEY);
            const salvo = (gmObj && typeof gmObj === 'object')
                ? gmObj
                : ((localObj && typeof localObj === 'object') ? localObj : {});
            return {
                top: typeof salvo.top === 'number' ? salvo.top : 12,
                left: typeof salvo.left === 'number' ? salvo.left : 12,
                width: typeof salvo.width === 'number' ? salvo.width : 375,
                height: typeof salvo.height === 'number' ? salvo.height : 540,
                minimizado: Boolean(salvo.minimizado),
                fechado: typeof salvo.fechado === 'boolean' ? salvo.fechado : true,
                telaAtual: typeof salvo.telaAtual === 'string' ? salvo.telaAtual : 'lista',
                abaConquistas: typeof salvo.abaConquistas === 'string' ? salvo.abaConquistas : '',
                questSlug: typeof salvo.questSlug === 'string' ? salvo.questSlug : '',
                termoBusca: typeof salvo.termoBusca === 'string' ? salvo.termoBusca : '',
                scrollTop: typeof salvo.scrollTop === 'number' ? salvo.scrollTop : 0
            };
        } catch {
            return {
                top: 12,
                left: 12,
                width: 375,
                height: 540,
                minimizado: false,
                fechado: true,
                telaAtual: 'lista',
                abaConquistas: '',
                questSlug: '',
                termoBusca: '',
                scrollTop: 0
            };
        }
    }

    function salvarEstadoCompleto(panelOverride = null) {
        const panel = panelOverride || document.getElementById(WIDGET_ID);
        const anterior = carregarEstadoJanela();
        const body = panel ? panel.querySelector('.ppm-tg-body') : null;

        let top = anterior.top;
        let left = anterior.left;
        let width = anterior.width;
        let height = anterior.height;

        if (panel && !minimizado && !fechado) {
            const rect = panel.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) {
                top = Math.max(0, Math.round(rect.top));
                left = Math.max(0, Math.round(rect.left));
                width = Math.round(rect.width);
                height = Math.round(rect.height);
            }
        }

        if (body && !minimizado && !fechado) {
            scrollSalvoAtual = body.scrollTop;
        }

        const estado = {
            top,
            left,
            width,
            height,
            minimizado,
            fechado,
            telaAtual,
            abaConquistas,
            questSlug: questAtual ? questAtual.slug : '',
            termoBusca,
            scrollTop: scrollSalvoAtual
        };

        gravarDualStorageTg(STORAGE_WINDOW_KEY, estado);
    }

    function escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function injetarEstilos() {
        if (document.getElementById('ppm-tg-quests-top-style')) return;
        const style = document.createElement('style');
        style.id = 'ppm-tg-quests-top-style';
        style.textContent = `
            #${WIDGET_ID} {
                position: fixed;
                top: 12px;
                left: 12px;
                width: 375px;
                height: 540px;
                min-width: 290px;
                min-height: 250px;
                max-width: 94vw;
                max-height: 94vh;
                background: #181b20;
                color: #e6e8ec;
                border: 1px solid #383e4a;
                border-radius: 8px;
                box-shadow: 0 8px 26px rgba(0, 0, 0, 0.65);
                font-family: Tahoma, Arial, sans-serif;
                font-size: 12px;
                z-index: 99999;
                display: flex;
                flex-direction: column;
                overflow: hidden;
                box-sizing: border-box;
            }
            #${WIDGET_ID}.ppm-tg-fechado {
                display: none !important;
            }
            #${WIDGET_ID}.minimizado {
                height: 36px !important;
                min-height: 36px !important;
                width: 260px !important;
                min-width: 210px !important;
            }
            #${WIDGET_ID}.minimizado .ppm-tg-charbar,
            #${WIDGET_ID}.minimizado .ppm-tg-toolbar,
            #${WIDGET_ID}.minimizado .ppm-tg-body,
            #${WIDGET_ID}.minimizado .ppm-tg-footer,
            #${WIDGET_ID}.minimizado .ppm-tg-resize-handle {
                display: none !important;
            }
            .ppm-tg-header {
                background: linear-gradient(180deg, #282d37 0%, #20242c 100%);
                padding: 8px 10px;
                display: flex;
                align-items: center;
                justify-content: space-between;
                border-bottom: 1px solid #383e4a;
                user-select: none;
                gap: 6px;
                cursor: move;
            }
            .ppm-tg-title {
                font-weight: bold;
                color: #60a5fa;
                font-size: 12px;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
                pointer-events: none;
            }
            .ppm-tg-actions {
                display: flex;
                gap: 4px;
                flex-shrink: 0;
            }
            .ppm-tg-btn {
                background: #303642;
                color: #e6e8ec;
                border: 1px solid #464e5e;
                border-radius: 4px;
                padding: 3px 7px;
                cursor: pointer;
                font-size: 11px;
                line-height: 1.3;
            }
            .ppm-tg-btn:hover:not(:disabled) {
                background: #3e4656;
                border-color: #60a5fa;
            }
            .ppm-tg-btn:disabled {
                opacity: 0.45;
                cursor: not-allowed;
            }
            .ppm-tg-btn-back {
                background: #1d3b63;
                border-color: #3b6ea5;
                color: #dbeafe;
            }
            .ppm-tg-btn-back:hover {
                background: #264c7e;
            }
            .ppm-tg-btn-primary {
                background: #1d4ed8;
                border-color: #3b82f6;
                color: #ffffff;
                font-weight: bold;
            }
            .ppm-tg-btn-primary:hover:not(:disabled) {
                background: #2563eb;
            }
            .ppm-tg-btn-success {
                background: #166534;
                border-color: #22c55e;
                color: #dcfce7;
                font-weight: bold;
            }
            .ppm-tg-btn-success:hover:not(:disabled) {
                background: #15803d;
            }
            .ppm-tg-btn-danger {
                background: #7f1d1d;
                border-color: #ef4444;
                color: #fee2e2;
            }
            .ppm-tg-btn-danger:hover {
                background: #991b1b;
            }
            .ppm-tg-charbar {
                background: #14171c;
                border-bottom: 1px solid #2b303b;
                padding: 6px 8px;
                display: flex;
                flex-direction: column;
                gap: 5px;
            }
            .ppm-tg-charbar-top {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 6px;
            }
            .ppm-tg-charbar-sub {
                display: flex;
                align-items: center;
                gap: 5px;
            }
            .ppm-tg-char-nav {
                display: flex;
                align-items: center;
                gap: 5px;
            }
            .ppm-tg-active-char {
                font-size: 11px;
                color: #9ca3af;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
                max-width: 175px;
            }
            .ppm-tg-active-char strong {
                color: #34d399;
            }
            .ppm-tg-toolbar {
                padding: 6px 8px;
                background: #1d2127;
                border-bottom: 1px solid #2c313c;
                display: flex;
                gap: 6px;
            }
            .ppm-tg-home-notice-wrap {
                padding: 6px 8px 0 8px;
                background: #1d2127;
            }
            .ppm-tg-yellow-balloon {
                background: rgba(180, 83, 9, 0.16);
                border: 1px solid rgba(250, 204, 21, 0.45);
                border-radius: 6px;
                padding: 6px 8px;
                font-size: 11px;
                line-height: 1.35;
                color: #fde68a;
            }
            .ppm-tg-search,
            .ppm-tg-input {
                width: 100%;
                background: #121418;
                border: 1px solid #363c48;
                border-radius: 4px;
                color: #e6e8ec;
                padding: 5px 8px;
                font-size: 11px;
                outline: none;
                box-sizing: border-box;
            }
            .ppm-tg-search:focus,
            .ppm-tg-input:focus {
                border-color: #60a5fa;
            }
            .ppm-tg-body {
                padding: 8px;
                overflow-y: auto;
                flex: 1;
                display: flex;
                flex-direction: column;
                gap: 7px;
                scrollbar-width: thin;
                scrollbar-color: #454d5e #181b20;
            }
            .ppm-tg-body.ppm-tg-body-chars {
                overflow-y: auto;
            }
            .ppm-tg-chars-top {
                flex-shrink: 0;
            }
            .ppm-tg-char-list-scroll {
                flex: 1 1 0;
                min-height: 92px;
                overflow-y: auto;
                display: flex;
                flex-direction: column;
                gap: 6px;
                padding-right: 2px;
                scrollbar-width: thin;
                scrollbar-color: #454d5e #181b20;
            }
            .ppm-tg-char-list-scroll::-webkit-scrollbar {
                width: 6px;
            }
            .ppm-tg-char-list-scroll::-webkit-scrollbar-track {
                background: #181b20;
            }
            .ppm-tg-char-list-scroll::-webkit-scrollbar-thumb {
                background: #3c4352;
                border-radius: 4px;
            }
            .ppm-tg-detect-row {
                display: flex;
                gap: 6px;
                align-items: center;
            }
            .ppm-tg-detect-btn {
                width: 100%;
                padding: 5px 8px;
                background: #1e3a5f;
                border-color: #3b82f6;
                color: #dbeafe;
                font-weight: 600;
            }
            .ppm-tg-detect-btn:hover:not(:disabled) {
                background: #254b7a;
                border-color: #60a5fa;
            }
            .ppm-tg-body::-webkit-scrollbar {
                width: 7px;
            }
            .ppm-tg-body::-webkit-scrollbar-track {
                background: #181b20;
            }
            .ppm-tg-body::-webkit-scrollbar-thumb {
                background: #3c4352;
                border-radius: 4px;
            }
            .ppm-tg-quest-btn {
                width: 100%;
                text-align: left;
                background: #222730;
                color: #e6e8ec;
                border: 1px solid #333946;
                border-radius: 6px;
                padding: 8px 10px;
                cursor: pointer;
                font-size: 12px;
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                transition: background 0.15s, border-color 0.15s;
            }
            .ppm-tg-quest-btn:hover {
                background: #2b323e;
                border-color: #60a5fa;
            }
            .ppm-tg-quest-btn.completed {
                border-color: #22c55e66;
                background: #1b2922;
            }
            .ppm-tg-quest-btn span.arrow {
                color: #8b949e;
                font-size: 11px;
                flex-shrink: 0;
            }
            .ppm-tg-quest-controls {
                background: #20252e;
                border: 1px solid #333a48;
                border-radius: 6px;
                padding: 8px;
                display: flex;
                flex-direction: column;
                gap: 7px;
            }
            .ppm-tg-quest-controls-row {
                display: flex;
                gap: 6px;
                flex-wrap: wrap;
            }
            .ppm-tg-quest-controls-row button {
                flex: 1;
                min-width: 130px;
                padding: 5px 8px;
            }
            .ppm-tg-helper-note {
                font-size: 10.5px;
                color: #9ca3af;
                line-height: 1.35;
            }
            .ppm-tg-post {
                background: #222730;
                border: 1px solid #313744;
                border-radius: 6px;
                padding: 9px 10px;
                line-height: 1.5;
                transition: border-color 0.2s, background 0.2s;
            }
            .ppm-tg-post.checked {
                background: #1b2421;
                border-color: #2e5947;
            }
            .ppm-tg-post.highlight-target {
                border-color: #60a5fa;
                box-shadow: 0 0 0 2px rgba(96, 165, 250, 0.35);
            }
            .ppm-tg-post-meta {
                display: flex;
                align-items: center;
                justify-content: space-between;
                font-size: 10px;
                color: #8b949e;
                margin-bottom: 6px;
                border-bottom: 1px solid #2d333f;
                padding-bottom: 4px;
                gap: 6px;
            }
            .ppm-tg-step-check-label {
                display: inline-flex;
                align-items: center;
                gap: 5px;
                cursor: pointer;
                color: #cbd5e1;
                user-select: none;
            }
            .ppm-tg-step-check-label input[type="checkbox"] {
                accent-color: #22c55e;
                cursor: pointer;
                margin: 0;
            }
            .ppm-tg-post-meta a {
                color: #60a5fa;
                text-decoration: none;
            }
            .ppm-tg-post-meta a:hover {
                text-decoration: underline;
            }
            .ppm-tg-post-text {
                word-break: break-word;
                white-space: pre-wrap;
            }
            .ppm-tg-post-text a {
                color: #7cc0ff;
                text-decoration: underline;
            }
            .ppm-tg-post-text blockquote,
            .ppm-tg-post-text .tgme_widget_message_blockquote {
                margin: 6px 0;
                padding: 5px 8px;
                border-left: 3px solid #60a5fa;
                background: rgba(96, 165, 250, 0.08);
                border-radius: 0 4px 4px 0;
                color: #d6e4ff;
            }
            .ppm-tg-post-img {
                display: block;
                max-width: 100%;
                border-radius: 4px;
                margin-top: 7px;
                border: 1px solid #3a4150;
                cursor: zoom-in;
            }
            .ppm-tg-ach-tabs {
                display: flex;
                gap: 5px;
                flex-shrink: 0;
            }
            .ppm-tg-ach-tab-btn {
                flex: 1 1 auto;
                min-width: 0;
                padding: 6px 6px;
                font-size: 11px;
                font-weight: bold;
                text-align: center;
                white-space: nowrap;
            }
            .ppm-tg-ach-header-box {
                background: #20252e;
                border: 1px solid #333a48;
                border-radius: 6px;
                padding: 8px 10px;
                display: flex;
                flex-direction: column;
                gap: 6px;
                flex-shrink: 0;
            }
            .ppm-tg-ach-summary {
                display: flex;
                align-items: center;
                justify-content: space-between;
                font-size: 11.5px;
                font-weight: bold;
                color: #e5e7eb;
                gap: 6px;
            }
            .ppm-tg-ach-pct {
                color: #34d399;
                font-size: 11.5px;
                white-space: nowrap;
            }
            .ppm-tg-ach-balloon {
                position: relative;
                background: rgba(234, 179, 8, 0.12);
                border: 1px solid rgba(250, 204, 21, 0.45);
                border-radius: 8px;
                padding: 7px 10px;
                color: #facc15;
                font-size: 11px;
                line-height: 1.35;
                flex-shrink: 0;
            }
            .ppm-tg-ach-balloon::before {
                content: '';
                position: absolute;
                top: -6px;
                left: 16px;
                width: 9px;
                height: 9px;
                background: #2c2817;
                border-left: 1px solid rgba(250, 204, 21, 0.45);
                border-top: 1px solid rgba(250, 204, 21, 0.45);
                transform: rotate(45deg);
            }
            .ppm-tg-ach-item {
                display: flex;
                align-items: center;
                gap: 8px;
                background: #222730;
                border: 1px solid #313744;
                border-radius: 5px;
                padding: 6px 9px;
                cursor: pointer;
                user-select: none;
                line-height: 1.35;
                transition: background 0.15s, border-color 0.15s;
            }
            .ppm-tg-ach-item:hover {
                background: #29303c;
                border-color: #4b5563;
            }
            .ppm-tg-ach-item.done {
                background: #1b2622;
                border-color: #2d5a47;
                color: #d1fae5;
            }
            .ppm-tg-ach-item input[type="checkbox"] {
                accent-color: #22c55e;
                cursor: pointer;
                margin: 0;
                flex-shrink: 0;
            }
            .ppm-tg-card {
                background: #222730;
                border: 1px solid #313744;
                border-radius: 6px;
                padding: 9px;
                display: flex;
                flex-direction: column;
                gap: 7px;
            }
            .ppm-tg-form-row {
                display: flex;
                gap: 5px;
                align-items: center;
            }
            .ppm-tg-form-row .ppm-tg-input-name {
                flex: 1.35;
                min-width: 0;
                padding: 4px 7px;
            }
            .ppm-tg-form-row .ppm-tg-input-id {
                flex: 0.9;
                min-width: 0;
                padding: 4px 7px;
            }
            .ppm-tg-form-row button {
                flex-shrink: 0;
                padding: 4px 8px;
            }
            .ppm-tg-backup-feedback {
                font-size: 11px;
                line-height: 1.35;
                display: none;
            }
            .ppm-tg-backup-feedback.ok {
                display: block;
                color: #4ade80;
            }
            .ppm-tg-backup-feedback.working {
                display: block;
                color: #93c5fd;
            }
            .ppm-tg-backup-feedback.err {
                display: block;
                color: #f87171;
            }
            .ppm-tg-char-item {
                display: flex;
                align-items: center;
                justify-content: space-between;
                background: #1b1f27;
                border: 1px solid #313744;
                border-radius: 5px;
                padding: 6px 8px;
                gap: 6px;
            }
            .ppm-tg-char-item.active {
                border-color: #34d399;
                background: #172722;
            }
            .ppm-tg-char-info {
                display: flex;
                flex-direction: column;
                overflow: hidden;
            }
            .ppm-tg-char-info strong {
                color: #f3f4f6;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .ppm-tg-char-info span {
                font-size: 10px;
                color: #9ca3af;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .ppm-tg-char-search-row {
                display: flex;
                gap: 6px;
                align-items: center;
            }
            .ppm-tg-char-sort-btn {
                flex-shrink: 0;
                padding: 5px 8px;
                font-weight: 700;
                white-space: nowrap;
            }
            .ppm-tg-char-left-ctrl {
                display: flex;
                align-items: center;
                gap: 4px;
                flex-shrink: 0;
            }
            .ppm-tg-char-drag {
                cursor: grab;
                user-select: none;
                touch-action: none;
                color: #64748b;
                font-size: 12px;
                line-height: 1;
                padding: 2px;
                border-radius: 3px;
            }
            .ppm-tg-char-drag:hover {
                color: #e2e8f0;
                background: rgba(148, 163, 184, 0.14);
            }
            .ppm-tg-char-drag.disabled {
                opacity: 0.25;
                cursor: default;
                pointer-events: none;
            }
            .ppm-tg-char-pos {
                min-width: 20px;
                padding: 2px 4px;
                background: #262c3a;
                border: 1px solid #394256;
                border-radius: 4px;
                color: #cbd5e1;
                font-size: 10px;
                font-weight: 700;
                cursor: pointer;
                text-align: center;
                line-height: 1.2;
            }
            .ppm-tg-char-pos:hover {
                border-color: #60a5fa;
                color: #ffffff;
            }
            .ppm-tg-char-pos-input {
                width: 34px;
                padding: 1px 3px;
                background: #11141a;
                color: #ffffff;
                border: 1px solid #60a5fa;
                border-radius: 4px;
                font-size: 10px;
                font-weight: 700;
                text-align: center;
                outline: none;
                box-sizing: border-box;
            }
            .ppm-tg-char-fav-btn {
                padding: 3px 5px;
                font-size: 11px;
                line-height: 1.2;
                border-radius: 4px;
                background: #262c3a;
                border: 1px solid #3c4456;
                color: #64748b;
                cursor: pointer;
            }
            .ppm-tg-char-fav-btn:hover {
                border-color: #facc15;
                color: #fde047;
            }
            .ppm-tg-char-fav-btn.is-fav {
                background: rgba(180, 83, 9, 0.25);
                border-color: rgba(250, 204, 21, 0.55);
                color: #facc15;
            }
            .ppm-tg-char-item.dragging {
                opacity: 0.45;
                border-color: #60a5fa;
            }
            .ppm-tg-char-item.drag-over-top {
                box-shadow: inset 0 2px 0 #60a5fa;
            }
            .ppm-tg-char-item.drag-over-bottom {
                box-shadow: inset 0 -2px 0 #60a5fa;
            }
            .ppm-tg-char-item-actions {
                display: flex;
                gap: 4px;
                flex-shrink: 0;
            }
            .ppm-tg-prog-subtitle {
                font-size: 11px;
                color: #cbd5e1;
                padding: 1px 2px 2px 2px;
            }
            .ppm-tg-prog-subtitle strong {
                color: #34d399;
            }
            .ppm-tg-prog-row {
                background: #222730;
                border: 1px solid #313744;
                border-radius: 6px;
                padding: 8px 9px;
                display: flex;
                flex-direction: column;
                gap: 6px;
            }
            .ppm-tg-prog-row.prog-card-ach {
                border-color: #785b18;
                background: linear-gradient(180deg, #24221b 0%, #1e2128 100%);
            }
            .ppm-tg-prog-row.prog-card-guides {
                border-color: #294869;
                background: linear-gradient(180deg, #1b242f 0%, #1d222b 100%);
            }
            .ppm-tg-prog-top {
                display: flex;
                justify-content: space-between;
                align-items: center;
                gap: 6px;
            }
            .ppm-tg-prog-badge {
                font-size: 10.5px;
                padding: 2px 8px;
                border-radius: 10px;
                font-weight: bold;
                white-space: nowrap;
            }
            .ppm-tg-prog-badge.pill-blue {
                background: #1e3a8a;
                color: #dbeafe;
                border: 1px solid #3b82f6;
            }
            .ppm-tg-prog-badge.done {
                background: #14532d;
                color: #86efac;
                border: 1px solid #22c55e;
            }
            .ppm-tg-prog-badge.doing {
                background: #1e3a8a;
                color: #93c5fd;
                border: 1px solid #3b82f6;
            }
            .ppm-tg-prog-badge.todo {
                background: #272c36;
                color: #9ca3af;
                border: 1px solid #3f4654;
            }
            .ppm-tg-prog-bar-bg {
                width: 100%;
                height: 6px;
                background: #121418;
                border-radius: 4px;
                overflow: hidden;
            }
            .ppm-tg-prog-bar-fill {
                height: 100%;
                background: #3b82f6;
                transition: width 0.25s;
            }
            .ppm-tg-prog-bar-fill.gold {
                background: #eab308;
            }
            .ppm-tg-prog-bar-fill.sky {
                background: #38bdf8;
            }
            .ppm-tg-prog-bar-fill.done {
                background: #22c55e;
            }
            .ppm-tg-status {
                text-align: center;
                color: #9ca3af;
                padding: 22px 12px;
                line-height: 1.5;
            }
            .ppm-tg-footer {
                background: #14171c;
                border-top: 1px solid #2b303b;
                padding: 5px 10px;
                font-size: 10px;
                font-weight: 600;
                color: #cbd5e1;
                text-align: center;
                letter-spacing: 0.3px;
                user-select: none;
                flex-shrink: 0;
            }
            .ppm-tg-resize-handle {
                position: absolute;
                right: 0;
                bottom: 0;
                width: 14px;
                height: 14px;
                cursor: nwse-resize;
                background: linear-gradient(135deg, transparent 50%, #586378 50%, #586378 65%, transparent 65%, transparent 80%, #586378 80%);
                opacity: 0.75;
                z-index: 2;
            }
            .ppm-tg-resize-handle:hover {
                opacity: 1;
            }
        `;
        document.head.appendChild(style);
    }

    function requisitarHtml(url) {
        return new Promise((resolve, reject) => {
            GM_xmlhttpRequest({
                method: 'GET',
                url,
                onload: (res) => {
                    if (res.status >= 200 && res.status < 300) {
                        resolve(res.responseText);
                    } else {
                        reject(new Error(`HTTP ${res.status}`));
                    }
                },
                onerror: () => reject(new Error(tUtils('Falha de rede', 'Network error')))
            });
        });
    }

    function parsearPaginaTelegram(html, baseUrl) {
        const parser = new DOMParser();
        const doc = parser.parseFromString(html, 'text/html');
        const wraps = Array.from(doc.querySelectorAll('.tgme_widget_message_wrap'));

        let menorIdNumerico = Infinity;
        const posts = [];

        for (const wrap of wraps) {
            const msg = wrap.querySelector('.tgme_widget_message');
            if (!msg) continue;

            const postAttr = msg.getAttribute('data-post') || '';
            const id = postAttr.split('/')[1] || '';
            const idNum = parseInt(id, 10);
            if (!isNaN(idNum) && idNum < menorIdNumerico) {
                menorIdNumerico = idNum;
            }

            if (msg.classList.contains('service_message')) continue;

            const textEl = msg.querySelector('.tgme_widget_message_text');
            const linkEl = msg.querySelector('a.tgme_widget_message_date');
            const photoWrap = msg.querySelector('.tgme_widget_message_photo_wrap');

            let imgUrl = '';
            if (photoWrap) {
                const bg = photoWrap.style.backgroundImage || '';
                const match = bg.match(/url\(['"]?(.*?)['"]?\)/);
                if (match && match[1]) imgUrl = match[1];
            }

            if (!textEl && !imgUrl) continue;

            let textoPuro = '';
            let htmlSeguro = '';
            if (textEl) {
                const clone = textEl.cloneNode(true);
                clone.querySelectorAll('br').forEach((br) => br.replaceWith('\n'));
                clone.querySelectorAll('a').forEach((a) => {
                    a.setAttribute('target', '_blank');
                    a.setAttribute('rel', 'noopener noreferrer');
                });
                textoPuro = clone.textContent.trim();
                htmlSeguro = clone.innerHTML;
            }

            posts.push({
                id,
                textoPuro,
                htmlSeguro,
                imgUrl,
                url: linkEl ? linkEl.href : baseUrl
            });
        }

        let proximoBefore = '';
        const linksBefore = Array.from(doc.querySelectorAll('a[href*="before="], [data-before]'));
        for (const el of linksBefore) {
            const attrBefore = el.getAttribute('data-before');
            if (attrBefore && /^\d+$/.test(attrBefore)) {
                proximoBefore = attrBefore;
                break;
            }
            const href = el.getAttribute('href') || '';
            const match = href.match(/before=(\d+)/);
            if (match && match[1]) {
                proximoBefore = match[1];
                break;
            }
        }

        return {
            posts,
            proximoBefore,
            menorId: isFinite(menorIdNumerico) ? String(menorIdNumerico) : '',
            totalWraps: wraps.length
        };
    }

    async function buscarCanalCompleto(quest, onProgress) {
        const urlBase = `https://t.me/s/${quest.slug}`;
        const paginasEmOrdem = [];
        const idsVistos = new Set();
        let beforeAtual = '';

        while (true) {
            const totalAtual = paginasEmOrdem.reduce((acc, p) => acc + p.length, 0);
            if (onProgress) onProgress(totalAtual);

            const url = beforeAtual ? `${urlBase}?before=${beforeAtual}` : urlBase;
            const html = await requisitarHtml(url);
            const { posts, proximoBefore, menorId, totalWraps } = parsearPaginaTelegram(html, urlBase);

            if (totalWraps === 0) break;

            const novosPagina = [];
            for (const post of posts) {
                if (!post.id || !idsVistos.has(post.id)) {
                    if (post.id) idsVistos.add(post.id);
                    novosPagina.push(post);
                }
            }

            if (novosPagina.length > 0) {
                paginasEmOrdem.unshift(novosPagina);
            }

            const proximoCursor = proximoBefore || menorId;
            if (!proximoCursor || proximoCursor === beforeAtual || Number(proximoCursor) <= 1 || novosPagina.length === 0) {
                break;
            }

            beforeAtual = proximoCursor;
        }

        const resultado = paginasEmOrdem.flat();
        resultado.forEach((p, idx) => {
            p.stepKey = p.id ? `id_${p.id}` : `idx_${idx}`;
        });
        return resultado;
    }

    function atualizarBarraChar() {
        const charBar = document.querySelector(`#${WIDGET_ID} .ppm-tg-charbar`);
        if (!charBar) return;

        const activeChar = getActiveChar();
        const temChars = appData.chars.length > 0;

        charBar.innerHTML = `
            <div class="ppm-tg-charbar-top">
                <div class="ppm-tg-char-nav">
                    <button type="button" class="ppm-tg-btn" data-action="open-chars">${tUtils('👤 Personagens', '👤 Characters')}</button>
                    ${temChars ? `<button type="button" class="ppm-tg-btn" data-action="open-progress">${tUtils('📊 Progresso', '📊 Progress')}</button>` : ''}
                </div>
                <div class="ppm-tg-active-char" title="${activeChar ? `${escapeHtml(activeChar.nome)} (ID: ${escapeHtml(activeChar.id)})` : tUtils('Nenhum personagem selecionado', 'No character selected')}">
                    ${activeChar ? `Char: <strong>${escapeHtml(activeChar.nome)}</strong>` : tUtils('Nenhum char selecionado', 'No char selected')}
                </div>
            </div>
            <div class="ppm-tg-charbar-sub">
                <button type="button" class="ppm-tg-btn" data-action="open-achievements">${tUtils('🏆 Conquistas', '🏆 Achievements')}</button>
            </div>
        `;

        charBar.querySelector('[data-action="open-chars"]').addEventListener('click', () => {
            termoBusca = '';
            scrollSalvoAtual = 0;
            const input = document.querySelector(`#${WIDGET_ID} .ppm-tg-search`);
            if (input) input.value = '';
            renderizarTelaPersonagens();
        });

        const btnProg = charBar.querySelector('[data-action="open-progress"]');
        if (btnProg) {
            btnProg.addEventListener('click', () => {
                termoBusca = '';
                scrollSalvoAtual = 0;
                const input = document.querySelector(`#${WIDGET_ID} .ppm-tg-search`);
                if (input) input.value = '';
                renderizarTelaProgresso();
            });
        }

        charBar.querySelector('[data-action="open-achievements"]').addEventListener('click', () => {
            termoBusca = '';
            scrollSalvoAtual = 0;
            abaConquistas = '';
            const input = document.querySelector(`#${WIDGET_ID} .ppm-tg-search`);
            if (input) input.value = '';
            renderizarTelaConquistas(0);
        });
    }

    function atualizarCabecalho(titulo, mostrarVoltar, mostrarRefresh, mostrarToolbar, placeholderBusca = '', textoBotaoVoltar = tUtils('← Quests', '← Quests')) {
        const titleEl = document.querySelector(`#${WIDGET_ID} .ppm-tg-title`);
        const backBtn = document.querySelector(`#${WIDGET_ID} [data-action="back"]`);
        const refreshBtn = document.querySelector(`#${WIDGET_ID} [data-action="refresh"]`);
        const toolbar = document.querySelector(`#${WIDGET_ID} .ppm-tg-toolbar`);
        const searchInput = document.querySelector(`#${WIDGET_ID} .ppm-tg-search`);

        const bodyEl = document.querySelector(`#${WIDGET_ID} .ppm-tg-body`);
        if (bodyEl) {
            bodyEl.classList.toggle('ppm-tg-body-chars', telaAtual === 'personagens');
        }
        const homeNoticeWrap = document.querySelector(`#${WIDGET_ID} .ppm-tg-home-notice-wrap`);
        if (homeNoticeWrap) {
            homeNoticeWrap.style.display = telaAtual === 'lista' ? 'block' : 'none';
        }

        if (titleEl) titleEl.textContent = titulo;
        if (backBtn) {
            backBtn.textContent = textoBotaoVoltar;
            backBtn.style.display = mostrarVoltar ? 'inline-block' : 'none';
        }
        if (refreshBtn) refreshBtn.style.display = mostrarRefresh ? 'inline-block' : 'none';
        if (toolbar) toolbar.style.display = mostrarToolbar ? 'flex' : 'none';
        if (searchInput) {
            searchInput.value = termoBusca;
            if (placeholderBusca) searchInput.placeholder = placeholderBusca;
        }
    }

    function aplicarScrollERegistrar(body, scrollAlvo) {
        if (!body) return;
        if (typeof scrollAlvo === 'number') {
            body.scrollTop = scrollAlvo;
            scrollSalvoAtual = scrollAlvo;
        }
        salvarEstadoCompleto();
    }

    function renderizarListaQuests(scrollAlvo = 0) {
        telaAtual = 'lista';
        questAtual = null;
        atualizarBarraChar();
        atualizarCabecalho(tUtils('🔍 Quests & Conquistas', '🔍 Quests & Achievements'), false, false, true, tUtils('Filtrar quest pelo nome...', 'Filter quest by name...'));

        const body = document.querySelector(`#${WIDGET_ID} .ppm-tg-body`);
        const activeChar = getActiveChar();

        const filtro = termoBusca.toLowerCase().trim();
        const questsOrdenadas = obterQuestsOrdenadas();
        const filtradas = filtro
            ? questsOrdenadas.filter((q) => obterNomeQuest(q).toLowerCase().includes(filtro) || q.nome.toLowerCase().includes(filtro))
            : questsOrdenadas;

        body.innerHTML = '';

        if (!filtradas.length) {
            body.innerHTML = `<div class="ppm-tg-status">${fmtUtils('Nenhuma quest encontrada para "<b>{q}</b>".', 'No quests found for "<b>{q}</b>".', { q: escapeHtml(termoBusca) })}</div>`;
            aplicarScrollERegistrar(body, scrollAlvo);
            return;
        }

        filtradas.forEach((quest) => {
            const prog = activeChar ? getQuestProgress(activeChar.id, quest.slug) : null;
            const concluida = Boolean(prog && prog.completed);
            const marcados = prog ? prog.checkedIds.length : 0;
            const total = prog ? prog.totalKnown : 0;

            let statusBadge = tUtils('Abrir →', 'Open →');
            if (activeChar) {
                if (concluida) {
                    statusBadge = tUtils('✅ Realizada →', '✅ Completed →');
                } else if (marcados > 0) {
                    statusBadge = total > 0 ? `⏳ ${marcados}/${total} →` : `⏳ ${marcados} →`;
                }
            }

            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `ppm-tg-quest-btn${concluida ? ' completed' : ''}`;
            btn.innerHTML = `
                <span>${escapeHtml(obterNomeQuest(quest))}</span>
                <span class="arrow">${statusBadge}</span>
            `;
            btn.addEventListener('click', () => {
                termoBusca = '';
                scrollSalvoAtual = 0;
                const input = document.querySelector(`#${WIDGET_ID} .ppm-tg-search`);
                if (input) input.value = '';
                abrirQuest(quest, false, 0);
            });
            body.appendChild(btn);
        });

        aplicarScrollERegistrar(body, scrollAlvo);
    }

    function limparNomeCharContaTg(nome) {
        return String(nome || '')
            .replace(/\s*\(\d+\s+(?:new|unread|nova|novas)\s+(?:message|messages|mensagem|mensagens)\)\s*$/i, '')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function normalizarNomeComparacaoTg(nome) {
        let txt = limparNomeCharContaTg(nome).toLowerCase();
        try {
            txt = txt.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        } catch (_) { /* ignore */ }
        return txt.replace(/[^a-z0-9]+/g, ' ').trim();
    }

    function ehOpcaoSelecaoPersonagemTg(nome) {
        const limpo = limparNomeCharContaTg(nome);
        return /^(?:ir\s+para\s+a?\s*p[áa]gina\s+de\s+sele[çc][ãa]o\s+de\s+personagem|go\s+to\s+(?:the\s+)?character\s+selection\s+page|sele[çc][ãa]o\s+de\s+personagem|escolher\s+personagem|choose\s+(?:a\s+)?character|select\s+character)/i.test(limpo);
    }

    function ehOpcaoCharInvalidaTg(nome, valor) {
        const val = String(valor || '').trim();
        const limpo = limparNomeCharContaTg(nome);
        if (!limpo || /^-{2,}$/.test(limpo) || !val || val === '-1' || val === '0') return true;
        return ehOpcaoSelecaoPersonagemTg(limpo);
    }

    function lerIdCharAtivoEmDocTg(doc) {
        const root = doc || document;
        const sidemenu = root.getElementById?.('ppm-sidemenu') || root.querySelector?.('#ppm-sidemenu');
        if (sidemenu) {
            const links = Array.from(sidemenu.querySelectorAll('a[href*="/Character/"]'));
            for (const a of links) {
                const m = (a.getAttribute('href') || '').match(/\/Character\/(?:Achievements|Items|Diary|Blog|Relations)?\/?(\d+)(?:[/?#]|$)/i);
                if (m && m[1]) return String(m[1]);
            }
            const idHolder = sidemenu.querySelector('.idHolder');
            const txt = String(idHolder?.textContent || '').trim();
            if (/^\d+$/.test(txt)) return txt;
        }
        return '';
    }

    function encontrarBotaoTrocaIfrTg(doc, ddl) {
        if (!doc || !ddl) return null;
        const porId = doc.querySelector("input[id$='_ucCharacterBar_btnChangeCharacter'], input[id*='btnChangeCharacter'], button[id*='btnChangeCharacter']");
        if (porId) return porId;
        const escopo = ddl.parentElement;
        if (escopo) {
            return escopo.querySelector('input[type="image"], input[type="submit"], button, a[href*="__doPostBack"]');
        }
        return null;
    }

    function criarIframeDeteccaoTg() {
        const antigo = document.getElementById('ppm-tg-detect-frame');
        if (antigo) antigo.remove();
        const iframe = document.createElement('iframe');
        iframe.id = 'ppm-tg-detect-frame';
        // Largura desktop evita que o Popmundo esconda a barra de personagem no menu mobile (display:none)
        iframe.style.cssText = 'position:fixed;left:-10000px;top:-10000px;width:1024px;height:768px;border:0;opacity:0;pointer-events:none;';
        document.body.appendChild(iframe);
        return iframe;
    }

    function aguardarLoadIframeTg(iframe, triggerFn = null, timeoutMs = 25000) {
        return new Promise((resolve, reject) => {
            let finalizado = false;
            let pollTimer = null;
            try {
                if (iframe.contentDocument) {
                    iframe.contentDocument.__pmTgOldDoc = true;
                }
            } catch (_) { /* ignore */ }

            const limpar = () => {
                clearTimeout(timer);
                if (pollTimer) {
                    clearInterval(pollTimer);
                    pollTimer = null;
                }
                iframe.removeEventListener('load', onLoad);
            };

            const concluir = (err = null) => {
                if (finalizado) return;
                finalizado = true;
                limpar();
                if (err) {
                    reject(err);
                    return;
                }
                setTimeout(() => resolve(iframe.contentDocument), 90);
            };

            const timer = setTimeout(() => {
                try {
                    const doc = iframe.contentDocument;
                    if (doc && !doc.__pmTgOldDoc && doc.location?.href !== 'about:blank' && (doc.readyState === 'complete' || doc.readyState === 'interactive') && doc.body?.children?.length > 0) {
                        concluir();
                        return;
                    }
                } catch (_) { /* ignore */ }
                concluir(new Error(tUtils('Tempo esgotado ao carregar página em segundo plano.', 'Timed out loading background page.')));
            }, timeoutMs);

            function onLoad() {
                if (finalizado) return;
                try {
                    const doc = iframe.contentDocument;
                    if (!doc || doc.location?.href === 'about:blank') return;
                } catch (_) { /* ignore */ }
                concluir();
            }

            pollTimer = setInterval(() => {
                if (finalizado) return;
                try {
                    const doc = iframe.contentDocument;
                    if (doc && !doc.__pmTgOldDoc && doc.location?.href !== 'about:blank' && doc.readyState === 'complete' && doc.body?.children?.length > 0) {
                        concluir();
                    }
                } catch (_) { /* ignore */ }
            }, 200);

            iframe.addEventListener('load', onLoad);
            if (typeof triggerFn === 'function') {
                try {
                    triggerFn();
                } catch (err) {
                    concluir(err);
                }
            }
        });
    }

    async function acionarTrocaDropdownIframeTg(iframe, docAtual, guidAlvo) {
        const ddl = docAtual?.querySelector?.("select[id$='_ucCharacterBar_ddlCurrentCharacter'], select[id*='ddlCurrentCharacter']");
        if (!ddl) {
            throw new Error(tUtils('Caixa de seleção de personagem não encontrada.', 'Character dropdown not found.'));
        }
        const mobBtn = docAtual?.querySelector?.("#ctl00_ctl10_aMobMenu, a[id$='_aMobMenu'], a.top-menu-mobmenu-display");
        if (mobBtn && typeof mobBtn.click === 'function') {
            try {
                const st = iframe.contentWindow?.getComputedStyle?.(ddl);
                if (st && st.display === 'none') mobBtn.click();
            } catch (_) { /* ignore */ }
        }
        ddl.value = guidAlvo;
        const btn = encontrarBotaoTrocaIfrTg(docAtual, ddl);
        const controlName = btn?.name || (ddl.name ? ddl.name.replace(/ddlCurrentCharacter$/, 'btnChangeCharacter') : '');

        return await aguardarLoadIframeTg(iframe, () => {
            const form = ddl.form || docAtual.forms?.[0];
            if (form && controlName) {
                const evTarget = form.querySelector('input[name="__EVENTTARGET"]');
                const evArg = form.querySelector('input[name="__EVENTARGUMENT"]');
                if (evTarget) evTarget.value = controlName;
                if (evArg) evArg.value = '';
            }
            if (btn && typeof btn.click === 'function') {
                btn.click();
            } else if (controlName && typeof iframe.contentWindow?.__doPostBack === 'function') {
                iframe.contentWindow.__doPostBack(controlName, '');
            } else if (form) {
                form.submit();
            } else {
                throw new Error(tUtils('Botão de troca de personagem não encontrado.', 'Character switch button not found.'));
            }
        });
    }

    function extrairCardsEscolhaPersonagemTg(doc) {
        const cards = [];
        const vistosBox = new Set();
        if (!doc) return cards;

        const conteudo = doc.querySelector?.('#ppm-content, #ctl00_cphLeftColumn') || doc.body || doc;
        const boxes = Array.from(conteudo.querySelectorAll?.('.box') || []);
        boxes.forEach(box => {
            if (box.closest?.('#ppm-sidemenu, #ctl00_cphRightColumn') || vistosBox.has(box)) return;
            vistosBox.add(box);

            const h2 = box.querySelector('h2');
            const nomeH2 = limparNomeCharContaTg(h2?.textContent || '');
            if (!nomeH2 || /^(?:escolha\s+o\s+personagem|choose\s+(?:a\s+)?character|controlando\s+mais\s+de\s+um\s+personagem|controlling\s+more\s+than\s+one\s+character|menu)$/i.test(nomeH2)) {
                return;
            }

            const btnEscolher = Array.from(box.querySelectorAll('input[type="submit"], button, input[type="button"]')).find(el => {
                const txt = limparNomeCharContaTg(el.value || el.textContent || '');
                return /^(?:escolher|choose|select|play)\b/i.test(txt);
            }) || null;

            const idHolder = box.querySelector('.idHolder');
            const txtIdHolder = String(idHolder?.textContent || '').trim();
            let id = /^\d+$/.test(txtIdHolder) ? txtIdHolder : '';

            if (!id) {
                const linkChar = box.querySelector('a[href*="/Character/"]');
                const mLink = (linkChar?.getAttribute('href') || '').match(/\/Character\/(?:[^/]+\/)?(\d+)(?:[/?#]|$)/i);
                if (mLink && mLink[1]) id = String(mLink[1]);
            }

            if (!btnEscolher && !id) return;

            cards.push({
                id,
                nome: nomeH2,
                box,
                btnEscolher
            });
        });

        return cards;
    }

    async function buscarDocFetchTg(url) {
        const res = await fetch(url, { credentials: 'include' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const html = await res.text();
        return {
            url: res.url || url,
            doc: new DOMParser().parseFromString(html, 'text/html')
        };
    }

    async function enviarPostFormTg(pageUrl, doc, form, overrides = [], triggerEl = null) {
        const body = new URLSearchParams();
        const formEl = form || doc.querySelector('form') || doc.forms?.[0];
        if (!formEl) throw new Error('Formulário não encontrado');

        Array.from(formEl.querySelectorAll('input, select, textarea')).forEach(el => {
            const nome = el.getAttribute('name') || el.name;
            if (!nome) return;
            const tipo = String(el.getAttribute('type') || '').toLowerCase();
            if ((tipo === 'checkbox' || tipo === 'radio') && !el.checked) return;
            if (['submit', 'button', 'image', 'reset'].includes(tipo)) return;
            body.set(nome, el.value || '');
        });

        ['__VIEWSTATE', '__VIEWSTATEGENERATOR', '__EVENTVALIDATION', '__PREVIOUSPAGE'].forEach(hiddenName => {
            const hEl = doc.querySelector(`input[name="${hiddenName}"]`);
            if (hEl) body.set(hiddenName, hEl.value || '');
        });

        overrides.forEach(([k, v]) => {
            if (k) body.set(k, v);
        });

        if (triggerEl) {
            const tipo = String(triggerEl.getAttribute?.('type') || '').toLowerCase();
            const nomeBtn = triggerEl.getAttribute?.('name') || triggerEl.name || '';
            if (tipo === 'image' && nomeBtn) {
                body.set(`${nomeBtn}.x`, '5');
                body.set(`${nomeBtn}.y`, '5');
            } else if (nomeBtn) {
                body.set(nomeBtn, triggerEl.getAttribute?.('value') || triggerEl.value || triggerEl.textContent || 'Go');
            } else {
                const href = triggerEl.getAttribute?.('href') || '';
                const mPb = href.match(/__doPostBack\(['"]([^'"]+)['"]\s*,\s*['"]([^'"]*)['"]\)/i);
                if (mPb) {
                    body.set('__EVENTTARGET', mPb[1]);
                    body.set('__EVENTARGUMENT', mPb[2]);
                }
            }
        }

        const actionAttr = formEl.getAttribute?.('action') || '';
        const actionUrl = new URL(actionAttr || pageUrl, pageUrl).href;
        const res = await fetch(actionUrl, {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: body.toString()
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const html = await res.text();
        return {
            url: res.url || actionUrl,
            doc: new DOMParser().parseFromString(html, 'text/html')
        };
    }

    async function acionarTrocaDropdownFetchTg(pageUrl, docAtual, guidAlvo) {
        const ddl = docAtual?.querySelector?.("select[id$='_ucCharacterBar_ddlCurrentCharacter'], select[id*='ddlCurrentCharacter']");
        if (!ddl) return null;
        const ddlName = ddl.getAttribute('name') || ddl.name;
        if (!ddlName) return null;
        const btn = encontrarBotaoTrocaIfrTg(docAtual, ddl);
        const form = ddl.form || ddl.closest?.('form') || docAtual.querySelector('form') || docAtual.forms?.[0];
        if (!form) return null;

        if (!btn) {
            return await enviarPostFormTg(pageUrl, docAtual, form, [
                [ddlName, guidAlvo],
                ['__EVENTTARGET', ddlName],
                ['__EVENTARGUMENT', '']
            ], null);
        }
        return await enviarPostFormTg(pageUrl, docAtual, form, [[ddlName, guidAlvo]], btn);
    }

    async function detectarPersonagensViaFetchTg(ctxConta) {
        const { guidAnterior, nomeAtivoBarra, normAtivo, optSelecao, opcoesDropdownChars } = ctxConta;
        let idAtivoInicial = ctxConta.idAtivoInicial;
        const urlCharBase = new URL('/World/Popmundo.aspx/Character', location.origin).href;

        let pagAtual = await buscarDocFetchTg(urlCharBase);
        if (!idAtivoInicial) {
            idAtivoInicial = lerIdCharAtivoEmDocTg(pagAtual.doc);
        }

        const encontrados = [];
        if (nomeAtivoBarra && idAtivoInicial && !ehOpcaoSelecaoPersonagemTg(nomeAtivoBarra)) {
            encontrados.push({ id: idAtivoInicial, nome: nomeAtivoBarra });
        }

        let restaurado = false;
        async function restaurarPorFetch(pag) {
            if (restaurado || !guidAnterior || !pag?.doc) return;
            try {
                const ddlI = pag.doc.querySelector("select[id$='_ucCharacterBar_ddlCurrentCharacter'], select[id*='ddlCurrentCharacter']");
                if (ddlI && Array.from(ddlI.options || []).some(o => String(o.value || '').trim() === guidAnterior)) {
                    await acionarTrocaDropdownFetchTg(pag.url, pag.doc, guidAnterior);
                    restaurado = true;
                    return;
                }
                const cards = extrairCardsEscolhaPersonagemTg(pag.doc);
                const primeiroNome = nomeAtivoBarra.split(/\s+/)[0] || '';
                const cardAlvo =
                    cards.find(c => idAtivoInicial && c.id === idAtivoInicial) ||
                    cards.find(c => normAtivo && normalizarNomeComparacaoTg(c.nome) === normAtivo) ||
                    cards.find(c => primeiroNome && normalizarNomeComparacaoTg(c.nome).startsWith(normalizarNomeComparacaoTg(primeiroNome)));
                if (cardAlvo?.btnEscolher) {
                    const formCard = cardAlvo.btnEscolher.closest?.('form') || pag.doc.querySelector('form') || pag.doc.forms?.[0];
                    await enviarPostFormTg(pag.url, pag.doc, formCard, [], cardAlvo.btnEscolher);
                    restaurado = true;
                }
            } catch (_) { /* ignore */ }
        }

        if (optSelecao) {
            try {
                const pagChoose = await acionarTrocaDropdownFetchTg(pagAtual.url, pagAtual.doc, optSelecao.value);
                if (!pagChoose) return null;
                pagAtual = pagChoose;
                const cards = extrairCardsEscolhaPersonagemTg(pagAtual.doc);
                if (!cards.length) {
                    await restaurarPorFetch(pagAtual);
                    return null; // Aciona fallback por iframe se fetch POST não retornou os cards
                }

                if (idAtivoInicial && normAtivo) {
                    cards.forEach(c => {
                        if (!c.id && normalizarNomeComparacaoTg(c.nome) === normAtivo) {
                            c.id = idAtivoInicial;
                        }
                    });
                }

                const faltantes = cards
                    .filter(c => !c.id && c.btnEscolher)
                    .map(c => ({ nome: c.nome, norm: normalizarNomeComparacaoTg(c.nome) }));

                for (const alvo of faltantes) {
                    const cardAtual = extrairCardsEscolhaPersonagemTg(pagAtual.doc).find(c => normalizarNomeComparacaoTg(c.nome) === alvo.norm);
                    if (!cardAtual?.btnEscolher) continue;
                    const formCard = cardAtual.btnEscolher.closest?.('form') || pagAtual.doc.querySelector('form') || pagAtual.doc.forms?.[0];
                    pagAtual = await enviarPostFormTg(pagAtual.url, pagAtual.doc, formCard, [], cardAtual.btnEscolher);
                    const idLido = lerIdCharAtivoEmDocTg(pagAtual.doc);
                    if (idLido) {
                        const cardOriginal = cards.find(c => normalizarNomeComparacaoTg(c.nome) === alvo.norm);
                        if (cardOriginal) cardOriginal.id = idLido;
                    }
                    const ddlVolta = pagAtual.doc.querySelector("select[id$='_ucCharacterBar_ddlCurrentCharacter'], select[id*='ddlCurrentCharacter']");
                    const optSelVolta = Array.from(ddlVolta?.options || []).find(o => ehOpcaoSelecaoPersonagemTg(o.text || o.textContent || ''));
                    if (optSelVolta) {
                        const voltar = await acionarTrocaDropdownFetchTg(pagAtual.url, pagAtual.doc, optSelVolta.value);
                        if (voltar) pagAtual = voltar;
                    }
                }

                cards.forEach(c => {
                    if (c.id && c.nome) encontrados.push({ id: c.id, nome: c.nome });
                });
                await restaurarPorFetch(pagAtual);
                return encontrados;
            } finally {
                if (!restaurado) await restaurarPorFetch(pagAtual);
            }
        } else {
            const pendentes = opcoesDropdownChars.filter(o => {
                const norm = normalizarNomeComparacaoTg(o.nome);
                if (norm === normAtivo && idAtivoInicial) return false;
                const jaSalvo = appData.chars.find(c => normalizarNomeComparacaoTg(c.nome) === norm && /^\d+$/.test(String(c.id)));
                if (jaSalvo) {
                    encontrados.push({ id: String(jaSalvo.id), nome: o.nome });
                    return false;
                }
                return true;
            });

            if (pendentes.length > 0) {
                try {
                    for (const pend of pendentes) {
                        const prox = await acionarTrocaDropdownFetchTg(pagAtual.url, pagAtual.doc, pend.guid);
                        if (!prox) return null;
                        pagAtual = prox;
                        const idLido = lerIdCharAtivoEmDocTg(pagAtual.doc);
                        if (!idLido) {
                            await restaurarPorFetch(pagAtual);
                            return null;
                        }
                        encontrados.push({ id: idLido, nome: pend.nome });
                    }
                    await restaurarPorFetch(pagAtual);
                } finally {
                    if (!restaurado) await restaurarPorFetch(pagAtual);
                }
            }
            return encontrados;
        }
    }

    async function detectarPersonagensDaContaTg() {
        const ddl = document.querySelector("select[id$='_ucCharacterBar_ddlCurrentCharacter'], select[id*='ddlCurrentCharacter']");
        if (!ddl || !ddl.options || !ddl.options.length) {
            return { totalConta: 0, adicionados: 0, atualizados: 0 };
        }

        const guidAnterior = String(ddl.value || '').trim();
        const optAtiva = ddl.selectedIndex >= 0 ? ddl.options[ddl.selectedIndex] : null;
        const nomeAtivoBarra = limparNomeCharContaTg(optAtiva?.text || optAtiva?.textContent || '');
        const idAtivoInicial = lerIdCharAtivoEmDocTg(document);

        let optSelecao = null;
        const opcoesDropdownChars = [];
        Array.from(ddl.options).forEach(opt => {
            const nome = limparNomeCharContaTg(opt.text || opt.textContent || '');
            const val = String(opt.value || '').trim();
            if (!nome || /^-{2,}$/.test(nome) || !val) return;
            if (ehOpcaoSelecaoPersonagemTg(nome)) {
                if (!optSelecao) optSelecao = { nome, value: val };
                return;
            }
            if (val === '-1' || val === '0') return;
            opcoesDropdownChars.push({ nome, guid: val });
        });

        const normAtivo = normalizarNomeComparacaoTg(nomeAtivoBarra);
        let encontrados = null;

        try {
            encontrados = await detectarPersonagensViaFetchTg({
                guidAnterior,
                nomeAtivoBarra,
                normAtivo,
                idAtivoInicial,
                optSelecao,
                opcoesDropdownChars
            });
        } catch (_) {
            encontrados = null;
        }

        if (!Array.isArray(encontrados) || encontrados.length === 0) {
            encontrados = [];
            if (nomeAtivoBarra && idAtivoInicial && !ehOpcaoSelecaoPersonagemTg(nomeAtivoBarra)) {
                encontrados.push({ id: idAtivoInicial, nome: nomeAtivoBarra });
            }

            let iframe = null;
            let restaurado = false;

            async function tentarVoltarParaCharAnterior(docAtual) {
                if (restaurado || !guidAnterior) return;
                try {
                    const ddlI = docAtual?.querySelector?.("select[id$='_ucCharacterBar_ddlCurrentCharacter'], select[id*='ddlCurrentCharacter']");
                    if (ddlI && Array.from(ddlI.options || []).some(o => String(o.value || '').trim() === guidAnterior)) {
                        await acionarTrocaDropdownIframeTg(iframe, docAtual, guidAnterior);
                        restaurado = true;
                        return;
                    }
                    const cards = extrairCardsEscolhaPersonagemTg(docAtual);
                    const primeiroNome = nomeAtivoBarra.split(/\s+/)[0] || '';
                    const cardAlvo =
                        cards.find(c => idAtivoInicial && c.id === idAtivoInicial) ||
                        cards.find(c => normAtivo && normalizarNomeComparacaoTg(c.nome) === normAtivo) ||
                        cards.find(c => primeiroNome && normalizarNomeComparacaoTg(c.nome).startsWith(normalizarNomeComparacaoTg(primeiroNome)));

                    if (cardAlvo?.btnEscolher) {
                        await aguardarLoadIframeTg(iframe, () => cardAlvo.btnEscolher.click());
                        restaurado = true;
                    }
                } catch (_) { /* best-effort restore */ }
            }

            const urlInicioIframe = new URL('/World/Popmundo.aspx/Character', location.origin).href;

            if (optSelecao) {
                iframe = criarIframeDeteccaoTg();
                let docAtual = null;
                try {
                    docAtual = await aguardarLoadIframeTg(iframe, () => {
                        iframe.src = urlInicioIframe;
                    });

                    docAtual = await acionarTrocaDropdownIframeTg(iframe, docAtual, optSelecao.value);
                    let cards = extrairCardsEscolhaPersonagemTg(docAtual);

                    if (idAtivoInicial && normAtivo) {
                        cards.forEach(c => {
                            if (!c.id && normalizarNomeComparacaoTg(c.nome) === normAtivo) {
                                c.id = idAtivoInicial;
                            }
                        });
                    }

                    const faltantes = cards
                        .filter(c => !c.id && c.btnEscolher)
                        .map(c => ({ nome: c.nome, norm: normalizarNomeComparacaoTg(c.nome) }));

                    for (const alvo of faltantes) {
                        const cardAtual = extrairCardsEscolhaPersonagemTg(docAtual).find(c => normalizarNomeComparacaoTg(c.nome) === alvo.norm);
                        if (!cardAtual?.btnEscolher) continue;

                        docAtual = await aguardarLoadIframeTg(iframe, () => cardAtual.btnEscolher.click());
                        const idLido = lerIdCharAtivoEmDocTg(docAtual);
                        if (idLido) {
                            const cardOriginal = cards.find(c => normalizarNomeComparacaoTg(c.nome) === alvo.norm);
                            if (cardOriginal) cardOriginal.id = idLido;
                        }

                        const ddlVolta = docAtual?.querySelector?.("select[id$='_ucCharacterBar_ddlCurrentCharacter'], select[id*='ddlCurrentCharacter']");
                        const optSelVolta = Array.from(ddlVolta?.options || []).find(o => ehOpcaoSelecaoPersonagemTg(o.text || o.textContent || ''));
                        if (optSelVolta) {
                            docAtual = await acionarTrocaDropdownIframeTg(iframe, docAtual, optSelVolta.value);
                        }
                    }

                    cards.forEach(c => {
                        if (c.id && c.nome) {
                            encontrados.push({ id: c.id, nome: c.nome });
                        }
                    });

                    await tentarVoltarParaCharAnterior(docAtual);
                } finally {
                    if (!restaurado && docAtual) {
                        await tentarVoltarParaCharAnterior(docAtual);
                    }
                    if (iframe && iframe.parentNode) {
                        iframe.parentNode.removeChild(iframe);
                    }
                }
            } else {
                const pendentes = opcoesDropdownChars.filter(o => {
                    const norm = normalizarNomeComparacaoTg(o.nome);
                    if (norm === normAtivo && idAtivoInicial) return false;
                    const jaSalvo = appData.chars.find(c => normalizarNomeComparacaoTg(c.nome) === norm && /^\d+$/.test(String(c.id)));
                    if (jaSalvo) {
                        encontrados.push({ id: String(jaSalvo.id), nome: o.nome });
                        return false;
                    }
                    return true;
                });

                if (pendentes.length > 0) {
                    iframe = criarIframeDeteccaoTg();
                    let docAtual = null;
                    try {
                        docAtual = await aguardarLoadIframeTg(iframe, () => {
                            iframe.src = urlInicioIframe;
                        });
                        for (const pend of pendentes) {
                            docAtual = await acionarTrocaDropdownIframeTg(iframe, docAtual, pend.guid);
                            const idLido = lerIdCharAtivoEmDocTg(docAtual);
                            if (idLido) {
                                encontrados.push({ id: idLido, nome: pend.nome });
                            }
                        }
                        await tentarVoltarParaCharAnterior(docAtual);
                    } finally {
                        if (!restaurado && docAtual) {
                            await tentarVoltarParaCharAnterior(docAtual);
                        }
                        if (iframe && iframe.parentNode) {
                            iframe.parentNode.removeChild(iframe);
                        }
                    }
                }
            }
        }

        // Deduplica lista encontrada mantendo ordem de aparição e priorizando ID numérico
        const candidatos = [];
        const vistosNorm = new Set();
        encontrados.forEach(item => {
            const norm = normalizarNomeComparacaoTg(item.nome);
            if (!norm || !item.id || vistosNorm.has(norm)) return;
            vistosNorm.add(norm);
            candidatos.push({ id: String(item.id), nome: item.nome });
        });

        if (!candidatos.length) {
            return { totalConta: 0, adicionados: 0, atualizados: 0 };
        }

        recarregarDadosAppTg();
        let adicionados = 0;
        let atualizados = 0;

        candidatos.forEach(cand => {
            const normCand = normalizarNomeComparacaoTg(cand.nome);
            const porId = appData.chars.find(c => c.id === cand.id);
            if (porId) {
                if (cand.nome && porId.nome !== cand.nome) {
                    porId.nome = cand.nome;
                    atualizados++;
                }
                return;
            }

            const porNome = appData.chars.find(c => normalizarNomeComparacaoTg(c.nome) === normCand);
            if (porNome) {
                if (String(porNome.id).startsWith('guid:') && /^\d+$/.test(cand.id)) {
                    migrarIdCharAppData(porNome.id, cand.id);
                    porNome.id = cand.id;
                    atualizados++;
                }
                return;
            }

            appData.chars.push({ id: cand.id, nome: cand.nome });
            adicionados++;
        });

        if (!appData.activeCharId && appData.chars.length > 0) {
            const matchAtivo = normAtivo ? appData.chars.find(c => normalizarNomeComparacaoTg(c.nome) === normAtivo) : null;
            appData.activeCharId = matchAtivo ? matchAtivo.id : appData.chars[0].id;
        }

        salvarDadosApp();
        sincronizarCharAtivoComJogoTg(document);
        return { totalConta: candidatos.length, adicionados, atualizados };
    }

    function renderizarTelaPersonagens(scrollAlvo = 0) {
        recarregarDadosAppTg();
        telaAtual = 'personagens';
        questAtual = null;
        atualizarBarraChar();
        atualizarCabecalho(tUtils('👤 Personagens', '👤 Characters'), true, false, false, '', tUtils('← Voltar', '← Back'));

        const body = document.querySelector(`#${WIDGET_ID} .ppm-tg-body`);
        const activeChar = getActiveChar();

        body.innerHTML = `
            <div class="ppm-tg-chars-top" style="display:flex;flex-direction:column;gap:7px;">
                <div class="ppm-tg-card">
                    <div style="font-weight:bold;color:#93c5fd;">${tUtils('Detectar personagens na conta', 'Detect account characters')}</div>
                    <div class="ppm-tg-helper-note">
                        ${tUtils('Use o botão Detectar personagens para carregar todos os presentes na conta.', 'Use the Detect characters button to load all characters on the account.')}
                    </div>
                    <div class="ppm-tg-detect-row">
                        <button type="button" class="ppm-tg-btn ppm-tg-detect-btn" id="ppm-tg-detect-chars" ${detectandoPersonagens ? 'disabled' : ''}>
                            ${detectandoPersonagens ? tUtils('⏳ Detectando personagens...', '⏳ Detecting characters...') : tUtils('🔍 Detectar personagens', '🔍 Detect characters')}
                        </button>
                    </div>
                    <div class="ppm-tg-backup-feedback ${feedbackDeteccao ? (feedbackDeteccao.ok ? 'ok' : 'err') : ''}" id="ppm-tg-detect-feedback">${feedbackDeteccao ? escapeHtml(feedbackDeteccao.msg) : ''}</div>
                    <div class="ppm-tg-yellow-balloon">
                        ${tUtils('Selecione um personagem para marcar etapas, quests e conquistas individualmente. Você também pode mudar a ordem dos personagens de preferência.', 'Select a character to track steps, quests and achievements individually. You can also reorder characters as preferred.')}
                    </div>
                </div>
                <div class="ppm-tg-char-search-row">
                    <input type="search" class="ppm-tg-input" id="ppm-tg-char-search" placeholder="${tUtils('🔍 Buscar personagem pelo nome...', '🔍 Search character by name...')}" value="${escapeHtml(termoBuscaPersonagem)}" style="flex:1;min-width:0;box-sizing:border-box;" />
                    <button type="button" class="ppm-tg-btn ppm-tg-char-sort-btn" id="ppm-tg-char-sort-az" title="${tUtils('Ordenar lista de A a Z (mantendo favoritos no topo)', 'Sort list A–Z (keeping favorites on top)')}">A–Z</button>
                </div>
            </div>
            <div id="ppm-tg-char-list" class="ppm-tg-char-list-scroll"></div>
        `;

        const detectBtn = body.querySelector('#ppm-tg-detect-chars');
        const detectFeedbackEl = body.querySelector('#ppm-tg-detect-feedback');
        const charSearchInput = body.querySelector('#ppm-tg-char-search');
        const sortAzBtn = body.querySelector('#ppm-tg-char-sort-az');
        const listEl = body.querySelector('#ppm-tg-char-list');

        function mostrarFeedbackDeteccao(msg, sucesso) {
            feedbackDeteccao = { msg, ok: Boolean(sucesso) };
            if (detectFeedbackEl) {
                detectFeedbackEl.textContent = msg;
                detectFeedbackEl.className = `ppm-tg-backup-feedback ${sucesso ? 'ok' : 'err'}`;
            }
        }

        function moverPersonagemParaPosicao(charId, posUmBase) {
            let moveu = false;
            atualizarDadosApp((dados) => {
                const fromIdx = dados.chars.findIndex(c => c.id === charId);
                if (fromIdx === -1) return false;
                const parsed = parseInt(posUmBase, 10);
                if (!Number.isFinite(parsed)) return false;
                const toIdx = Math.max(0, Math.min(dados.chars.length - 1, parsed - 1));
                if (fromIdx === toIdx) return false;
                const [moved] = dados.chars.splice(fromIdx, 1);
                dados.chars.splice(toIdx, 0, moved);
                moveu = true;
                return true;
            });
            return moveu;
        }

        function alternarFavoritoPersonagem(charId) {
            atualizarDadosApp((dados) => {
                const fromIdx = dados.chars.findIndex(c => c.id === charId);
                if (fromIdx === -1) return false;
                const char = dados.chars[fromIdx];
                const novoFav = !char.fav;
                if (novoFav) {
                    char.fav = true;
                } else {
                    delete char.fav;
                }
                const [item] = dados.chars.splice(fromIdx, 1);
                const qtdFavs = dados.chars.filter(c => c.fav).length;
                dados.chars.splice(qtdFavs, 0, item);
                return true;
            });
        }

        function ordenarPersonagensAlfabetico() {
            atualizarDadosApp((dados) => {
                const loc = localeUtils();
                dados.chars.sort((a, b) => {
                    const diffFav = (b.fav ? 1 : 0) - (a.fav ? 1 : 0);
                    if (diffFav !== 0) return diffFav;
                    return String(a.nome || '').localeCompare(String(b.nome || ''), loc, { sensitivity: 'base' });
                });
                return true;
            });
        }

        let dragState = null;

        function limparIndicadoresDrag() {
            listEl.querySelectorAll('.ppm-tg-char-item').forEach(card => {
                card.classList.remove('dragging', 'drag-over-top', 'drag-over-bottom');
            });
        }

        function iniciarArrastoChar(e, charId, cardEl) {
            if (e.button !== undefined && e.button !== 0) return;
            if (normalizarNomeComparacaoTg(termoBuscaPersonagem)) return;
            e.preventDefault();

            cardEl.classList.add('dragging');
            let targetCharId = charId;
            let dropBefore = true;
            let autoScrollDir = 0;

            const autoScrollTimer = setInterval(() => {
                if (autoScrollDir !== 0 && listEl) {
                    listEl.scrollTop += autoScrollDir * 8;
                }
            }, 25);

            function onMove(ev) {
                const rectLista = listEl.getBoundingClientRect();
                if (ev.clientY < rectLista.top + 26) {
                    autoScrollDir = -1;
                } else if (ev.clientY > rectLista.bottom - 26) {
                    autoScrollDir = 1;
                } else {
                    autoScrollDir = 0;
                }

                const cards = Array.from(listEl.querySelectorAll('.ppm-tg-char-item'));
                cards.forEach(c => c.classList.remove('drag-over-top', 'drag-over-bottom'));

                let melhorCard = null;
                let melhorBefore = true;
                for (const c of cards) {
                    const r = c.getBoundingClientRect();
                    const meio = r.top + r.height / 2;
                    if (ev.clientY <= meio) {
                        melhorCard = c;
                        melhorBefore = true;
                        break;
                    }
                    melhorCard = c;
                    melhorBefore = false;
                }

                if (melhorCard && melhorCard.dataset.charId && melhorCard.dataset.charId !== charId) {
                    targetCharId = melhorCard.dataset.charId;
                    dropBefore = melhorBefore;
                    melhorCard.classList.add(melhorBefore ? 'drag-over-top' : 'drag-over-bottom');
                } else {
                    targetCharId = charId;
                }
            }

            function finalizar() {
                clearInterval(autoScrollTimer);
                window.removeEventListener('pointermove', onMove);
                window.removeEventListener('pointerup', finalizar);
                window.removeEventListener('pointercancel', finalizar);
                limparIndicadoresDrag();
                dragState = null;

                if (targetCharId && targetCharId !== charId) {
                    atualizarDadosApp((dados) => {
                        const fromIdx = dados.chars.findIndex(c => c.id === charId);
                        let toIdx = dados.chars.findIndex(c => c.id === targetCharId);
                        if (fromIdx !== -1 && toIdx !== -1) {
                            if (!dropBefore) toIdx += 1;
                            if (fromIdx < toIdx) toIdx -= 1;
                            if (fromIdx !== toIdx) {
                                const [moved] = dados.chars.splice(fromIdx, 1);
                                dados.chars.splice(toIdx, 0, moved);
                                return true;
                            }
                        }
                        return false;
                    });
                    const scrollAtual = listEl.scrollTop;
                    renderizarListaCardsPersonagens();
                    listEl.scrollTop = scrollAtual;
                }
            }

            dragState = { finalizar };
            window.addEventListener('pointermove', onMove);
            window.addEventListener('pointerup', finalizar);
            window.addEventListener('pointercancel', finalizar);
        }

        function renderizarListaCardsPersonagens() {
            const scrollAtual = listEl.scrollTop;
            listEl.innerHTML = '';
            if (!appData.chars.length) {
                listEl.innerHTML = `<div class="ppm-tg-status">${tUtils('Nenhum personagem cadastrado ainda.', 'No characters added yet.')}</div>`;
                return;
            }

            const filtro = normalizarNomeComparacaoTg(termoBuscaPersonagem);
            const listaComIndices = appData.chars
                .map((char, idx) => ({ char, idx }))
                .filter(({ char }) => !filtro || normalizarNomeComparacaoTg(char.nome).includes(filtro) || String(char.id).toLowerCase().includes(filtro));

            if (!listaComIndices.length) {
                listEl.innerHTML = `<div class="ppm-tg-status">${fmtUtils('Nenhum personagem encontrado para "<b>{q}</b>".', 'No character found for "<b>{q}</b>".', { q: escapeHtml(termoBuscaPersonagem) })}</div>`;
                return;
            }

            const charAtivoAtual = getActiveChar();
            listaComIndices.forEach(({ char, idx }) => {
                const isAtivo = charAtivoAtual && charAtivoAtual.id === char.id;
                const concluidasCount = QUESTS.filter((q) => getQuestProgress(char.id, q.slug).completed).length;
                const conqCount = getCharAchievements(char.id).length;
                const posHuman = idx + 1;

                const item = document.createElement('div');
                item.className = `ppm-tg-char-item${isAtivo ? ' active' : ''}`;
                item.dataset.charId = char.id;
                item.innerHTML = `
                    <div class="ppm-tg-char-left-ctrl">
                        <span class="ppm-tg-char-drag${filtro ? ' disabled' : ''}" title="${escapeHtml(filtro ? tUtils('Limpe a busca para arrastar', 'Clear search to drag') : tUtils('Arrastar para reordenar', 'Drag to reorder'))}">⋮⋮</span>
                        <button type="button" class="ppm-tg-char-pos" data-pos-id="${escapeHtml(char.id)}" title="${escapeHtml(tUtils('Clique para digitar a posição (1–' + appData.chars.length + ')', 'Click to enter position (1–' + appData.chars.length + ')'))}">#${posHuman}</button>
                    </div>
                    <div class="ppm-tg-char-info">
                        <strong>${escapeHtml(char.nome)}</strong>
                        <span>ID: ${escapeHtml(char.id)} • Quests: ${concluidasCount}/${QUESTS.length} • ${tUtils('Conquistas', 'Achievements')}: ${conqCount}/${TODAS_CONQUISTAS_UNICAS.size}</span>
                    </div>
                    <div class="ppm-tg-char-item-actions">
                        <button type="button" class="ppm-tg-char-fav-btn${char.fav ? ' is-fav' : ''}" data-fav-id="${escapeHtml(char.id)}" title="${escapeHtml(char.fav ? tUtils('Desafixar dos favoritos', 'Unpin from favorites') : tUtils('Fixar no topo (favorito)', 'Pin to top (favorite)'))}">${char.fav ? '★' : '☆'}</button>
                        <button type="button" class="ppm-tg-btn ${isAtivo ? 'ppm-tg-btn-success' : 'ppm-tg-btn-primary'}" data-select-id="${escapeHtml(char.id)}">
                            ${isAtivo ? tUtils('✓ Ativo', '✓ Active') : tUtils('Usar', 'Use')}
                        </button>
                        <button type="button" class="ppm-tg-btn ppm-tg-btn-danger" data-del-id="${escapeHtml(char.id)}" title="${tUtils('Remover personagem', 'Remove character')}">🗑</button>
                    </div>
                `;

                const dragHandle = item.querySelector('.ppm-tg-char-drag');
                if (dragHandle && !filtro) {
                    dragHandle.addEventListener('pointerdown', (ev) => iniciarArrastoChar(ev, char.id, item));
                }

                const posBtn = item.querySelector('[data-pos-id]');
                posBtn.addEventListener('click', (ev) => {
                    ev.stopPropagation();
                    const inputPos = document.createElement('input');
                    inputPos.type = 'number';
                    inputPos.min = '1';
                    inputPos.max = String(appData.chars.length);
                    inputPos.value = String(posHuman);
                    inputPos.className = 'ppm-tg-char-pos-input';
                    posBtn.replaceWith(inputPos);
                    inputPos.focus();
                    inputPos.select();

                    let encerrado = false;
                    const confirmarPos = (aplicar) => {
                        if (encerrado) return;
                        encerrado = true;
                        const val = inputPos.value;
                        if (aplicar) moverPersonagemParaPosicao(char.id, val);
                        const sc = listEl.scrollTop;
                        renderizarListaCardsPersonagens();
                        listEl.scrollTop = sc;
                    };

                    inputPos.addEventListener('keydown', (ke) => {
                        if (ke.key === 'Enter') {
                            ke.preventDefault();
                            confirmarPos(true);
                        } else if (ke.key === 'Escape') {
                            ke.preventDefault();
                            confirmarPos(false);
                        }
                    });
                    inputPos.addEventListener('blur', () => confirmarPos(true));
                });

                item.querySelector('[data-fav-id]').addEventListener('click', () => {
                    alternarFavoritoPersonagem(char.id);
                    renderizarListaCardsPersonagens();
                });

                item.querySelector('[data-select-id]').addEventListener('click', () => {
                    atualizarDadosApp((dados) => {
                        dados.activeCharId = char.id;
                        return true;
                    });
                    renderizarTelaPersonagens(listEl.scrollTop);
                });

                item.querySelector('[data-del-id]').addEventListener('click', () => {
                    atualizarDadosApp((dados) => {
                        dados.chars = dados.chars.filter((c) => c.id !== char.id);
                        delete dados.progress[char.id];
                        if (dados.achievements) delete dados.achievements[char.id];
                        if (dados.activeCharId === char.id) {
                            dados.activeCharId = dados.chars.length ? dados.chars[0].id : '';
                        }
                        return true;
                    });
                    renderizarTelaPersonagens(0);
                });

                listEl.appendChild(item);
            });
            listEl.scrollTop = scrollAtual;
        }

        sortAzBtn.addEventListener('click', () => {
            ordenarPersonagensAlfabetico();
            renderizarListaCardsPersonagens();
        });

        charSearchInput.addEventListener('input', () => {
            termoBuscaPersonagem = charSearchInput.value;
            renderizarListaCardsPersonagens();
        });

        detectBtn.addEventListener('click', async () => {
            if (detectandoPersonagens) return;
            detectandoPersonagens = true;
            detectBtn.disabled = true;
            detectBtn.textContent = tUtils('⏳ Carregando personagens...', '⏳ Loading characters...');
            if (detectFeedbackEl) {
                detectFeedbackEl.textContent = tUtils('⏳ Carregando personagens, aguarde sem sair da página...', '⏳ Loading characters, please wait without leaving the page...');
                detectFeedbackEl.className = 'ppm-tg-backup-feedback working';
            }
            try {
                const res = await detectarPersonagensDaContaTg();
                if (res.totalConta === 0) {
                    mostrarFeedbackDeteccao(tUtils('⚠️ Nenhum personagem encontrado na conta.', '⚠️ No account characters found.'), false);
                } else if (res.adicionados > 0 || res.atualizados > 0) {
                    mostrarFeedbackDeteccao(
                        fmtUtils('✅ Carregamento concluído! {add} adicionado(s), {upd} atualizado(s) ({tot} na conta).', '✅ Loading complete! {add} added, {upd} updated ({tot} in account).', {
                            add: res.adicionados,
                            upd: res.atualizados,
                            tot: res.totalConta
                        }),
                        true
                    );
                } else {
                    mostrarFeedbackDeteccao(
                        fmtUtils('✅ Carregamento concluído! Todos os {tot} personagens da conta já estão cadastrados.', '✅ Loading complete! All {tot} account characters are already registered.', {
                            tot: res.totalConta
                        }),
                        true
                    );
                }
            } catch (err) {
                mostrarFeedbackDeteccao(fmtUtils('❌ Erro ao detectar: {msg}', '❌ Detection error: {msg}', { msg: err.message }), false);
            } finally {
                detectandoPersonagens = false;
                renderizarTelaPersonagens(0);
            }
        });

        renderizarListaCardsPersonagens();
        if (typeof scrollAlvo === 'number' && listEl) {
            listEl.scrollTop = scrollAlvo;
        }
        aplicarScrollERegistrar(body, 0);
    }

    function renderizarTelaProgresso(scrollAlvo = 0) {
        recarregarDadosAppTg();
        telaAtual = 'progresso';
        questAtual = null;
        atualizarBarraChar();
        atualizarCabecalho(tUtils('📊 Progresso das Quests', '📊 Quest Progress'), true, false, false, '', tUtils('← Voltar', '← Back'));

        const body = document.querySelector(`#${WIDGET_ID} .ppm-tg-body`);
        const activeChar = getActiveChar();

        if (!activeChar) {
            body.innerHTML = `<div class="ppm-tg-status">${tUtils('Selecione ou cadastre um personagem para visualizar o progresso.', 'Select or add a character to view progress.')}</div>`;
            aplicarScrollERegistrar(body, scrollAlvo);
            return;
        }

        const totalQuests = QUESTS.length;
        const concluidas = QUESTS.filter((q) => getQuestProgress(activeChar.id, q.slug).completed).length;
        const pctGeral = totalQuests > 0 ? Math.round((concluidas / totalQuests) * 100) : 0;

        const conqDesbloqueadas = getCharAchievements(activeChar.id).length;
        const totalConquistas = TODAS_CONQUISTAS_UNICAS.size;
        const pctConq = totalConquistas > 0 ? Math.round((conqDesbloqueadas / totalConquistas) * 100) : 0;

        body.innerHTML = `
            <div class="ppm-tg-prog-subtitle">
                ${fmtUtils('Exibindo progresso individual de <strong>{nome}</strong> (ID: {id})', 'Showing individual progress for <strong>{nome}</strong> (ID: {id})', { nome: escapeHtml(activeChar.nome), id: escapeHtml(activeChar.id) })}
            </div>
            <div class="ppm-tg-prog-row prog-card-ach">
                <div class="ppm-tg-prog-top">
                    <strong style="color:#facc15;font-size:12px;">${tUtils('🏆 Conquistas Gerais', '🏆 General Achievements')}</strong>
                    <span class="ppm-tg-prog-badge pill-blue">${conqDesbloqueadas}/${totalConquistas} (${pctConq}%)</span>
                </div>
                <div class="ppm-tg-prog-bar-bg">
                    <div class="ppm-tg-prog-bar-fill gold" style="width:${pctConq}%;"></div>
                </div>
                <div style="display:flex;justify-content:flex-end;">
                    <button type="button" class="ppm-tg-btn" id="ppm-tg-prog-open-ach">${tUtils('Abrir conquistas →', 'Open achievements →')}</button>
                </div>
            </div>
            <div class="ppm-tg-prog-row prog-card-guides">
                <div class="ppm-tg-prog-top">
                    <strong style="color:#7dd3fc;font-size:12px;">${tUtils('📜 Conquistas dos Guias', '📜 Guide Achievements')}</strong>
                    <span class="ppm-tg-prog-badge pill-blue">${concluidas}/${totalQuests} (${pctGeral}%)</span>
                </div>
                <div class="ppm-tg-prog-bar-bg">
                    <div class="ppm-tg-prog-bar-fill sky" style="width:${pctGeral}%;"></div>
                </div>
                <div style="display:flex;justify-content:flex-end;">
                    <button type="button" class="ppm-tg-btn" id="ppm-tg-prog-open-guides">${tUtils('Ver lista de guias →', 'View guide list →')}</button>
                </div>
            </div>
        `;

        body.querySelector('#ppm-tg-prog-open-ach').addEventListener('click', () => {
            termoBusca = '';
            scrollSalvoAtual = 0;
            abaConquistas = '';
            renderizarTelaConquistas(0);
        });

        body.querySelector('#ppm-tg-prog-open-guides').addEventListener('click', () => {
            termoBusca = '';
            scrollSalvoAtual = 0;
            renderizarListaQuests(0);
        });

        obterQuestsOrdenadas().forEach((quest) => {
            const prog = getQuestProgress(activeChar.id, quest.slug);
            const marcados = prog.checkedIds.length;
            const total = prog.totalKnown;

            let pct = 0;
            let badgeClass = 'todo';
            let badgeText = tUtils('Não iniciada', 'Not started');

            if (prog.completed) {
                pct = 100;
                badgeClass = 'done';
                badgeText = tUtils('✅ Realizada', '✅ Completed');
            } else if (marcados > 0) {
                pct = total > 0 ? Math.min(99, Math.round((marcados / total) * 100)) : 50;
                badgeClass = 'doing';
                badgeText = total > 0
                    ? fmtUtils('Em andamento ({m}/{t})', 'In progress ({m}/{t})', { m: marcados, t: total })
                    : fmtUtils('Em andamento ({m})', 'In progress ({m})', { m: marcados });
            }

            const row = document.createElement('div');
            row.className = 'ppm-tg-prog-row';
            row.innerHTML = `
                <div class="ppm-tg-prog-top">
                    <strong style="color:#e6e8ec;">${escapeHtml(obterNomeQuest(quest))}</strong>
                    <span class="ppm-tg-prog-badge ${badgeClass}">${badgeText}</span>
                </div>
                <div class="ppm-tg-prog-bar-bg">
                    <div class="ppm-tg-prog-bar-fill ${prog.completed ? 'done' : ''}" style="width:${pct}%;"></div>
                </div>
                <div style="display:flex;justify-content:flex-end;">
                    <button type="button" class="ppm-tg-btn">${tUtils('Abrir guia →', 'Open guide →')}</button>
                </div>
            `;

            row.querySelector('button').addEventListener('click', () => {
                termoBusca = '';
                scrollSalvoAtual = 0;
                abrirQuest(quest, false, 0);
            });

            body.appendChild(row);
        });

        aplicarScrollERegistrar(body, scrollAlvo);
    }

    let MAPA_BUSCA_CONQUISTAS_CACHE = null;

    function normalizarChaveConquistaTg(texto) {
        return String(texto || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[°º]/g, 'º')
            .toLowerCase()
            .replace(/\s+/g, ' ')
            .trim();
    }

    function obterMapaBuscaConquistasTg() {
        if (MAPA_BUSCA_CONQUISTAS_CACHE) return MAPA_BUSCA_CONQUISTAS_CACHE;
        const exatas = new Map();
        const norm = new Map();

        TODAS_CONQUISTAS_UNICAS.forEach((ptKey) => {
            exatas.set(ptKey, ptKey);
            norm.set(normalizarChaveConquistaTg(ptKey), ptKey);
            const enVal = CONQUISTAS_EN[ptKey];
            if (enVal) {
                exatas.set(enVal, ptKey);
                norm.set(normalizarChaveConquistaTg(enVal), ptKey);
            }
        });

        MAPA_BUSCA_CONQUISTAS_CACHE = { exatas, norm };
        return MAPA_BUSCA_CONQUISTAS_CACHE;
    }

    function resolverConquistaParaChavePtTg(nomeBruto) {
        const limpo = String(nomeBruto || '').replace(/\s+/g, ' ').trim();
        if (!limpo) return '';
        const { exatas, norm } = obterMapaBuscaConquistasTg();
        if (exatas.has(limpo)) return exatas.get(limpo);
        return norm.get(normalizarChaveConquistaTg(limpo)) || '';
    }

    function extrairConquistasDeDocTg(doc) {
        if (!doc) return [];
        const container = doc.querySelector('#ppm-content, #ctl00_cphLeftColumn') || doc.body || doc;
        let tabelas = Array.from(container.querySelectorAll('table.data'));
        if (!tabelas.length) {
            tabelas = Array.from(container.querySelectorAll('table')).filter((tb) => {
                if (tb.closest('#ppm-sidemenu, #ctl00_cphRightColumn, #ppm-utils-tg-quests-top')) return false;
                return !tb.querySelector('table');
            });
        }

        const nomes = [];
        const vistos = new Set();

        tabelas.forEach((tb) => {
            if (tb.closest('#ppm-sidemenu, #ctl00_cphRightColumn, #ppm-utils-tg-quests-top')) return;
            const rows = Array.from(tb.querySelectorAll('tr'));
            rows.forEach((tr) => {
                if (tr.closest('thead')) return;
                const tds = Array.from(tr.children).filter((el) => el.tagName === 'TD');
                if (tds.length < 3) return;

                let textoNome = '';
                const col2 = String(tds[2]?.textContent || '').replace(/\s+/g, ' ').trim();
                const col1 = String(tds[1]?.textContent || '').replace(/\s+/g, ' ').trim();
                const col0 = String(tds[0]?.textContent || '').replace(/\s+/g, ' ').trim();

                if (/^\d+$/.test(col1) && col0) {
                    textoNome = col0;
                } else if (tds.length >= 3 && (/^\d+$/.test(col2) || tds[0]?.querySelector('img') || !col0)) {
                    textoNome = col1;
                } else {
                    textoNome = col1 || col0;
                }

                if (!textoNome || /^(?:conquista|achievement|pontos|points)$/i.test(textoNome)) return;
                if (!vistos.has(textoNome)) {
                    vistos.add(textoNome);
                    nomes.push(textoNome);
                }
            });
        });

        return nomes;
    }

    function encontrarLinkConquistasNoMenuTg(doc, baseUrl, charId) {
        if (!doc) return '';
        const scopes = [
            doc.getElementById?.('ppm-sidemenu') || doc.querySelector?.('#ppm-sidemenu'),
            doc.getElementById?.('ctl00_cphRightColumn') || doc.querySelector?.('#ctl00_cphRightColumn'),
            doc
        ].filter(Boolean);

        for (const scope of scopes) {
            const links = Array.from(scope.querySelectorAll('a[href]'));
            const linkHref = links.find((a) => /\/Character\/Achievements(?:\/|$|\?)/i.test(a.getAttribute('href') || ''))
                || links.find((a) => /^(?:conquistas|achievements)$/i.test(String(a.textContent || '').replace(/\s+/g, ' ').trim()));
            if (linkHref) {
                const abs = new URL(linkHref.getAttribute('href'), baseUrl);
                if (/\/World\/Popmundo\.aspx\/Character\/Achievements\/?$/i.test(abs.pathname) && charId) {
                    const idDoc = lerIdCharAtivoEmDocTg(doc);
                    if (idDoc && idDoc !== String(charId)) {
                        abs.pathname = `/World/Popmundo.aspx/Character/Achievements/${encodeURIComponent(String(charId))}`;
                    }
                }
                return abs.href;
            }
        }
        return '';
    }

    function documentoEhPaginaConquistasTg(doc, resUrl) {
        if (!doc) return false;
        if (/\/Character\/Achievements/i.test(String(resUrl || ''))) {
            if (extrairCardsEscolhaPersonagemTg(doc).length > 0 && !doc.querySelector('#ppm-content table.data, #ctl00_cphLeftColumn table.data')) {
                return false;
            }
            return true;
        }
        const headings = Array.from(doc.querySelectorAll('#ppm-content h1, #ppm-content h2, #ctl00_cphLeftColumn h1, #ctl00_cphLeftColumn h2'));
        return headings.some((h) => /^(?:conquistas|achievements)$/i.test(String(h.textContent || '').replace(/\s+/g, ' ').trim()));
    }

    async function atualizarConquistasDoPersonagemTg(activeChar) {
        if (!activeChar || !activeChar.id) {
            throw new Error(tUtils('Nenhum personagem selecionado.', 'No character selected.'));
        }

        const charId = String(activeChar.id).trim();
        const urlChar = new URL(`/World/Popmundo.aspx/Character/${encodeURIComponent(charId)}`, location.origin).href;
        const pagChar = await buscarDocFetchTg(urlChar);

        let urlConquistas = encontrarLinkConquistasNoMenuTg(pagChar.doc, pagChar.url || urlChar, charId);
        if (!urlConquistas) {
            urlConquistas = new URL(`/World/Popmundo.aspx/Character/Achievements/${encodeURIComponent(charId)}`, location.origin).href;
        }

        let pagAch = await buscarDocFetchTg(urlConquistas);
        const idAchDoc = lerIdCharAtivoEmDocTg(pagAch.doc);
        if (idAchDoc && idAchDoc !== charId) {
            const urlDireta = new URL(`/World/Popmundo.aspx/Character/Achievements/${encodeURIComponent(charId)}`, location.origin).href;
            if (urlDireta !== urlConquistas) {
                pagAch = await buscarDocFetchTg(urlDireta);
            }
        }

        const idFinal = lerIdCharAtivoEmDocTg(pagAch.doc);
        if (!documentoEhPaginaConquistasTg(pagAch.doc, pagAch.url) || (idFinal && idFinal !== charId)) {
            throw new Error(tUtils('Não foi possível abrir a página de Conquistas deste personagem.', 'Could not open this character\'s Achievements page.'));
        }

        const nomesExtraidos = extrairConquistasDeDocTg(pagAch.doc);
        let novasMarcadas = 0;
        const encontradasNoGuia = new Set();
        const foraDaLista = [];

        atualizarDadosApp(() => {
            const listaAtual = getCharAchievements(charId);
            const setAtual = new Set(listaAtual);

            nomesExtraidos.forEach((nomeJogo) => {
                const chavePt = resolverConquistaParaChavePtTg(nomeJogo);
                if (chavePt) {
                    encontradasNoGuia.add(chavePt);
                    if (!setAtual.has(chavePt)) {
                        setAtual.add(chavePt);
                        novasMarcadas += 1;
                    }
                } else {
                    foraDaLista.push(nomeJogo);
                }
            });

            appData.achievements[charId] = Array.from(setAtual);
            return true;
        });

        if (foraDaLista.length > 0) {
            console.info(`[Popmundo Utils - Guias] Conquistas não mapeadas para ${activeChar.nome} (${charId}):`, foraDaLista);
        }

        return {
            charId,
            totalExtraidas: nomesExtraidos.length,
            totalNoGuia: encontradasNoGuia.size,
            novasMarcadas,
            foraDaLista: foraDaLista.length
        };
    }

    function renderizarTelaConquistas(scrollAlvo = 0) {
        recarregarDadosAppTg();
        telaAtual = 'conquistas';
        questAtual = null;
        atualizarBarraChar();
        atualizarCabecalho(tUtils('🏆 Conquistas', '🏆 Achievements'), true, false, true, tUtils('Filtrar conquista pelo nome...', 'Filter achievement by name...'), tUtils('← Voltar', '← Back'));

        const body = document.querySelector(`#${WIDGET_ID} .ppm-tg-body`);
        const activeChar = getActiveChar();

        if (!activeChar) {
            body.innerHTML = `
                <div class="ppm-tg-status">
                    ${tUtils('Nenhum personagem selecionado.', 'No character selected.')}<br>
                    ${tUtils('Cadastre ou selecione um personagem em <b>👤 Personagens</b> para marcar conquistas.', 'Add or select a character under <b>👤 Characters</b> to track achievements.')}
                </div>
            `;
            aplicarScrollERegistrar(body, scrollAlvo);
            return;
        }

        if (abaConquistas !== 'popmundo' && abaConquistas !== 'tgh' && abaConquistas !== 'todas') {
            abaConquistas = 'popmundo';
        }

        const desbloqueadasSet = new Set(getCharAchievements(activeChar.id));
        const listaBruta = abaConquistas === 'popmundo'
            ? CONQUISTAS_POPMUNDO
            : (abaConquistas === 'tgh' ? CONQUISTAS_TGH : CONQUISTAS_TODAS);
        const loc = localeUtils();
        const listaBase = [...listaBruta].sort((a, b) => obterNomeConquista(a).localeCompare(obterNomeConquista(b), loc));

        const totalCategoria = listaBase.length;
        const totalDesbloqueadas = listaBase.filter((nome) => desbloqueadasSet.has(nome)).length;
        const pct = totalCategoria > 0 ? Math.round((totalDesbloqueadas / totalCategoria) * 100) : 0;

        const textoAlerta = abaConquistas === 'popmundo'
            ? tUtils('Considerada apenas as conquistas mais comuns do Popmundo. Se faltou alguma, nos comunique.', 'Includes only the most common Popmundo achievements. If any is missing, please let us know.')
            : (abaConquistas === 'tgh'
                ? tUtils('Mostrando apenas as conquistas exclusivas do The Great Heist.', 'Showing only achievements from The Great Heist.')
                : tUtils('Considerada apenas as conquistas mais comuns do Popmundo e The Great Heist. Se faltou alguma, nos comunique.', 'Includes only the most common Popmundo and The Great Heist achievements. If any is missing, please let us know.'));

        const feedbackAtual = feedbackConquistasSync && feedbackConquistasSync.charId === String(activeChar.id)
            ? feedbackConquistasSync
            : null;

        body.innerHTML = `
            <div class="ppm-tg-ach-tabs">
                <button type="button" class="ppm-tg-btn ppm-tg-ach-tab-btn ${abaConquistas === 'popmundo' ? 'ppm-tg-btn-primary' : ''}" id="ppm-tg-tab-popmundo">Popmundo</button>
                <button type="button" class="ppm-tg-btn ppm-tg-ach-tab-btn ${abaConquistas === 'tgh' ? 'ppm-tg-btn-primary' : ''}" id="ppm-tg-tab-tgh">The Great Heist</button>
                <button type="button" class="ppm-tg-btn ppm-tg-ach-tab-btn ${abaConquistas === 'todas' ? 'ppm-tg-btn-primary' : ''}" id="ppm-tg-tab-todas">${tUtils('Todas', 'All')}</button>
            </div>
            <button type="button" class="ppm-tg-btn ppm-tg-detect-btn" id="ppm-tg-ach-sync-btn" style="width:100%;padding:6px 10px;font-weight:bold;flex-shrink:0;" ${atualizandoConquistas ? 'disabled' : ''}>${atualizandoConquistas ? tUtils('⏳ Atualizando conquistas...', '⏳ Updating achievements...') : tUtils('🔄 Atualizar conquistas', '🔄 Update achievements')}</button>
            ${feedbackAtual ? `<div class="ppm-tg-backup-feedback ${feedbackAtual.tipo}" id="ppm-tg-ach-sync-feedback" style="flex-shrink:0;">${escapeHtml(feedbackAtual.msg)}</div>` : '<div class="ppm-tg-backup-feedback" id="ppm-tg-ach-sync-feedback" style="flex-shrink:0;"></div>'}
            <div class="ppm-tg-ach-header-box">
                <div class="ppm-tg-ach-summary">
                    <span id="ppm-tg-ach-counter">${fmtUtils('{n} conquistas de {tot}', '{n} of {tot} achievements', { n: totalDesbloqueadas, tot: totalCategoria })}</span>
                    <span class="ppm-tg-ach-pct" id="ppm-tg-ach-pct">${pct}%</span>
                </div>
                <div class="ppm-tg-prog-bar-bg">
                    <div class="ppm-tg-prog-bar-fill" id="ppm-tg-ach-bar" style="width:${pct}%;"></div>
                </div>
            </div>
            <div class="ppm-tg-ach-balloon">${escapeHtml(textoAlerta)}</div>
            <div id="ppm-tg-ach-list" style="display:flex;flex-direction:column;gap:5px;"></div>
        `;

        body.querySelector('#ppm-tg-tab-popmundo').addEventListener('click', () => {
            abaConquistas = 'popmundo';
            renderizarTelaConquistas(0);
        });

        body.querySelector('#ppm-tg-tab-tgh').addEventListener('click', () => {
            abaConquistas = 'tgh';
            renderizarTelaConquistas(0);
        });

        body.querySelector('#ppm-tg-tab-todas').addEventListener('click', () => {
            abaConquistas = 'todas';
            renderizarTelaConquistas(0);
        });

        const syncBtn = body.querySelector('#ppm-tg-ach-sync-btn');
        if (syncBtn) {
            syncBtn.addEventListener('click', async () => {
                if (atualizandoConquistas) return;
                atualizandoConquistas = true;
                feedbackConquistasSync = {
                    charId: String(activeChar.id),
                    tipo: 'working',
                    msg: fmtUtils('🔄 Lendo conquistas de {nome} no menu do personagem...', '🔄 Reading achievements for {nome} from character menu...', { nome: activeChar.nome })
                };
                renderizarTelaConquistas(body.scrollTop);

                try {
                    const res = await atualizarConquistasDoPersonagemTg(activeChar);
                    let msg = '';
                    if (res.totalExtraidas === 0) {
                        msg = fmtUtils('ℹ️ Nenhuma conquista encontrada na página de {nome}.', 'ℹ️ No achievements found on {nome}\'s page.', { nome: activeChar.nome });
                    } else {
                        msg = fmtUtils('✅ Conquistas atualizadas: {tot} encontradas (+{novas} nova(s) marcada(s)).', '✅ Achievements updated: {tot} found (+{novas} newly checked).', {
                            tot: res.totalNoGuia,
                            novas: res.novasMarcadas
                        });
                        if (res.foraDaLista > 0) {
                            msg += fmtUtils(' ({extra} fora da lista do guia)', ' ({extra} not in guide list)', { extra: res.foraDaLista });
                        }
                    }
                    feedbackConquistasSync = {
                        charId: String(activeChar.id),
                        tipo: 'ok',
                        msg
                    };
                } catch (err) {
                    feedbackConquistasSync = {
                        charId: String(activeChar.id),
                        tipo: 'err',
                        msg: fmtUtils('❌ Erro ao atualizar: {msg}', '❌ Update failed: {msg}', { msg: err?.message || String(err) })
                    };
                } finally {
                    atualizandoConquistas = false;
                    if (telaAtual === 'conquistas' || telaAtual === 'personagens' || telaAtual === 'progresso') {
                        reRenderTelaAtualTg();
                    }
                }
            });
        }

        const listEl = body.querySelector('#ppm-tg-ach-list');
        const counterEl = body.querySelector('#ppm-tg-ach-counter');
        const pctEl = body.querySelector('#ppm-tg-ach-pct');
        const barEl = body.querySelector('#ppm-tg-ach-bar');

        const filtro = termoBusca.toLowerCase().trim();
        const filtradas = filtro
            ? listaBase.filter((nome) => obterNomeConquista(nome).toLowerCase().includes(filtro) || nome.toLowerCase().includes(filtro))
            : listaBase;

        if (!filtradas.length) {
            listEl.innerHTML = `<div class="ppm-tg-status">${fmtUtils('Nenhuma conquista encontrada para "<b>{q}</b>".', 'No achievements found for "<b>{q}</b>".', { q: escapeHtml(termoBusca) })}</div>`;
            aplicarScrollERegistrar(body, scrollAlvo);
            return;
        }

        filtradas.forEach((nomeConquista) => {
            const marcada = desbloqueadasSet.has(nomeConquista);

            const item = document.createElement('label');
            item.className = `ppm-tg-ach-item${marcada ? ' done' : ''}`;

            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.checked = marcada;

            const textoSpan = document.createElement('span');
            textoSpan.textContent = obterNomeConquista(nomeConquista);

            checkbox.addEventListener('change', () => {
                let atualSet = new Set();
                atualizarDadosApp(() => {
                    const listaAtual = getCharAchievements(activeChar.id);
                    const idx = listaAtual.indexOf(nomeConquista);

                    if (checkbox.checked) {
                        if (idx === -1) listaAtual.push(nomeConquista);
                        item.classList.add('done');
                    } else {
                        if (idx !== -1) listaAtual.splice(idx, 1);
                        item.classList.remove('done');
                    }

                    atualSet = new Set(listaAtual);
                    return true;
                });

                const qtdAtual = listaBase.filter((n) => atualSet.has(n)).length;
                const novoPct = totalCategoria > 0 ? Math.round((qtdAtual / totalCategoria) * 100) : 0;

                if (counterEl) counterEl.textContent = fmtUtils('{n} conquistas de {tot}', '{n} of {tot} achievements', { n: qtdAtual, tot: totalCategoria });
                if (pctEl) pctEl.textContent = `${novoPct}%`;
                if (barEl) barEl.style.width = `${novoPct}%`;
            });

            item.appendChild(checkbox);
            item.appendChild(textoSpan);
            listEl.appendChild(item);
        });

        aplicarScrollERegistrar(body, scrollAlvo);
    }

    function renderizarPosts(posts, scrollAlvo = 0) {
        recarregarDadosAppTg();
        const body = document.querySelector(`#${WIDGET_ID} .ppm-tg-body`);
        const activeChar = getActiveChar();
        const slugAtual = questAtual ? questAtual.slug : '';
        let prog = activeChar && questAtual ? getQuestProgress(activeChar.id, slugAtual) : null;

        if (prog && posts.length > 0 && prog.totalKnown !== posts.length) {
            atualizarDadosApp(() => {
                const p = getQuestProgress(activeChar.id, slugAtual);
                if (p.totalKnown !== posts.length) {
                    p.totalKnown = posts.length;
                    prog = p;
                    return true;
                }
                return false;
            });
        }

        const filtro = termoBusca.toLowerCase().trim();
        const filtrados = filtro
            ? posts.filter((p) => p.textoPuro.toLowerCase().includes(filtro))
            : posts;

        body.innerHTML = '';

        if (questAtual) {
            const ctrlBox = document.createElement('div');
            ctrlBox.className = 'ppm-tg-quest-controls';

            if (!activeChar) {
                ctrlBox.innerHTML = `
                    <div class="ppm-tg-helper-note">
                        ${tUtils('💡 Cadastre ou selecione um personagem em <b>👤 Personagens</b> para marcar etapas e salvar seu progresso nesta quest.', '💡 Add or select a character under <b>👤 Characters</b> to check steps and save your progress in this quest.')}
                    </div>
                `;
            } else {
                const isConcluida = Boolean(prog && prog.completed);
                const totalMarcados = prog ? prog.checkedIds.length : 0;

                ctrlBox.innerHTML = `
                    <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;">
                        <span>${tUtils('Personagem:', 'Character:')} <strong style="color:#34d399;">${escapeHtml(activeChar.nome)}</strong></span>
                        <span style="color:#9ca3af;">${tUtils('Etapas:', 'Steps:')} <b>${totalMarcados}/${posts.length}</b></span>
                    </div>
                    <div class="ppm-tg-quest-controls-row">
                        <button type="button" class="ppm-tg-btn ${isConcluida ? 'ppm-tg-btn-success' : 'ppm-tg-btn-primary'}" id="ppm-tg-toggle-complete">
                            ${isConcluida ? tUtils('✅ Quest Realizada (Desmarcar)', '✅ Quest Completed (Uncheck)') : tUtils('🏁 Marcar Quest Realizada', '🏁 Mark Quest Completed')}
                        </button>
                        <button type="button" class="ppm-tg-btn" id="ppm-tg-jump-last">
                            ${tUtils('🎯 Ir para última marcada', '🎯 Jump to last checked')}
                        </button>
                    </div>
                `;

                ctrlBox.querySelector('#ppm-tg-toggle-complete').addEventListener('click', () => {
                    atualizarDadosApp(() => {
                        const p = getQuestProgress(activeChar.id, slugAtual);
                        p.completed = !p.completed;
                        if (p.completed) {
                            p.checkedIds = Array.from(new Set(posts.map((item) => item.stepKey).filter(Boolean)));
                        } else {
                            p.checkedIds = [];
                        }
                        return true;
                    });
                    renderizarPosts(posts, body.scrollTop);
                });

                ctrlBox.querySelector('#ppm-tg-jump-last').addEventListener('click', () => {
                    if (!prog.checkedIds.length) return;
                    const ultimoKey = prog.checkedIds[prog.checkedIds.length - 1];
                    const alvo = body.querySelector(`[data-step-key="${CSS.escape(ultimoKey)}"]`);
                    if (alvo) {
                        alvo.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        alvo.classList.add('highlight-target');
                        setTimeout(() => alvo.classList.remove('highlight-target'), 1800);
                        setTimeout(() => salvarEstadoCompleto(), 450);
                    }
                });
            }

            body.appendChild(ctrlBox);
        }

        if (!filtrados.length) {
            const vazio = document.createElement('div');
            vazio.className = 'ppm-tg-status';
            vazio.innerHTML = termoBusca
                ? fmtUtils('Nenhum passo encontrado com "<b>{q}</b>".', 'No steps found matching "<b>{q}</b>".', { q: escapeHtml(termoBusca) })
                : tUtils('Nenhuma postagem encontrada neste canal.', 'No posts found in this channel.');
            body.appendChild(vazio);
            aplicarScrollERegistrar(body, scrollAlvo);
            return;
        }

        filtrados.forEach((post) => {
            const card = document.createElement('div');
            const estaMarcada = Boolean(prog && prog.checkedIds.includes(post.stepKey));
            card.className = `ppm-tg-post${estaMarcada ? ' checked' : ''}`;
            card.setAttribute('data-step-key', post.stepKey);

            const meta = document.createElement('div');
            meta.className = 'ppm-tg-post-meta';

            if (activeChar && prog) {
                const labelCheck = document.createElement('label');
                labelCheck.className = 'ppm-tg-step-check-label';
                const checkbox = document.createElement('input');
                checkbox.type = 'checkbox';
                checkbox.checked = estaMarcada;
                checkbox.addEventListener('change', () => {
                    atualizarDadosApp(() => {
                        const p = getQuestProgress(activeChar.id, slugAtual);
                        const idx = p.checkedIds.indexOf(post.stepKey);
                        if (checkbox.checked) {
                            if (idx === -1) p.checkedIds.push(post.stepKey);
                        } else if (idx !== -1) {
                            p.checkedIds.splice(idx, 1);
                        }
                        return true;
                    });
                    renderizarPosts(posts, body.scrollTop);
                });

                const spanLabel = document.createElement('span');
                spanLabel.textContent = post.id ? fmtUtils('Etapa #{id}', 'Step #{id}', { id: post.id }) : tUtils('Etapa', 'Step');
                labelCheck.appendChild(checkbox);
                labelCheck.appendChild(spanLabel);
                meta.appendChild(labelCheck);
            } else {
                const spanId = document.createElement('span');
                spanId.textContent = post.id ? `#${post.id}` : tUtils('Postagem', 'Post');
                meta.appendChild(spanId);
            }

            const linkExt = document.createElement('a');
            linkExt.href = post.url;
            linkExt.target = '_blank';
            linkExt.rel = 'noopener noreferrer';
            linkExt.textContent = tUtils('Abrir no Telegram ↗', 'Open in Telegram ↗');
            meta.appendChild(linkExt);

            card.appendChild(meta);

            if (post.htmlSeguro) {
                const textDiv = document.createElement('div');
                textDiv.className = 'ppm-tg-post-text';
                textDiv.innerHTML = post.htmlSeguro;
                card.appendChild(textDiv);
            }

            if (post.imgUrl) {
                const img = document.createElement('img');
                img.className = 'ppm-tg-post-img';
                img.src = post.imgUrl;
                img.loading = 'lazy';
                img.title = tUtils('Clique para abrir imagem em tamanho original', 'Click to open full-size image');
                img.addEventListener('click', () => window.open(post.imgUrl, '_blank'));
                card.appendChild(img);
            }

            body.appendChild(card);
        });

        aplicarScrollERegistrar(body, scrollAlvo);
    }

    async function abrirQuest(quest, forcarAtualizacao = false, scrollAlvo = 0) {
        if (carregando) return;
        telaAtual = 'quest';
        questAtual = quest;
        atualizarBarraChar();
        atualizarCabecalho(`📖 ${obterNomeQuest(quest)}`, true, true, true, tUtils('Buscar palavra nesta quest...', 'Search word in this quest...'));

        const body = document.querySelector(`#${WIDGET_ID} .ppm-tg-body`);

        if (!forcarAtualizacao && postsCache[quest.slug]) {
            renderizarPosts(postsCache[quest.slug], scrollAlvo);
            return;
        }

        carregando = true;
        const refreshBtn = document.querySelector(`#${WIDGET_ID} [data-action="refresh"]`);
        if (refreshBtn) refreshBtn.disabled = true;

        body.innerHTML = `<div class="ppm-tg-status">${fmtUtils('Carregando guia <b>{nome}</b>...', 'Loading guide <b>{nome}</b>...', { nome: escapeHtml(obterNomeQuest(quest)) })}</div>`;
        salvarEstadoCompleto();

        try {
            const posts = await buscarCanalCompleto(quest, (qtd) => {
                if (qtd > 0) {
                    body.innerHTML = `<div class="ppm-tg-status">${fmtUtils('Carregando guia <b>{nome}</b>...', 'Loading guide <b>{nome}</b>...', { nome: escapeHtml(obterNomeQuest(quest)) })}<br>(${fmtUtils('{n} mensagens carregadas', '{n} messages loaded', { n: qtd })})</div>`;
                }
            });
            postsCache[quest.slug] = posts;
            renderizarPosts(posts, scrollAlvo);
        } catch (erro) {
            body.innerHTML = `
                <div class="ppm-tg-status">
                    ${fmtUtils('Não foi possível carregar o guia (<b>{msg}</b>).', 'Could not load guide (<b>{msg}</b>).', { msg: escapeHtml(erro.message) })}<br><br>
                    <a href="https://t.me/s/${quest.slug}" target="_blank" rel="noopener noreferrer" style="color:#60a5fa;">
                        ${fmtUtils('Abrir @{slug} no navegador ↗', 'Open @{slug} in browser ↗', { slug: quest.slug })}
                    </a>
                </div>
            `;
            salvarEstadoCompleto();
        } finally {
            carregando = false;
            if (refreshBtn) refreshBtn.disabled = false;
        }
    }

    function habilitarArrastar(panel, header) {
        let arrastando = false;
        let offsetX = 0;
        let offsetY = 0;

        header.addEventListener('mousedown', (e) => {
            if (e.target.closest('button')) return;
            arrastando = true;
            const rect = panel.getBoundingClientRect();
            offsetX = e.clientX - rect.left;
            offsetY = e.clientY - rect.top;
            document.body.style.userSelect = 'none';
        });

        window.addEventListener('mousemove', (e) => {
            if (!arrastando) return;
            const maxLeft = Math.max(0, window.innerWidth - panel.offsetWidth);
            const maxTop = Math.max(0, window.innerHeight - panel.offsetHeight);
            const novoLeft = Math.min(maxLeft, Math.max(0, e.clientX - offsetX));
            const novoTop = Math.min(maxTop, Math.max(0, e.clientY - offsetY));
            panel.style.left = `${novoLeft}px`;
            panel.style.top = `${novoTop}px`;
        });

        window.addEventListener('mouseup', () => {
            if (!arrastando) return;
            arrastando = false;
            document.body.style.userSelect = '';
            salvarEstadoCompleto(panel);
        });
    }

    function habilitarRedimensionar(panel, handle) {
        let redimensionando = false;
        let startX = 0;
        let startY = 0;
        let startWidth = 0;
        let startHeight = 0;

        handle.addEventListener('mousedown', (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (minimizado) return;
            redimensionando = true;
            const rect = panel.getBoundingClientRect();
            startX = e.clientX;
            startY = e.clientY;
            startWidth = rect.width;
            startHeight = rect.height;
            document.body.style.userSelect = 'none';
        });

        window.addEventListener('mousemove', (e) => {
            if (!redimensionando) return;
            const rect = panel.getBoundingClientRect();
            const maxWidth = window.innerWidth - rect.left - 8;
            const maxHeight = window.innerHeight - rect.top - 8;
            const novaLargura = Math.min(maxWidth, Math.max(290, startWidth + (e.clientX - startX)));
            const novaAltura = Math.min(maxHeight, Math.max(250, startHeight + (e.clientY - startY)));
            panel.style.width = `${novaLargura}px`;
            panel.style.height = `${novaAltura}px`;
        });

        window.addEventListener('mouseup', () => {
            if (!redimensionando) return;
            redimensionando = false;
            document.body.style.userSelect = '';
            salvarEstadoCompleto(panel);
        });
    }

    function restaurarTelaSalva(estadoSalvo) {
        termoBusca = estadoSalvo.termoBusca || '';
        scrollSalvoAtual = estadoSalvo.scrollTop || 0;
        abaConquistas = estadoSalvo.abaConquistas || '';

        const input = document.querySelector(`#${WIDGET_ID} .ppm-tg-search`);
        if (input) input.value = termoBusca;

        if (estadoSalvo.telaAtual === 'personagens') {
            renderizarTelaPersonagens(scrollSalvoAtual);
            return;
        }
        if (estadoSalvo.telaAtual === 'progresso' && getActiveChar()) {
            renderizarTelaProgresso(scrollSalvoAtual);
            return;
        }
        if (estadoSalvo.telaAtual === 'conquistas') {
            renderizarTelaConquistas(scrollSalvoAtual);
            return;
        }
        if (estadoSalvo.telaAtual === 'quest' && estadoSalvo.questSlug) {
            const q = QUESTS.find((item) => item.slug === estadoSalvo.questSlug);
            if (q) {
                abrirQuest(q, false, scrollSalvoAtual);
                return;
            }
        }
        renderizarListaQuests(scrollSalvoAtual);
    }

    function aplicarVisibilidadeJanela() {
        const panel = document.getElementById(WIDGET_ID);
        if (!panel) return;
        panel.classList.toggle('ppm-tg-fechado', fechado);
        panel.style.display = fechado ? 'none' : 'flex';
    }

    function lerCharAtivoDoJogoEmDocTg(doc = document) {
        if (!doc || !appData.chars.length) return null;
        const ddl = doc.querySelector?.("select[id$='_ucCharacterBar_ddlCurrentCharacter'], select[id*='ddlCurrentCharacter']");
        if (ddl && ddl.options && ddl.options.length) {
            const ddlVal = String(ddl.value || '').trim();
            const optAtiva = ddl.selectedIndex >= 0 ? ddl.options[ddl.selectedIndex] : null;
            const nomeBarra = limparNomeCharContaTg(optAtiva?.text || optAtiva?.textContent || '');
            if (nomeBarra && !ehOpcaoCharInvalidaTg(nomeBarra, ddlVal)) {
                if (/^\d+$/.test(ddlVal)) {
                    const porIdDdl = appData.chars.find(c => c.id === ddlVal);
                    if (porIdDdl) return porIdDdl;
                }
                const normBarra = normalizarNomeComparacaoTg(nomeBarra);
                const porNome = appData.chars.filter(c => normalizarNomeComparacaoTg(c.nome) === normBarra);
                if (porNome.length === 1) return porNome[0];
                if (porNome.length > 1) {
                    const idDoc = lerIdCharAtivoEmDocTg(doc);
                    return porNome.find(c => c.id === idDoc) || porNome[0];
                }
            }
            return null;
        }

        const pathname = String(doc.location?.pathname || window.location?.pathname || '');
        if (/\/Character\/?$/i.test(pathname)) {
            const idDoc = lerIdCharAtivoEmDocTg(doc);
            if (idDoc) {
                return appData.chars.find(c => c.id === idDoc) || null;
            }
        }
        return null;
    }

    function lerUltimoCharJogoSincronizadoTg() {
        try {
            const { gmObj, localObj } = lerStorageTgJson(STORAGE_GAME_CHAR_KEY);
            const raw = (gmObj && typeof gmObj === 'object') ? gmObj : localObj;
            if (raw && typeof raw === 'object' && typeof raw.id === 'string') {
                return raw;
            }
        } catch {
            // ignora erro de parse
        }
        return null;
    }

    function salvarUltimoCharJogoSincronizadoTg(charObj) {
        if (!charObj || !charObj.id) return;
        gravarDualStorageTg(STORAGE_GAME_CHAR_KEY, {
            id: String(charObj.id),
            normNome: normalizarNomeComparacaoTg(charObj.nome || '')
        });
    }

    function sincronizarCharAtivoComJogoTg(doc = document) {
        recarregarDadosAppTg();
        const gameChar = lerCharAtivoDoJogoEmDocTg(doc);
        if (!gameChar) return { changed: false, char: null };

        const ultimo = lerUltimoCharJogoSincronizadoTg();
        const normAtual = normalizarNomeComparacaoTg(gameChar.nome);
        const jogoMudou = !ultimo || ultimo.id !== gameChar.id || (ultimo.normNome && ultimo.normNome !== normAtual);
        let changed = false;

        if (jogoMudou || !getActiveChar()) {
            atualizarDadosApp((dados) => {
                if (dados.activeCharId !== gameChar.id) {
                    dados.activeCharId = gameChar.id;
                    changed = true;
                    return true;
                }
                return false;
            });
            salvarUltimoCharJogoSincronizadoTg(gameChar);
        }

        return { changed, char: gameChar };
    }

    function reRenderTelaAtualTg() {
        const panel = document.getElementById(WIDGET_ID);
        if (!panel) return;
        if (!telaInicializada) {
            atualizarBarraChar();
            return;
        }
        const body = panel.querySelector('.ppm-tg-body');
        const scrollAtual = body ? body.scrollTop : 0;
        if (telaAtual === 'personagens') {
            renderizarTelaPersonagens(scrollAtual);
        } else if (telaAtual === 'progresso') {
            renderizarTelaProgresso(scrollAtual);
        } else if (telaAtual === 'conquistas') {
            renderizarTelaConquistas(scrollAtual);
        } else if (telaAtual === 'quest' && questAtual) {
            if (postsCache[questAtual.slug]) {
                atualizarBarraChar();
                atualizarCabecalho(`📖 ${obterNomeQuest(questAtual)}`, true, true, true, tUtils('Buscar palavra nesta quest...', 'Search word in this quest...'));
                renderizarPosts(postsCache[questAtual.slug], scrollAtual);
            } else {
                abrirQuest(questAtual, false, scrollAtual);
            }
        } else {
            renderizarListaQuests(scrollAtual);
        }
    }

    function abrirJanela() {
        if (!document.getElementById(WIDGET_ID)) {
            criarPainel();
        }
        const panel = document.getElementById(WIDGET_ID);
        if (!panel) return;

        const syncRes = sincronizarCharAtivoComJogoTg(document);

        fechado = false;
        minimizado = false;
        panel.classList.remove('minimizado');
        const minBtn = panel.querySelector('[data-action="minimize"]');
        if (minBtn) minBtn.textContent = '_';
        aplicarVisibilidadeJanela();
        if (!telaInicializada) {
            telaInicializada = true;
            restaurarTelaSalva(carregarEstadoJanela());
        } else if (syncRes.changed) {
            reRenderTelaAtualTg();
        }
        salvarEstadoCompleto(panel);
    }

    function fecharJanela() {
        const panel = document.getElementById(WIDGET_ID);
        fechado = true;
        if (panel) {
            aplicarVisibilidadeJanela();
            salvarEstadoCompleto(panel);
        } else {
            salvarEstadoCompleto();
        }
    }

    function alternarJanela() {
        if (fechado || !document.getElementById(WIDGET_ID)) {
            abrirJanela();
        } else {
            fecharJanela();
        }
    }

    function criarPainel() {
        if (document.getElementById(WIDGET_ID)) return;

        injetarEstilos();
        const estado = carregarEstadoJanela();
        minimizado = estado.minimizado;
        fechado = estado.fechado;
        scrollSalvoAtual = estado.scrollTop;

        const panel = document.createElement('div');
        panel.id = WIDGET_ID;
        if (minimizado) panel.classList.add('minimizado');

        const maxLeft = Math.max(0, window.innerWidth - estado.width);
        const maxTop = Math.max(0, window.innerHeight - (minimizado ? 36 : estado.height));
        panel.style.left = `${Math.min(maxLeft, Math.max(0, estado.left))}px`;
        panel.style.top = `${Math.min(maxTop, Math.max(0, estado.top))}px`;
        panel.style.width = `${estado.width}px`;
        panel.style.height = `${estado.height}px`;
        panel.classList.toggle('ppm-tg-fechado', fechado);
        panel.style.display = fechado ? 'none' : 'flex';

        panel.innerHTML = `
            <div class="ppm-tg-header" title="${tUtils('Arraste para mover a janela', 'Drag to move window')}">
                <div class="ppm-tg-title">${tUtils('🔍 Quests & Conquistas', '🔍 Quests & Achievements')}</div>
                <div class="ppm-tg-actions">
                    <button type="button" class="ppm-tg-btn ppm-tg-btn-back" data-action="back" style="display:none;">← Quests</button>
                    <button type="button" class="ppm-tg-btn" data-action="refresh" title="${tUtils('Atualizar quest', 'Refresh quest')}" style="display:none;">↻</button>
                    <button type="button" class="ppm-tg-btn" data-action="reset-pos" title="${tUtils('Resetar posição e tamanho', 'Reset position and size')}">✦</button>
                    <button type="button" class="ppm-tg-btn" data-action="minimize" title="${tUtils('Minimizar/Expandir', 'Minimize/Expand')}">${minimizado ? '▢' : '_'}</button>
                    <button type="button" class="ppm-tg-btn" data-action="close" title="${tUtils('Fechar janela', 'Close window')}">✕</button>
                </div>
            </div>
            <div class="ppm-tg-charbar"></div>
            <div class="ppm-tg-home-notice-wrap">
                <div class="ppm-tg-yellow-balloon" id="ppm-tg-home-notice">
                    ${tUtils('Você precisa selecionar um char em Personagens caso ainda não tenha selecionado um.', 'You need to select a character in Characters if you have not selected one yet.')}
                </div>
            </div>
            <div class="ppm-tg-toolbar">
                <input type="text" class="ppm-tg-search" placeholder="${tUtils('Filtrar quest pelo nome...', 'Filter quest by name...')}" />
            </div>
            <div class="ppm-tg-body"></div>
            <div class="ppm-tg-footer">${tUtils('Criado por Arcilio', 'Created by Arcilio')}</div>
            <div class="ppm-tg-resize-handle" title="${tUtils('Arraste para redimensionar', 'Drag to resize')}"></div>
        `;

        document.body.appendChild(panel);

        const header = panel.querySelector('.ppm-tg-header');
        const backBtn = panel.querySelector('[data-action="back"]');
        const refreshBtn = panel.querySelector('[data-action="refresh"]');
        const resetPosBtn = panel.querySelector('[data-action="reset-pos"]');
        const minBtn = panel.querySelector('[data-action="minimize"]');
        const closeBtn = panel.querySelector('[data-action="close"]');
        const searchInput = panel.querySelector('.ppm-tg-search');
        const body = panel.querySelector('.ppm-tg-body');
        const resizeHandle = panel.querySelector('.ppm-tg-resize-handle');

        habilitarArrastar(panel, header);
        habilitarRedimensionar(panel, resizeHandle);

        let scrollSaveTimer = null;
        body.addEventListener('scroll', () => {
            scrollSalvoAtual = body.scrollTop;
            clearTimeout(scrollSaveTimer);
            scrollSaveTimer = setTimeout(() => salvarEstadoCompleto(panel), 150);
        });

        backBtn.addEventListener('click', () => {
            termoBusca = '';
            scrollSalvoAtual = 0;
            abaConquistas = '';
            searchInput.value = '';
            renderizarListaQuests(0);
        });

        refreshBtn.addEventListener('click', () => {
            if (questAtual) abrirQuest(questAtual, true, body.scrollTop);
        });

        resetPosBtn.addEventListener('click', () => {
            minimizado = false;
            panel.classList.remove('minimizado');
            minBtn.textContent = '_';
            panel.style.left = '12px';
            panel.style.top = '12px';
            panel.style.width = '375px';
            panel.style.height = '540px';
            salvarEstadoCompleto(panel);
        });

        minBtn.addEventListener('click', () => {
            if (!minimizado) {
                salvarEstadoCompleto(panel);
            }
            minimizado = !minimizado;
            panel.classList.toggle('minimizado', minimizado);
            minBtn.textContent = minimizado ? '▢' : '_';
            salvarEstadoCompleto(panel);
        });

        closeBtn.addEventListener('click', () => {
            fecharJanela();
        });

        searchInput.addEventListener('input', (e) => {
            termoBusca = e.target.value;
            scrollSalvoAtual = 0;
            if (telaAtual === 'quest' && questAtual && postsCache[questAtual.slug]) {
                renderizarPosts(postsCache[questAtual.slug], 0);
            } else if (telaAtual === 'conquistas') {
                renderizarTelaConquistas(0);
            } else if (telaAtual === 'lista') {
                renderizarListaQuests(0);
            }
        });

        window.addEventListener('beforeunload', () => salvarEstadoCompleto(panel));
        const sincronizarVisualizacaoExternaTg = () => {
            recarregarDadosAppTg();
            if (!fechado && telaInicializada) {
                reRenderTelaAtualTg();
            } else {
                atualizarBarraChar();
            }
        };
        window.addEventListener('storage', (ev) => {
            if (ev.key !== STORAGE_DATA_KEY) return;
            sincronizarVisualizacaoExternaTg();
        });
        window.addEventListener('focus', sincronizarVisualizacaoExternaTg);
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') {
                sincronizarVisualizacaoExternaTg();
            }
        });

        sincronizarCharAtivoComJogoTg(document);

        if (!fechado) {
            telaInicializada = true;
            restaurarTelaSalva(estado);
        } else {
            telaAtual = estado.telaAtual || 'lista';
            abaConquistas = estado.abaConquistas || '';
            termoBusca = estado.termoBusca || '';
            scrollSalvoAtual = estado.scrollTop || 0;
            telaInicializada = false;
        }
    }

    function setIdioma() {
        const panel = document.getElementById(WIDGET_ID);
        if (!panel) return;
        const header = panel.querySelector('.ppm-tg-header');
        const refreshBtn = panel.querySelector('[data-action="refresh"]');
        const resetPosBtn = panel.querySelector('[data-action="reset-pos"]');
        const minBtn = panel.querySelector('[data-action="minimize"]');
        const closeBtn = panel.querySelector('[data-action="close"]');
        const footer = panel.querySelector('.ppm-tg-footer');
        const resizeHandle = panel.querySelector('[data-action="resize"], .ppm-tg-resize-handle');
        const homeNotice = panel.querySelector('#ppm-tg-home-notice');

        if (homeNotice) homeNotice.textContent = tUtils('Você precisa selecionar um char em Personagens caso ainda não tenha selecionado um.', 'You need to select a character in Characters if you have not selected one yet.');

        if (header) header.title = tUtils('Arraste para mover a janela', 'Drag to move window');
        if (refreshBtn) refreshBtn.title = tUtils('Atualizar quest', 'Refresh quest');
        if (resetPosBtn) resetPosBtn.title = tUtils('Resetar posição e tamanho', 'Reset position and size');
        if (minBtn) minBtn.title = tUtils('Minimizar/Expandir', 'Minimize/Expand');
        if (closeBtn) closeBtn.title = tUtils('Fechar janela', 'Close window');
        if (footer) footer.textContent = tUtils('Criado por Arcilio', 'Created by Arcilio');
        if (resizeHandle) resizeHandle.title = tUtils('Arraste para redimensionar', 'Drag to resize');

        if (!telaInicializada) {
            atualizarBarraChar();
            atualizarCabecalho(tUtils('🔍 Quests & Conquistas', '🔍 Quests & Achievements'), false, false, true, tUtils('Filtrar quest pelo nome...', 'Filter quest by name...'));
            return;
        }

        reRenderTelaAtualTg();
    }

    function init() {
        registrarProvedorBackup('guias', {
            exportData: () => exportarDadosBackupGuias(),
            importData: (dados) => aplicarDadosBackupGuias(dados)
        });
        if (!document.body) return;
        criarPainel();
    }

    return {
        init,
        setIdioma,
        abrir: abrirJanela,
        fechar: fecharJanela,
        alternar: alternarJanela,
        estaAberta: () => !fechado && Boolean(document.getElementById(WIDGET_ID))
    };
})();

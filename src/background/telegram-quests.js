// =========================================================================
// MÓDULO ISOLADO 5: Quests & Conquistas (oculto na caixa de seleção;
// aberto pelo botão "Guias" no painel principal)
// =========================================================================
export const ModuloTelegramQuests = (() => {
    const WIDGET_ID = 'ppm-utils-tg-quests-top';
    const STORAGE_WINDOW_KEY = 'ppm_utils_tg_quests_window_state_v1';
    const STORAGE_DATA_KEY = 'ppm_tg_quests_chars_progress_v1';

    const QUESTS = [
        { nome: 'A Letra Escarlate', slug: 'ppmaletraescarlate' },
        { nome: 'Casca Mole', slug: 'ppmcascamole' },
        { nome: 'Covil de Zumbis / Terror e Provocação', slug: 'ppmcovildezumbis' },
        { nome: 'Dia de Santa Kobe', slug: 'ppmdiadesantakobe' },
        { nome: 'Segredos do Fundo do Mar', slug: 'ppmsegredosdomar' },
        { nome: 'Sete Mares', slug: 'ppmsetemares' },
        { nome: 'Torre Infernal', slug: 'TorreInfernal_PPM' },
        { nome: 'Visitei Antenora / Quem poderá nos ajudar?', slug: 'ppmantenora' },
        { nome: 'Wasteland', slug: 'ppmwasteland' }
    ].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

    const CONQUISTAS_TODAS = [
        '10 fotografias publicadas',
        '10 operações do GATE bem sucedidas',
        '10 pichações visíveis e contando!',
        '100 artigos publicados',
        '100 fotografias publicadas',
        '100 operações do GATE bem sucedidas',
        '100 pichações minhas visíveis neste momento. Eu domino este mundo!',
        '100 produções sobrenaturais',
        '200 artigos publicados',
        '25 artigos publicados',
        '2° lugar no Festival',
        '2º lugar no Big Bang!',
        '2º melhor do gênero no Big Bang',
        '300 artigos publicados',
        '320GB',
        '3° lugar no Festival',
        '3º lugar no Big Bang!',
        '3º melhor do gênero no Big Bang',
        '400 artigos publicados',
        '5 artigos publicados',
        '500 artigos publicados',
        '5000 dias!',
        'A Conquista',
        'A erva-daninha flamejante',
        'A estrela iridescente',
        'A Ordem dos Segredos',
        'Aberração Alada',
        'Acertei cinco números na loteria municipal',
        'Acertei o Vencedor do Festival!',
        'Acertei quatro números na loteria municipal',
        'Acertei três números na loteria municipal',
        'Acertei três ou mais números na loteria municipal por 15 vezes',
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
        'Bodas de Prata',
        'Bodas de Vinho',
        'Bon Voyage!',
        'Cachorro no Cio!',
        'Cara, Cadê Minha Conquista?',
        'Casei!',
        'Caçador de monstros',
        'Caçador de monstros lendário',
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
        'Completei uma turnê COLOSSAL',
        'Completei uma turnê excelente',
        'Completei uma Turnê Mundial',
        'Completei uma turnê sobrenatural',
        'Completei uma turnê SURREAL',
        'Compositor de um a-side mais vendido',
        'Compositor de um b-side mais vendido',
        'Compositor em um álbum mais vendido',
        'Composição para iniciantes',
        'Compus 10 grandes sucessos!',
        'Compus 25 grandes sucessos!',
        'Compus 5 grandes sucessos!',
        'Compus 50 grandes sucessos!',
        'Compus meu primeiro grande sucesso!',
        'Conhecimento é poder',
        'Conteúdo especial publicado',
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
        'Enfrentei meus medos',
        "Entidade do Rock'n'Rolla",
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
        'Espírito natalino III',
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
        'Foi por um triz... mas pelo menos eu previ um dos top 5 competidores!',
        'Ganhei o Big Bang!',
        'Grande Mestre!',
        'Gravei meu primeiro clipe',
        'Gravei minha primeira música em estúdio',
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
        'Ignis Fatuus',
        'Inimigo público',
        'Inimigo público #1',
        'Inimigo público #2',
        'Inimigo público #3',
        'Invadi o Fort Melvin',
        'Jogador Nº 1',
        'Jogos de Inverno - Ano 124',
        'Joguei na loteria municipal',
        'Já vai tarde!',
        'Ladino lendário',
        'Ladinos Lendários de Fantasia',
        'Lancei meu primeiro disco',
        'Lancei meu primeiro single',
        'Legionários do Submundo',
        'Lenda de Wasteland',
        'Limite do baralho atingido',
        'Lá e de volta outra vez',
        'Lá e de volta outra vez, de novo',
        'Mago lendário',
        'Magos Lendários de Fantasia',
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
        'Mãe, eu tô no "Altas Horas"',
        'Mãe, eu tô no "Bom Dia"',
        'Mãe, eu tô no "Cultura Livre"',
        'Mãe, eu tô no "Garotas Rebeldes"',
        'Mãe, eu tô no "Popânico"',
        'Mãe, eu tô no "Qual É a Música?"',
        'Nota 1000 em xadrez',
        'Nota 1500 em xadrez',
        'Nota 2000 em xadrez',
        'Nota 2500 em xadrez',
        'Não passe pelo ponto de partida, não colete $200',
        'Não poupei despesas!',
        'O Alquimista',
        'O Crime Perfeito',
        'O Diabo foi para a Georgia',
        'O show tem que continuar!',
        'Oito Dias na Semana!',
        'Orgulho da Ma Baker',
        'Paraíso Frustrado!',
        'Participei de 100 atividades',
        'Participei de 25 atividades',
        'Participei de 5 atividades',
        'Participei no beta e tudo o que consegui foi essa conquista ridícula',
        'Perigo invisível',
        'Perigo invisível II',
        'Perigo invisível III',
        'Pierre Hotel é o próximo!',
        'Playlist perfeita',
        "Pop'o'gheddon",
        'Prendi 100 criminosos',
        'Prendi 1000 criminosos',
        'Prendi um criminoso',
        'Primeira fotografia publicada',
        'Procurado em 10 cidades',
        'Procurado em 20 cidades',
        'Procurado em 40 cidades',
        'Procurado em 5 cidades',
        'Produtor de um a-side mais vendido',
        'Produtor de um b-side mais vendido',
        'Produtor em um álbum mais vendido',
        'Produzi minha primeira faixa',
        'Produção sobrenatural',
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
        'Roubo ao arquivo do diabo',
        'Saiba quando descartá-las',
        'Saiba quando segurá-las',
        'Salve o Kraken!',
        'Sete da Sorte!',
        'Single de diamante - 6.000.000 de cópias vendidas',
        'Single de ouro - 1.000.000 de cópias vendidas',
        'Single de platina - 2.000.000 de cópias vendidas',
        'Single mais vendido',
        'Sobrevivi ao 720 Flip Voador!',
        'Sobrevivi à quinta rodada do Popopalooza',
        'Som Livre',
        'Suave na Nave',
        'The Hoff',
        'The Office',
        'Thomas Crown vai ao museu',
        'Tomb Raider',
        'Top 10 num combate de espionagem corporativa',
        'Top 10 num combate de espionagem de escritório',
        'Top 10 num combate de roubo a banco',
        'Top 10 num combate de roubo a estúdio de gravação',
        'Top 10 num combate de roubo a hospital',
        'Top 10 num combate de roubo a hotel',
        'Top 10 num combate de roubo aos correios',
        'Top 10 num combate de roubo de obras de arte',
        'Top 10 num combate de roubo de túmulos',
        'Top 10 num combate de roubo à Hill Street',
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
        'Tornei-me chefe de um Clube Social',
        'Tornei-me o artista #1',
        'Tornei-me VIP',
        'Três Setes!',
        'Tríades do Popmundo #1',
        'Uma situação espinhosa',
        'Usei a saída mais fácil',
        'Vencedor num combate de espionagem corporativa',
        'Vencedor num combate de espionagem de escritório',
        'Vencedor num combate de roubo a banco',
        'Vencedor num combate de roubo a estúdio de gravação',
        'Vencedor num combate de roubo a hospital',
        'Vencedor num combate de roubo a hotel',
        'Vencedor num combate de roubo aos correios',
        'Vencedor num combate de roubo de obras de arte',
        'Vencedor num combate de roubo de túmulos',
        'Vencedor num combate de roubo à Hill Street',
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
        'Visitei Antenora',
        'Visitei o Shifty Underground Club',
        'À Procura dos Setes!',
        'Álbum mais vendido',
        'Última banda a resistir'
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
        '200 artigos publicados',
        '25 artigos publicados',
        '2° lugar no Festival',
        '2º lugar no Big Bang!',
        '2º melhor do gênero no Big Bang',
        '300 artigos publicados',
        '320GB',
        '3° lugar no Festival',
        '3º lugar no Big Bang!',
        '3º melhor do gênero no Big Bang',
        '400 artigos publicados',
        '5 artigos publicados',
        '500 artigos publicados',
        '5000 dias!',
        'A Conquista',
        'A erva-daninha flamejante',
        'A estrela iridescente',
        'A Ordem dos Segredos',
        'Aberração Alada',
        'Acertei cinco números na loteria municipal',
        'Acertei o Vencedor do Festival!',
        'Acertei quatro números na loteria municipal',
        'Acertei três números na loteria municipal',
        'Acertei três ou mais números na loteria municipal por 15 vezes',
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
        'Bardo lendário',
        'Bardos Lendários de Fantasia',
        'Bodas de Algodão',
        'Bodas de Estanho',
        'Bodas de Madeira',
        'Bodas de Ouro',
        'Bodas de Prata',
        'Bodas de Vinho',
        'Bon Voyage!',
        'Cachorro no Cio!',
        'Cara, Cadê Minha Conquista?',
        'Casei!',
        'Caçador de monstros',
        'Caçador de monstros lendário',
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
        'Comecei uma companhia',
        'Completei 10 desafios',
        'Completei 100 desafios',
        'Completei 25 desafios',
        'Completei 5 desafios',
        'Completei 50 desafios',
        'Completei meu primeiro desafio',
        'Completei meu primeiro guia',
        'Completei os Desejos da Mamãe',
        'Completei uma turnê COLOSSAL',
        'Completei uma turnê excelente',
        'Completei uma Turnê Mundial',
        'Completei uma turnê sobrenatural',
        'Completei uma turnê SURREAL',
        'Compositor de um a-side mais vendido',
        'Compositor de um b-side mais vendido',
        'Compositor em um álbum mais vendido',
        'Compus 10 grandes sucessos!',
        'Compus 25 grandes sucessos!',
        'Compus 5 grandes sucessos!',
        'Compus 50 grandes sucessos!',
        'Compus meu primeiro grande sucesso!',
        'Conhecimento é poder',
        'Conteúdo especial publicado',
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
        'Enfrentei meus medos',
        'Entrei em um Clube Social',
        'Entrei no TOP 10 na lista "Quem está no topo?"',
        'Entrei para o Mile High Club',
        'Escalei a montanha',
        'Espírito natalino',
        'Espírito natalino III',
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
        'Ganhei o Big Bang!',
        'Grande Mestre!',
        'Gravei meu primeiro clipe',
        'Gravei minha primeira música em estúdio',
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
        'Ignis Fatuus',
        'Jogador Nº 1',
        'Jogos de Inverno - Ano 124',
        'Joguei na loteria municipal',
        'Já vai tarde!',
        'Ladino lendário',
        'Ladinos Lendários de Fantasia',
        'Lancei meu primeiro disco',
        'Lancei meu primeiro single',
        'Legionários do Submundo',
        'Lenda de Wasteland',
        'Lá e de volta outra vez',
        'Lá e de volta outra vez, de novo',
        'Mago lendário',
        'Magos Lendários de Fantasia',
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
        'Mãe, eu tô no "Altas Horas"',
        'Mãe, eu tô no "Bom Dia"',
        'Mãe, eu tô no "Cultura Livre"',
        'Mãe, eu tô no "Garotas Rebeldes"',
        'Mãe, eu tô no "Popânico"',
        'Mãe, eu tô no "Qual É a Música?"',
        'Nota 1000 em xadrez',
        'Nota 1500 em xadrez',
        'Nota 2000 em xadrez',
        'Nota 2500 em xadrez',
        'Não poupei despesas!',
        'O Alquimista',
        'Oito Dias na Semana!',
        'Paraíso Frustrado!',
        'Participei de 100 atividades',
        'Participei de 25 atividades',
        'Participei de 5 atividades',
        'Participei no beta e tudo o que consegui foi essa conquista ridícula',
        'Playlist perfeita',
        "Pop'o'gheddon",
        'Prendi 100 criminosos',
        'Prendi 1000 criminosos',
        'Prendi um criminoso',
        'Primeira fotografia publicada',
        'Produtor de um a-side mais vendido',
        'Produtor de um b-side mais vendido',
        'Produtor em um álbum mais vendido',
        'Produzi minha primeira faixa',
        'Produção sobrenatural',
        'Profissa do Zombie Dash',
        'Quase ganhei o Popopalooza',
        'Quem poderá nos ajudar?',
        'Recebi a Tríade do Popmundo',
        'Resgate Lunar',
        'RESPEITO! Pichei minha primeira marca',
        'Salve o Kraken!',
        'Single de diamante - 6.000.000 de cópias vendidas',
        'Single de ouro - 1.000.000 de cópias vendidas',
        'Single de platina - 2.000.000 de cópias vendidas',
        'Single mais vendido',
        'Sobrevivi ao 720 Flip Voador!',
        'Sobrevivi à quinta rodada do Popopalooza',
        'Suave na Nave',
        'The Hoff',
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
        'Tornei-me chefe de um Clube Social',
        'Tornei-me o artista #1',
        'Tornei-me VIP',
        'Tríades do Popmundo #1',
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
        'Visitei Antenora',
        'Álbum mais vendido',
        'Última banda a resistir'
    ].sort((a, b) => a.localeCompare(b, 'pt-BR'));

    const TODAS_CONQUISTAS_UNICAS = new Set([...CONQUISTAS_TODAS, ...CONQUISTAS_POPMUNDO]);

    // Telas: 'lista' | 'personagens' | 'progresso' | 'conquistas' | 'quest'
    // abaConquistas: '' | 'popmundo' | 'todas'
    let telaAtual = 'lista';
    let abaConquistas = '';
    let questAtual = null;
    let postsCache = {}; // { [slug]: Array<Post> }
    let termoBusca = '';
    let minimizado = false;
    let fechado = true;
    let scrollSalvoAtual = 0;
    let carregando = false;
    let telaInicializada = false;

    let appData = carregarDadosApp();

    function carregarDadosApp() {
        try {
            const raw = JSON.parse(localStorage.getItem(STORAGE_DATA_KEY) || '{}');
            return {
                chars: Array.isArray(raw.chars) ? raw.chars : [],
                activeCharId: typeof raw.activeCharId === 'string' ? raw.activeCharId : '',
                progress: raw.progress && typeof raw.progress === 'object' ? raw.progress : {},
                achievements: raw.achievements && typeof raw.achievements === 'object' ? raw.achievements : {}
            };
        } catch {
            return { chars: [], activeCharId: '', progress: {}, achievements: {} };
        }
    }

    function salvarDadosApp() {
        try {
            localStorage.setItem(STORAGE_DATA_KEY, JSON.stringify(appData));
        } catch {
            // Ignora erro de quota
        }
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

    function exportarBackupJson() {
        const payload = {
            app: 'PopmundoUtils-TelegramQuests',
            version: 2,
            exportedAt: new Date().toISOString(),
            data: appData
        };
        const jsonStr = JSON.stringify(payload, null, 2);
        const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);

        const dataHoje = new Date().toISOString().slice(0, 10);
        const link = document.createElement('a');
        link.href = url;
        link.download = `ppm-quests-conquistas-backup-${dataHoje}.json`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
    }

    function validarEImportarBackup(textoJson) {
        let parsed;
        try {
            parsed = JSON.parse(textoJson);
        } catch {
            throw new Error('Arquivo JSON inválido ou corrompido.');
        }

        const origem = parsed && parsed.data && typeof parsed.data === 'object' ? parsed.data : parsed;
        if (!origem || !Array.isArray(origem.chars) || typeof origem.progress !== 'object') {
            throw new Error('Estrutura de backup não reconhecida.');
        }

        const charsLimpos = origem.chars
            .filter((c) => c && (typeof c.id === 'string' || typeof c.id === 'number') && typeof c.nome === 'string')
            .map((c) => ({
                id: String(c.id).trim(),
                nome: c.nome.trim()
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

        appData = {
            chars: charsLimpos,
            activeCharId: activeCharIdFinal,
            progress: progressLimpo,
            achievements: achievementsLimpo
        };

        salvarDadosApp();
        return charsLimpos.length;
    }

    function carregarEstadoJanela() {
        try {
            const salvo = JSON.parse(localStorage.getItem(STORAGE_WINDOW_KEY) || '{}');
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

        try {
            localStorage.setItem(STORAGE_WINDOW_KEY, JSON.stringify(estado));
        } catch {
            // Ignora falha de quota
        }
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
                gap: 6px;
                flex-shrink: 0;
            }
            .ppm-tg-ach-tab-btn {
                flex: 1;
                padding: 6px 10px;
                font-weight: bold;
                text-align: center;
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
            .ppm-tg-backup-row {
                display: flex;
                gap: 6px;
            }
            .ppm-tg-backup-row button {
                flex: 1;
                padding: 5px 8px;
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
                onerror: () => reject(new Error('Falha de rede'))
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
                    <button type="button" class="ppm-tg-btn" data-action="open-chars">👤 Personagens</button>
                    ${temChars ? `<button type="button" class="ppm-tg-btn" data-action="open-progress">📊 Progresso</button>` : ''}
                </div>
                <div class="ppm-tg-active-char" title="${activeChar ? `${escapeHtml(activeChar.nome)} (ID: ${escapeHtml(activeChar.id)})` : 'Nenhum personagem selecionado'}">
                    ${activeChar ? `Char: <strong>${escapeHtml(activeChar.nome)}</strong>` : 'Nenhum char selecionado'}
                </div>
            </div>
            <div class="ppm-tg-charbar-sub">
                <button type="button" class="ppm-tg-btn" data-action="open-achievements">🏆 Conquistas</button>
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

    function atualizarCabecalho(titulo, mostrarVoltar, mostrarRefresh, mostrarToolbar, placeholderBusca = '', textoBotaoVoltar = '← Quests') {
        const titleEl = document.querySelector(`#${WIDGET_ID} .ppm-tg-title`);
        const backBtn = document.querySelector(`#${WIDGET_ID} [data-action="back"]`);
        const refreshBtn = document.querySelector(`#${WIDGET_ID} [data-action="refresh"]`);
        const toolbar = document.querySelector(`#${WIDGET_ID} .ppm-tg-toolbar`);
        const searchInput = document.querySelector(`#${WIDGET_ID} .ppm-tg-search`);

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
        atualizarCabecalho('🔍 Quests & Conquistas', false, false, true, 'Filtrar quest pelo nome...');

        const body = document.querySelector(`#${WIDGET_ID} .ppm-tg-body`);
        const activeChar = getActiveChar();

        const filtro = termoBusca.toLowerCase().trim();
        const filtradas = filtro
            ? QUESTS.filter((q) => q.nome.toLowerCase().includes(filtro))
            : QUESTS;

        body.innerHTML = '';

        if (!filtradas.length) {
            body.innerHTML = `<div class="ppm-tg-status">Nenhuma quest encontrada para "<b>${escapeHtml(termoBusca)}</b>".</div>`;
            aplicarScrollERegistrar(body, scrollAlvo);
            return;
        }

        filtradas.forEach((quest) => {
            const prog = activeChar ? getQuestProgress(activeChar.id, quest.slug) : null;
            const concluida = Boolean(prog && prog.completed);
            const marcados = prog ? prog.checkedIds.length : 0;
            const total = prog ? prog.totalKnown : 0;

            let statusBadge = 'Abrir →';
            if (activeChar) {
                if (concluida) {
                    statusBadge = '✅ Realizada →';
                } else if (marcados > 0) {
                    statusBadge = total > 0 ? `⏳ ${marcados}/${total} →` : `⏳ ${marcados} →`;
                }
            }

            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `ppm-tg-quest-btn${concluida ? ' completed' : ''}`;
            btn.innerHTML = `
                <span>${escapeHtml(quest.nome)}</span>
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

    function renderizarTelaPersonagens(scrollAlvo = 0) {
        telaAtual = 'personagens';
        questAtual = null;
        atualizarBarraChar();
        atualizarCabecalho('👤 Personagens', true, false, false, '', '← Voltar');

        const body = document.querySelector(`#${WIDGET_ID} .ppm-tg-body`);
        const activeChar = getActiveChar();

        body.innerHTML = `
            <div class="ppm-tg-card">
                <div style="font-weight:bold;color:#93c5fd;">Cadastrar novo personagem</div>
                <div class="ppm-tg-form-row">
                    <input type="text" class="ppm-tg-input ppm-tg-input-name" id="ppm-tg-char-name" placeholder="Nome" />
                    <input type="text" class="ppm-tg-input ppm-tg-input-id" id="ppm-tg-char-id" placeholder="ID" />
                    <button type="button" class="ppm-tg-btn ppm-tg-btn-primary" id="ppm-tg-add-char">Adicionar</button>
                </div>
                <div class="ppm-tg-helper-note">
                    Selecione um personagem abaixo para marcar etapas, quests e conquistas individualmente.
                </div>
            </div>
            <div class="ppm-tg-card">
                <div style="font-weight:bold;color:#fbbf24;">Backup e Restauração (JSON)</div>
                <div class="ppm-tg-backup-row">
                    <button type="button" class="ppm-tg-btn" id="ppm-tg-export-json">⬇️ Exportar JSON</button>
                    <button type="button" class="ppm-tg-btn" id="ppm-tg-import-json">⬆️ Importar JSON</button>
                    <input type="file" id="ppm-tg-import-file" accept=".json,application/json" style="display:none;" />
                </div>
                <div class="ppm-tg-helper-note">
                    Salve ou restaure personagens, etapas marcadas, quests e conquistas em qualquer computador.
                </div>
                <div class="ppm-tg-backup-feedback" id="ppm-tg-backup-feedback"></div>
            </div>
            <div id="ppm-tg-char-list" style="display:flex;flex-direction:column;gap:6px;"></div>
        `;

        const nameInput = body.querySelector('#ppm-tg-char-name');
        const idInput = body.querySelector('#ppm-tg-char-id');
        const addBtn = body.querySelector('#ppm-tg-add-char');
        const exportBtn = body.querySelector('#ppm-tg-export-json');
        const importBtn = body.querySelector('#ppm-tg-import-json');
        const importFile = body.querySelector('#ppm-tg-import-file');
        const feedbackEl = body.querySelector('#ppm-tg-backup-feedback');
        const listEl = body.querySelector('#ppm-tg-char-list');

        function mostrarFeedbackBackup(msg, sucesso) {
            feedbackEl.textContent = msg;
            feedbackEl.className = `ppm-tg-backup-feedback ${sucesso ? 'ok' : 'err'}`;
        }

        exportBtn.addEventListener('click', () => {
            exportarBackupJson();
            mostrarFeedbackBackup('✅ Backup JSON exportado com sucesso!', true);
        });

        importBtn.addEventListener('click', () => {
            importFile.value = '';
            importFile.click();
        });

        importFile.addEventListener('change', () => {
            const arquivo = importFile.files && importFile.files[0];
            if (!arquivo) return;

            const reader = new FileReader();
            reader.onload = () => {
                try {
                    const totalChars = validarEImportarBackup(String(reader.result || ''));
                    renderizarTelaPersonagens(0);
                    const novoFeedback = document.querySelector(`#${WIDGET_ID} #ppm-tg-backup-feedback`);
                    if (novoFeedback) {
                        novoFeedback.textContent = `✅ Backup importado (${totalChars} personagem(ns) carregado(s))!`;
                        novoFeedback.className = 'ppm-tg-backup-feedback ok';
                    }
                } catch (err) {
                    mostrarFeedbackBackup(`❌ Falha ao importar: ${err.message}`, false);
                }
            };
            reader.onerror = () => {
                mostrarFeedbackBackup('❌ Não foi possível ler o arquivo selecionado.', false);
            };
            reader.readAsText(arquivo);
        });

        function adicionarPersonagem() {
            const nome = nameInput.value.trim();
            const id = idInput.value.trim();
            if (!nome || !id) return;

            const existente = appData.chars.find((c) => c.id === id);
            if (existente) {
                existente.nome = nome;
            } else {
                appData.chars.push({ id, nome });
            }
            appData.activeCharId = id;
            salvarDadosApp();
            renderizarTelaPersonagens(0);
        }

        addBtn.addEventListener('click', adicionarPersonagem);
        idInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') adicionarPersonagem();
        });

        if (!appData.chars.length) {
            listEl.innerHTML = '<div class="ppm-tg-status">Nenhum personagem cadastrado ainda.</div>';
            aplicarScrollERegistrar(body, scrollAlvo);
            return;
        }

        appData.chars.forEach((char) => {
            const isAtivo = activeChar && activeChar.id === char.id;
            const concluidasCount = QUESTS.filter((q) => getQuestProgress(char.id, q.slug).completed).length;
            const conqCount = getCharAchievements(char.id).length;

            const item = document.createElement('div');
            item.className = `ppm-tg-char-item${isAtivo ? ' active' : ''}`;
            item.innerHTML = `
                <div class="ppm-tg-char-info">
                    <strong>${escapeHtml(char.nome)}</strong>
                    <span>ID: ${escapeHtml(char.id)} • Quests: ${concluidasCount}/${QUESTS.length} • Conquistas: ${conqCount}/${TODAS_CONQUISTAS_UNICAS.size}</span>
                </div>
                <div class="ppm-tg-char-item-actions">
                    <button type="button" class="ppm-tg-btn ${isAtivo ? 'ppm-tg-btn-success' : 'ppm-tg-btn-primary'}" data-select-id="${escapeHtml(char.id)}">
                        ${isAtivo ? '✓ Ativo' : 'Usar'}
                    </button>
                    <button type="button" class="ppm-tg-btn ppm-tg-btn-danger" data-del-id="${escapeHtml(char.id)}" title="Remover personagem">🗑</button>
                </div>
            `;

            item.querySelector('[data-select-id]').addEventListener('click', () => {
                appData.activeCharId = char.id;
                salvarDadosApp();
                renderizarTelaPersonagens(body.scrollTop);
            });

            item.querySelector('[data-del-id]').addEventListener('click', () => {
                appData.chars = appData.chars.filter((c) => c.id !== char.id);
                delete appData.progress[char.id];
                if (appData.achievements) delete appData.achievements[char.id];
                if (appData.activeCharId === char.id) {
                    appData.activeCharId = appData.chars.length ? appData.chars[0].id : '';
                }
                salvarDadosApp();
                renderizarTelaPersonagens(0);
            });

            listEl.appendChild(item);
        });

        aplicarScrollERegistrar(body, scrollAlvo);
    }

    function renderizarTelaProgresso(scrollAlvo = 0) {
        telaAtual = 'progresso';
        questAtual = null;
        atualizarBarraChar();
        atualizarCabecalho('📊 Progresso das Quests', true, false, false, '', '← Voltar');

        const body = document.querySelector(`#${WIDGET_ID} .ppm-tg-body`);
        const activeChar = getActiveChar();

        if (!activeChar) {
            body.innerHTML = '<div class="ppm-tg-status">Selecione ou cadastre um personagem para visualizar o progresso.</div>';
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
                Exibindo progresso individual de <strong>${escapeHtml(activeChar.nome)}</strong> (ID: ${escapeHtml(activeChar.id)})
            </div>
            <div class="ppm-tg-prog-row prog-card-ach">
                <div class="ppm-tg-prog-top">
                    <strong style="color:#facc15;font-size:12px;">🏆 Conquistas Gerais</strong>
                    <span class="ppm-tg-prog-badge pill-blue">${conqDesbloqueadas}/${totalConquistas} (${pctConq}%)</span>
                </div>
                <div class="ppm-tg-prog-bar-bg">
                    <div class="ppm-tg-prog-bar-fill gold" style="width:${pctConq}%;"></div>
                </div>
                <div style="display:flex;justify-content:flex-end;">
                    <button type="button" class="ppm-tg-btn" id="ppm-tg-prog-open-ach">Abrir conquistas →</button>
                </div>
            </div>
            <div class="ppm-tg-prog-row prog-card-guides">
                <div class="ppm-tg-prog-top">
                    <strong style="color:#7dd3fc;font-size:12px;">📜 Conquistas dos Guias</strong>
                    <span class="ppm-tg-prog-badge pill-blue">${concluidas}/${totalQuests} (${pctGeral}%)</span>
                </div>
                <div class="ppm-tg-prog-bar-bg">
                    <div class="ppm-tg-prog-bar-fill sky" style="width:${pctGeral}%;"></div>
                </div>
                <div style="display:flex;justify-content:flex-end;">
                    <button type="button" class="ppm-tg-btn" id="ppm-tg-prog-open-guides">Ver lista de guias →</button>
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

        QUESTS.forEach((quest) => {
            const prog = getQuestProgress(activeChar.id, quest.slug);
            const marcados = prog.checkedIds.length;
            const total = prog.totalKnown;

            let pct = 0;
            let badgeClass = 'todo';
            let badgeText = 'Não iniciada';

            if (prog.completed) {
                pct = 100;
                badgeClass = 'done';
                badgeText = '✅ Realizada';
            } else if (marcados > 0) {
                pct = total > 0 ? Math.min(99, Math.round((marcados / total) * 100)) : 50;
                badgeClass = 'doing';
                badgeText = total > 0 ? `Em andamento (${marcados}/${total})` : `Em andamento (${marcados})`;
            }

            const row = document.createElement('div');
            row.className = 'ppm-tg-prog-row';
            row.innerHTML = `
                <div class="ppm-tg-prog-top">
                    <strong style="color:#e6e8ec;">${escapeHtml(quest.nome)}</strong>
                    <span class="ppm-tg-prog-badge ${badgeClass}">${badgeText}</span>
                </div>
                <div class="ppm-tg-prog-bar-bg">
                    <div class="ppm-tg-prog-bar-fill ${prog.completed ? 'done' : ''}" style="width:${pct}%;"></div>
                </div>
                <div style="display:flex;justify-content:flex-end;">
                    <button type="button" class="ppm-tg-btn">Abrir guia →</button>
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

    function renderizarTelaConquistas(scrollAlvo = 0) {
        telaAtual = 'conquistas';
        questAtual = null;
        atualizarBarraChar();
        atualizarCabecalho('🏆 Conquistas', true, false, true, 'Filtrar conquista pelo nome...', '← Voltar');

        const body = document.querySelector(`#${WIDGET_ID} .ppm-tg-body`);
        const activeChar = getActiveChar();

        if (!activeChar) {
            body.innerHTML = `
                <div class="ppm-tg-status">
                    Nenhum personagem selecionado.<br>
                    Cadastre ou selecione um personagem em <b>👤 Personagens</b> para marcar conquistas.
                </div>
            `;
            aplicarScrollERegistrar(body, scrollAlvo);
            return;
        }

        if (abaConquistas !== 'popmundo' && abaConquistas !== 'todas') {
            abaConquistas = 'popmundo';
        }

        const desbloqueadasSet = new Set(getCharAchievements(activeChar.id));
        const listaBase = abaConquistas === 'popmundo' ? CONQUISTAS_POPMUNDO : CONQUISTAS_TODAS;

        const totalCategoria = listaBase.length;
        const totalDesbloqueadas = listaBase.filter((nome) => desbloqueadasSet.has(nome)).length;
        const pct = totalCategoria > 0 ? Math.round((totalDesbloqueadas / totalCategoria) * 100) : 0;

        const textoAlerta = abaConquistas === 'popmundo'
            ? 'Considerada apenas as conquistas que aparecem em Conquistas mais comuns nas Paradas.'
            : 'Considerada apenas as conquistas que aparecem em Conquistas mais comuns nas Paradas. Algumas conquistas pertencem ao The Great Heist.';

        body.innerHTML = `
            <div class="ppm-tg-ach-tabs">
                <button type="button" class="ppm-tg-btn ppm-tg-ach-tab-btn ${abaConquistas === 'popmundo' ? 'ppm-tg-btn-primary' : ''}" id="ppm-tg-tab-popmundo">Popmundo</button>
                <button type="button" class="ppm-tg-btn ppm-tg-ach-tab-btn ${abaConquistas === 'todas' ? 'ppm-tg-btn-primary' : ''}" id="ppm-tg-tab-todas">Todas</button>
            </div>
            <div class="ppm-tg-ach-header-box">
                <div class="ppm-tg-ach-summary">
                    <span id="ppm-tg-ach-counter">${totalDesbloqueadas} conquistas de ${totalCategoria}</span>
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

        body.querySelector('#ppm-tg-tab-todas').addEventListener('click', () => {
            abaConquistas = 'todas';
            renderizarTelaConquistas(0);
        });

        const listEl = body.querySelector('#ppm-tg-ach-list');
        const counterEl = body.querySelector('#ppm-tg-ach-counter');
        const pctEl = body.querySelector('#ppm-tg-ach-pct');
        const barEl = body.querySelector('#ppm-tg-ach-bar');

        const filtro = termoBusca.toLowerCase().trim();
        const filtradas = filtro
            ? listaBase.filter((nome) => nome.toLowerCase().includes(filtro))
            : listaBase;

        if (!filtradas.length) {
            listEl.innerHTML = `<div class="ppm-tg-status">Nenhuma conquista encontrada para "<b>${escapeHtml(termoBusca)}</b>".</div>`;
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
            textoSpan.textContent = nomeConquista;

            checkbox.addEventListener('change', () => {
                const listaAtual = getCharAchievements(activeChar.id);
                const idx = listaAtual.indexOf(nomeConquista);

                if (checkbox.checked) {
                    if (idx === -1) listaAtual.push(nomeConquista);
                    item.classList.add('done');
                } else {
                    if (idx !== -1) listaAtual.splice(idx, 1);
                    item.classList.remove('done');
                }

                salvarDadosApp();

                const atualSet = new Set(listaAtual);
                const qtdAtual = listaBase.filter((n) => atualSet.has(n)).length;
                const novoPct = totalCategoria > 0 ? Math.round((qtdAtual / totalCategoria) * 100) : 0;

                if (counterEl) counterEl.textContent = `${qtdAtual} conquistas de ${totalCategoria}`;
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
        const body = document.querySelector(`#${WIDGET_ID} .ppm-tg-body`);
        const activeChar = getActiveChar();
        const prog = activeChar && questAtual ? getQuestProgress(activeChar.id, questAtual.slug) : null;

        if (prog && posts.length > 0 && prog.totalKnown !== posts.length) {
            prog.totalKnown = posts.length;
            salvarDadosApp();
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
                        💡 Cadastre ou selecione um personagem em <b>👤 Personagens</b> para marcar etapas e salvar seu progresso nesta quest.
                    </div>
                `;
            } else {
                const isConcluida = Boolean(prog && prog.completed);
                const totalMarcados = prog ? prog.checkedIds.length : 0;

                ctrlBox.innerHTML = `
                    <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;">
                        <span>Personagem: <strong style="color:#34d399;">${escapeHtml(activeChar.nome)}</strong></span>
                        <span style="color:#9ca3af;">Etapas: <b>${totalMarcados}/${posts.length}</b></span>
                    </div>
                    <div class="ppm-tg-quest-controls-row">
                        <button type="button" class="ppm-tg-btn ${isConcluida ? 'ppm-tg-btn-success' : 'ppm-tg-btn-primary'}" id="ppm-tg-toggle-complete">
                            ${isConcluida ? '✅ Quest Realizada (Desmarcar)' : '🏁 Marcar Quest Realizada'}
                        </button>
                        <button type="button" class="ppm-tg-btn" id="ppm-tg-jump-last">
                            🎯 Ir para última marcada
                        </button>
                    </div>
                `;

                ctrlBox.querySelector('#ppm-tg-toggle-complete').addEventListener('click', () => {
                    prog.completed = !prog.completed;
                    salvarDadosApp();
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
                ? `Nenhum passo encontrado com "<b>${escapeHtml(termoBusca)}</b>".`
                : 'Nenhuma postagem encontrada neste canal.';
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
                    const idx = prog.checkedIds.indexOf(post.stepKey);
                    if (checkbox.checked) {
                        if (idx === -1) prog.checkedIds.push(post.stepKey);
                    } else if (idx !== -1) {
                        prog.checkedIds.splice(idx, 1);
                    }
                    salvarDadosApp();
                    renderizarPosts(posts, body.scrollTop);
                });

                const spanLabel = document.createElement('span');
                spanLabel.textContent = post.id ? `Etapa #${post.id}` : 'Etapa';
                labelCheck.appendChild(checkbox);
                labelCheck.appendChild(spanLabel);
                meta.appendChild(labelCheck);
            } else {
                const spanId = document.createElement('span');
                spanId.textContent = post.id ? `#${post.id}` : 'Postagem';
                meta.appendChild(spanId);
            }

            const linkExt = document.createElement('a');
            linkExt.href = post.url;
            linkExt.target = '_blank';
            linkExt.rel = 'noopener noreferrer';
            linkExt.textContent = 'Abrir no Telegram ↗';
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
                img.title = 'Clique para abrir imagem em tamanho original';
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
        atualizarCabecalho(`📖 ${quest.nome}`, true, true, true, 'Buscar palavra nesta quest...');

        const body = document.querySelector(`#${WIDGET_ID} .ppm-tg-body`);

        if (!forcarAtualizacao && postsCache[quest.slug]) {
            renderizarPosts(postsCache[quest.slug], scrollAlvo);
            return;
        }

        carregando = true;
        const refreshBtn = document.querySelector(`#${WIDGET_ID} [data-action="refresh"]`);
        if (refreshBtn) refreshBtn.disabled = true;

        body.innerHTML = `<div class="ppm-tg-status">Carregando guia <b>${escapeHtml(quest.nome)}</b>...</div>`;
        salvarEstadoCompleto();

        try {
            const posts = await buscarCanalCompleto(quest, (qtd) => {
                if (qtd > 0) {
                    body.innerHTML = `<div class="ppm-tg-status">Carregando guia <b>${escapeHtml(quest.nome)}</b>...<br>(${qtd} mensagens carregadas)</div>`;
                }
            });
            postsCache[quest.slug] = posts;
            renderizarPosts(posts, scrollAlvo);
        } catch (erro) {
            body.innerHTML = `
                <div class="ppm-tg-status">
                    Não foi possível carregar o guia (<b>${escapeHtml(erro.message)}</b>).<br><br>
                    <a href="https://t.me/s/${quest.slug}" target="_blank" rel="noopener noreferrer" style="color:#60a5fa;">
                        Abrir @${quest.slug} no navegador ↗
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

    function abrirJanela() {
        if (!document.getElementById(WIDGET_ID)) {
            criarPainel();
        }
        const panel = document.getElementById(WIDGET_ID);
        if (!panel) return;

        fechado = false;
        minimizado = false;
        panel.classList.remove('minimizado');
        const minBtn = panel.querySelector('[data-action="minimize"]');
        if (minBtn) minBtn.textContent = '_';
        aplicarVisibilidadeJanela();
        if (!telaInicializada) {
            telaInicializada = true;
            restaurarTelaSalva(carregarEstadoJanela());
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
            <div class="ppm-tg-header" title="Arraste para mover a janela">
                <div class="ppm-tg-title">🔍 Quests & Conquistas</div>
                <div class="ppm-tg-actions">
                    <button type="button" class="ppm-tg-btn ppm-tg-btn-back" data-action="back" style="display:none;">← Quests</button>
                    <button type="button" class="ppm-tg-btn" data-action="refresh" title="Atualizar quest" style="display:none;">↻</button>
                    <button type="button" class="ppm-tg-btn" data-action="reset-pos" title="Resetar posição e tamanho">✦</button>
                    <button type="button" class="ppm-tg-btn" data-action="minimize" title="Minimizar/Expandir">${minimizado ? '▢' : '_'}</button>
                    <button type="button" class="ppm-tg-btn" data-action="close" title="Fechar janela">✕</button>
                </div>
            </div>
            <div class="ppm-tg-charbar"></div>
            <div class="ppm-tg-toolbar">
                <input type="text" class="ppm-tg-search" placeholder="Filtrar quest pelo nome..." />
            </div>
            <div class="ppm-tg-body"></div>
            <div class="ppm-tg-footer">Criado por Arcilio</div>
            <div class="ppm-tg-resize-handle" title="Arraste para redimensionar"></div>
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

    function init() {
        if (!document.body) return;
        criarPainel();
    }

    return {
        init,
        abrir: abrirJanela,
        fechar: fecharJanela,
        alternar: alternarJanela,
        estaAberta: () => !fechado && Boolean(document.getElementById(WIDGET_ID))
    };
})();

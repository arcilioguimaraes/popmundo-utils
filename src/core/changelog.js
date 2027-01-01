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

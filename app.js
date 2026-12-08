/* ==========================================================================
   Tales Prompter — Motor Completo do Teleprompter PWA para Tablet
   ========================================================================== */
(() => {
  'use strict';

  const STORAGE_SCRIPTS_KEY = 'veloprompter_scripts_v1';
  const STORAGE_SETTINGS_KEY = 'veloprompter_settings_v1';

  const DEFAULT_SETTINGS = {
    speed: 3.0,            // 0.5 a 10.0
    fontSize: 56,          // 24 a 116 px
    lineHeight: 1.45,      // 1.1 a 2.2
    margin: 10,            // 0 a 32 %
    fontFamily: 'sans',    // sans | mono | serif
    align: 'left',         // left | center
    fgColor: '#ffffff',
    bgColor: '#000000',
    overlayOpacity: 68,    // 15 a 95 % (no modo câmera)
    mirrorH: false,
    mirrorV: false,
    mirrorCam: true,
    eyeGuide: true,
    focusMask: false,
    eyePos: 30,            // 15 a 60 %
    countdown: 3,          // 0 | 3 | 5 | 10
    voiceScroll: false,
    voiceThreshold: 18,    // 8 a 45
    aspectRatio: 'free',   // free | 9:16 | 16:9 | 1:1
    facingMode: 'user',    // user | environment
    floatingBox: { x: 0.12, y: 0.09, w: 0.76, h: 0.36 } // proporções da viewport
  };

  const DEFAULT_SCRIPTS = [
    {
      id: 'welcome-script',
      title: 'Bem-vindo ao Tales Prompter',
      folder: 'YouTube',
      updatedAt: Date.now(),
      content: `Olá! Este é o seu novo estúdio de teleprompter feito sob medida para tablet.

[SORRIA]

Enquanto você lê estas linhas, o texto desliza suavemente na velocidade ideal para manter uma fala natural e confiante.

Toque em qualquer lugar da tela para pausar ou continuar a leitura. [PAUSA]

Se quiser gravar direto pelo tablet, toque em "Câmera" no topo. A janela do texto fica translúcida e você pode arrastá-la para bem perto da lente, garantindo contato visual perfeito com a sua audiência.

[OLHE PARA A LENTE]

Use um vidro de teleprompter profissional? Ative o botão de espelho horizontal no canto superior direito para inverter o texto instantaneamente.

Você também pode ativar a rolagem por voz, ajustar tamanho da fonte, margens e cores ao vivo pelo botão "Ajustes", ou usar um controle Bluetooth e atalhos de teclado.

[ÊNFASE]

Agora é com você: edite este texto ou crie seu próximo roteiro e comece a gravar!`
    },
    {
      id: 'reels-sample',
      title: 'Exemplo Reels — 3 Segredos para Gravar Melhor',
      folder: 'Reels / Shorts',
      updatedAt: Date.now() - 60000,
      content: `Você trava toda vez que liga a câmera para gravar um vídeo? [PAUSA]

Hoje vou te mostrar 3 truques simples que mudam completamente a sua naturalidade diante da lente.

[OLHE PARA A LENTE]

Primeiro: aproxime o texto do teleprompter o máximo possível da câmera. Quanto menor o movimento dos seus olhos, mais autêntica parece a sua fala.

Segundo: escreva exatamente do jeito que você fala no dia a dia. Frases curtas funcionam muito melhor do que parágrafos longos. [RESPIRA]

Terceiro: faça pequenas pausas entre uma ideia e outra. O silêncio dá ritmo e autoridade para a sua mensagem.

[SORRIA]

Gostou dessas dicas? Salve este vídeo para consultar na sua próxima gravação e me siga para mais conteúdos práticos!`
    }
  ];

  /* ========================================================================
     ESTADO DA APLICAÇÃO
  ======================================================================== */
  const state = {
    scripts: [],
    activeScriptId: null,
    activeFolder: 'Todos',
    searchQuery: '',
    settings: { ...DEFAULT_SETTINGS },

    // Estado do Prompter
    inPrompter: false,
    mode: 'prompter', // 'prompter' | 'camera'
    isPlaying: false,
    isCountingDown: false,
    countdownTimerId: null,
    rafId: null,
    lastFrameTime: 0,
    scrollPos: 0,
    elapsedSeconds: 0,
    slides: [],
    currentSlideIndex: 0,
    userDraggingScroll: false,
    hudDimTimer: null,

    // Câmera & Gravação
    mediaStream: null,
    mediaRecorder: null,
    recordedChunks: [],
    recordedBlobUrl: null,
    isRecording: false,
    recStartTime: 0,
    recIntervalId: null,

    // Controle por Voz
    voiceAudioCtx: null,
    voiceAnalyser: null,
    voiceStream: null,
    voiceDataArray: null,
    voiceSpeaking: false,
    voiceLastSpokeAt: 0,

    // Wake Lock & PWA
    wakeLock: null,
    deferredInstallPrompt: null,
    saveDebounceId: null
  };

  /* ========================================================================
     REFERÊNCIAS DOM
  ======================================================================== */
  const $ = (id) => document.getElementById(id);

  const dom = {
    // Studio
    studioView: $('studioView'),
    scriptSidebar: $('scriptSidebar'),
    sidebarBackdrop: $('sidebarBackdrop'),
    toggleSidebarBtn: $('toggleSidebarBtn'),
    installAppBtn: $('installAppBtn'),
    openHelpBtn: $('openHelpBtn'),
    launchPrompterTopBtn: $('launchPrompterTopBtn'),
    launchCameraTopBtn: $('launchCameraTopBtn'),
    newScriptBtn: $('newScriptBtn'),
    openGeneratorBtn: $('openGeneratorBtn'),
    searchScriptsInput: $('searchScriptsInput'),
    folderChips: $('folderChips'),
    scriptList: $('scriptList'),
    importFileBtn: $('importFileBtn'),
    importFileInput: $('importFileInput'),
    backupJsonBtn: $('backupJsonBtn'),
    scriptTitleInput: $('scriptTitleInput'),
    scriptFolderSelect: $('scriptFolderSelect'),
    duplicateScriptBtn: $('duplicateScriptBtn'),
    exportTxtBtn: $('exportTxtBtn'),
    deleteScriptBtn: $('deleteScriptBtn'),
    scriptContentInput: $('scriptContentInput'),
    saveIndicator: $('saveIndicator'),
    statWords: $('statWords'),
    statDuration: $('statDuration'),
    statChars: $('statChars'),
    statSlides: $('statSlides'),
    statSlidesWrap: $('statSlidesWrap'),
    statSlidesDivider: $('statSlidesDivider'),
    insertSlideCueBtn: $('insertSlideCueBtn'),
    launchPrompterBtn: $('launchPrompterBtn'),
    launchCameraBtn: $('launchCameraBtn'),

    // Prompter
    prompterView: $('prompterView'),
    prompterProgressBar: $('prompterProgressBar'),
    cameraLayer: $('cameraLayer'),
    cameraVideo: $('cameraVideo'),
    frameGuide: $('frameGuide'),
    frameGuideLabel: $('frameGuideLabel'),
    cameraStatusNotice: $('cameraStatusNotice'),
    cameraNoticeText: $('cameraNoticeText'),
    retryCameraBtn: $('retryCameraBtn'),
    prompterStage: $('prompterStage'),
    floatingHandle: $('floatingHandle'),
    snapTopBtn: $('snapTopBtn'),
    floatingResize: $('floatingResize'),
    eyeGuide: $('eyeGuide'),
    focusMaskTop: $('focusMaskTop'),
    focusMaskBottom: $('focusMaskBottom'),
    prompterViewport: $('prompterViewport'),
    prompterContent: $('prompterContent'),
    countdownOverlay: $('countdownOverlay'),
    countdownNumber: $('countdownNumber'),

    // HUD
    exitPrompterBtn: $('exitPrompterBtn'),
    modePrompterBtn: $('modePrompterBtn'),
    modeCameraBtn: $('modeCameraBtn'),
    timerDisplay: $('timerDisplay'),
    recBadge: $('recBadge'),
    recTimer: $('recTimer'),
    elapsedTime: $('elapsedTime'),
    remainingTime: $('remainingTime'),
    quickMirrorHBtn: $('quickMirrorHBtn'),
    quickVoiceBtn: $('quickVoiceBtn'),
    fullscreenBtn: $('fullscreenBtn'),
    toggleSettingsBtn: $('toggleSettingsBtn'),
    restartBtn: $('restartBtn'),
    slideNavControl: $('slideNavControl'),
    prevSlideBtn: $('prevSlideBtn'),
    slidePickerBtn: $('slidePickerBtn'),
    slideIndicatorLabel: $('slideIndicatorLabel'),
    nextSlideBtn: $('nextSlideBtn'),
    slideListPopover: $('slideListPopover'),
    closeSlidePopoverBtn: $('closeSlidePopoverBtn'),
    slideListItems: $('slideListItems'),
    flipCameraBtn: $('flipCameraBtn'),
    cycleRatioBtn: $('cycleRatioBtn'),
    ratioBtnLabel: $('ratioBtnLabel'),
    playPauseBtn: $('playPauseBtn'),
    playIcon: $('playIcon'),
    pauseIcon: $('pauseIcon'),
    recordBtn: $('recordBtn'),
    speedDownBtn: $('speedDownBtn'),
    speedUpBtn: $('speedUpBtn'),
    speedSlider: $('speedSlider'),
    speedValueLabel: $('speedValueLabel'),
    fontDownBtn: $('fontDownBtn'),
    fontUpBtn: $('fontUpBtn'),
    voiceMeterBar: $('voiceMeterBar'),
    voiceStatusDot: $('voiceStatusDot'),
    voiceStatusText: $('voiceStatusText'),
    voiceLevelFill: $('voiceLevelFill'),

    // Drawer Settings
    settingsDrawer: $('settingsDrawer'),
    closeSettingsBtn: $('closeSettingsBtn'),
    fontSizeSlider: $('fontSizeSlider'),
    fontSizeVal: $('fontSizeVal'),
    lineHeightSlider: $('lineHeightSlider'),
    lineHeightVal: $('lineHeightVal'),
    marginSlider: $('marginSlider'),
    marginVal: $('marginVal'),
    fontFamilySelect: $('fontFamilySelect'),
    fgColorPicker: $('fgColorPicker'),
    bgColorPicker: $('bgColorPicker'),
    overlayOpacitySlider: $('overlayOpacitySlider'),
    overlayOpacityVal: $('overlayOpacityVal'),
    mirrorHToggle: $('mirrorHToggle'),
    mirrorVToggle: $('mirrorVToggle'),
    mirrorCamToggle: $('mirrorCamToggle'),
    eyeGuideToggle: $('eyeGuideToggle'),
    focusMaskToggle: $('focusMaskToggle'),
    eyePosSlider: $('eyePosSlider'),
    eyePosVal: $('eyePosVal'),
    countdownSeg: $('countdownSeg'),
    voiceScrollToggle: $('voiceScrollToggle'),
    voiceThresholdSlider: $('voiceThresholdSlider'),
    voiceThresholdVal: $('voiceThresholdVal'),
    resetSettingsBtn: $('resetSettingsBtn'),

    // Modals & Toast
    generatorModal: $('generatorModal'),
    genTopicInput: $('genTopicInput'),
    genFormatSelect: $('genFormatSelect'),
    genToneSelect: $('genToneSelect'),
    genCtaInput: $('genCtaInput'),
    confirmGenerateBtn: $('confirmGenerateBtn'),
    recordingModal: $('recordingModal'),
    recordedPreviewVideo: $('recordedPreviewVideo'),
    recordedFileMeta: $('recordedFileMeta'),
    discardRecordingBtn: $('discardRecordingBtn'),
    downloadRecordingLink: $('downloadRecordingLink'),
    helpModal: $('helpModal'),
    toast: $('toast')
  };

  /* ========================================================================
     UTILITÁRIOS
  ======================================================================== */
  let toastTimeout = null;
  function showToast(msg) {
    dom.toast.textContent = msg;
    dom.toast.classList.remove('hidden');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => dom.toast.classList.add('hidden'), 2600);
  }

  function formatTime(totalSeconds) {
    const s = Math.max(0, Math.round(totalSeconds));
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function countWords(text) {
    const cleaned = (text || '').replace(/\[[^\]]+\]/g, ' ').trim();
    if (!cleaned) return 0;
    return cleaned.split(/\s+/).length;
  }

  function estimateReadingSeconds(wordCount) {
    // Base ~135 palavras/min em velocidade 3.0, escalado suavemente pela velocidade
    const wpm = Math.max(60, Math.min(260, 95 + state.settings.speed * 15));
    return (wordCount / wpm) * 60;
  }

  function hexToRgba(hex, alphaPercent) {
    const clean = (hex || '#000000').replace('#', '');
    const bigint = parseInt(clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean, 16);
    const r = (bigint >> 16) & 255;
    const g = (bigint >> 8) & 255;
    const b = bigint & 255;
    return `rgba(${r}, ${g}, ${b}, ${(alphaPercent / 100).toFixed(2)})`;
  }

  function escapeHtml(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function generateId() {
    return 'scr_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  /* ========================================================================
     PERSISTÊNCIA
  ======================================================================== */
  function loadState() {
    try {
      const savedScripts = localStorage.getItem(STORAGE_SCRIPTS_KEY);
      if (savedScripts) {
        const parsed = JSON.parse(savedScripts);
        if (Array.isArray(parsed) && parsed.length > 0) {
          state.scripts = parsed;
        }
      }
    } catch (_) { /* ignora erro de parse */ }

    if (state.scripts.length === 0) {
      state.scripts = DEFAULT_SCRIPTS.map(s => ({ ...s }));
    }

    try {
      const savedSettings = localStorage.getItem(STORAGE_SETTINGS_KEY);
      if (savedSettings) {
        const parsed = JSON.parse(savedSettings);
        state.settings = {
          ...DEFAULT_SETTINGS,
          ...parsed,
          floatingBox: { ...DEFAULT_SETTINGS.floatingBox, ...(parsed.floatingBox || {}) }
        };
      }
    } catch (_) { /* ignora */ }

    state.activeScriptId = state.scripts[0].id;
  }

  function persistScripts() {
    try {
      localStorage.setItem(STORAGE_SCRIPTS_KEY, JSON.stringify(state.scripts));
    } catch (_) {
      showToast('Aviso: espaço local quase cheio.');
    }
  }

  function persistSettings() {
    try {
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(state.settings));
    } catch (_) { /* ignora */ }
  }

  function getActiveScript() {
    return state.scripts.find(s => s.id === state.activeScriptId) || state.scripts[0];
  }

  /* ========================================================================
     ESTÚDIO & BIBLIOTECA DE ROTEIROS
  ======================================================================== */
  function renderScriptList() {
    const q = state.searchQuery.trim().toLowerCase();
    const filtered = state.scripts
      .filter(s => state.activeFolder === 'Todos' || s.folder === state.activeFolder)
      .filter(s => !q || s.title.toLowerCase().includes(q) || s.content.toLowerCase().includes(q))
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

    dom.scriptList.innerHTML = '';

    if (filtered.length === 0) {
      const empty = document.createElement('div');
      empty.style.cssText = 'padding: 28px 14px; text-align: center; color: var(--text-muted); font-size: 0.9rem;';
      empty.textContent = 'Nenhum roteiro encontrado nesta pasta.';
      dom.scriptList.appendChild(empty);
      return;
    }

    filtered.forEach(script => {
      const words = countWords(script.content);
      const dur = formatTime(estimateReadingSeconds(words));
      const card = document.createElement('button');
      card.className = 'script-card' + (script.id === state.activeScriptId ? ' active' : '');
      card.type = 'button';
      card.innerHTML = `
        <div class="script-card-title">${escapeHtml(script.title || 'Sem título')}</div>
        <div class="script-card-preview">${escapeHtml((script.content || 'Roteiro vazio...').slice(0, 110))}</div>
        <div class="script-card-meta">
          <span class="folder-tag">${escapeHtml(script.folder || 'YouTube')}</span>
          <span>${words} pal. · ${dur}</span>
        </div>
      `;
      card.addEventListener('click', () => {
        selectScript(script.id);
        closeSidebar();
      });
      dom.scriptList.appendChild(card);
    });
  }

  function selectScript(id) {
    state.activeScriptId = id;
    const script = getActiveScript();
    if (!script) return;
    dom.scriptTitleInput.value = script.title || '';
    dom.scriptFolderSelect.value = script.folder || 'YouTube';
    dom.scriptContentInput.value = script.content || '';
    updateEditorStats();
    renderScriptList();
  }

  function isSlideMarkerLine(line) {
    const trimmed = (line || '').trim();
    if (!trimmed) return null;
    // Reconhece [SLIDE 1], [SLIDE 2: Título], [CAPÍTULO 1], [PARTE 1], [S1] ou ## Título
    const bracketMatch = trimmed.match(/^\[((?:slide|cap[ií]tulo|parte|se[çc][ãa]o|bloco|cena|s)\s*\d*[^\]]*)\]$/i);
    if (bracketMatch) return bracketMatch[1].trim();
    const headingMatch = trimmed.match(/^#{1,3}\s+(.+)$/);
    if (headingMatch) return headingMatch[1].trim();
    return null;
  }

  function countSlideMarkers(text) {
    return (text || '').split(/\r?\n/).filter(l => isSlideMarkerLine(l) !== null).length;
  }

  function getNextSlideNumber(text) {
    const matches = (text || '').matchAll(/\[(?:slide|s)\s*(\d+)/gi);
    let maxNum = 0;
    for (const m of matches) {
      const n = parseInt(m[1], 10);
      if (n > maxNum) maxNum = n;
    }
    return maxNum > 0 ? maxNum + 1 : countSlideMarkers(text) + 1;
  }

  function updateEditorStats() {
    const text = dom.scriptContentInput.value;
    const words = countWords(text);
    const slidesCount = countSlideMarkers(text);
    dom.statWords.textContent = words;
    dom.statChars.textContent = text.length;
    dom.statDuration.textContent = formatTime(estimateReadingSeconds(words));
    dom.statSlides.textContent = slidesCount;
    dom.statSlidesWrap.classList.toggle('hidden', slidesCount === 0);
    dom.statSlidesDivider.classList.toggle('hidden', slidesCount === 0);
  }

  function scheduleScriptSave() {
    const script = getActiveScript();
    if (!script) return;
    script.title = dom.scriptTitleInput.value;
    script.folder = dom.scriptFolderSelect.value;
    script.content = dom.scriptContentInput.value;
    script.updatedAt = Date.now();
    updateEditorStats();
    dom.saveIndicator.textContent = 'Salvando...';

    clearTimeout(state.saveDebounceId);
    state.saveDebounceId = setTimeout(() => {
      persistScripts();
      renderScriptList();
      dom.saveIndicator.textContent = 'Salvo';
    }, 350);
  }

  function createNewScript(title = 'Novo Roteiro', folder = 'YouTube', content = '') {
    const script = {
      id: generateId(),
      title,
      folder: state.activeFolder !== 'Todos' && folder === 'YouTube' ? state.activeFolder : folder,
      content,
      updatedAt: Date.now()
    };
    state.scripts.unshift(script);
    persistScripts();
    selectScript(script.id);
    closeSidebar();
    dom.scriptTitleInput.focus();
    dom.scriptTitleInput.select();
    showToast('Novo roteiro criado');
  }

  function duplicateActiveScript() {
    const src = getActiveScript();
    if (!src) return;
    createNewScript(`${src.title || 'Roteiro'} (Cópia)`, src.folder, src.content);
  }

  function deleteActiveScript() {
    if (state.scripts.length <= 1) {
      if (!confirm('Limpar o conteúdo deste único roteiro?')) return;
      const script = getActiveScript();
      script.title = 'Novo Roteiro';
      script.content = '';
      script.updatedAt = Date.now();
      persistScripts();
      selectScript(script.id);
      showToast('Roteiro limpo');
      return;
    }
    const src = getActiveScript();
    if (!confirm(`Excluir "${src.title || 'este roteiro'}"?`)) return;
    state.scripts = state.scripts.filter(s => s.id !== src.id);
    persistScripts();
    selectScript(state.scripts[0].id);
    showToast('Roteiro excluído');
  }

  function insertCueAtCursor(cueText) {
    const el = dom.scriptContentInput;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    const before = el.value.slice(0, start);
    const after = el.value.slice(end);
    const prefix = before && !before.endsWith(' ') && !before.endsWith('\n') ? ' ' : '';
    const suffix = after && !after.startsWith(' ') && !after.startsWith('\n') ? ' ' : ' ';
    el.value = before + prefix + cueText + suffix + after;
    const newPos = (before + prefix + cueText + suffix).length;
    el.focus();
    el.setSelectionRange(newPos, newPos);
    scheduleScriptSave();
  }

  function openSidebar() {
    dom.scriptSidebar.classList.add('open');
    dom.sidebarBackdrop.classList.remove('hidden');
  }

  function closeSidebar() {
    dom.scriptSidebar.classList.remove('open');
    dom.sidebarBackdrop.classList.add('hidden');
  }

  /* ========================================================================
     GERADOR DE ESTRUTURA DE ROTEIROS (TEMPLATES PROFISSIONAIS)
  ======================================================================== */
  function buildTemplateScript(topic, format, tone, cta) {
    const cleanTopic = topic.trim() || 'como melhorar seus resultados na prática';
    const cleanCta = cta.trim() || 'Salve este vídeo e me siga para mais conteúdos como este!';
    const introTone = {
      conversacional: 'Oi! Vamos conversar rapidinho sobre',
      didatico: 'Neste vídeo, você vai aprender de forma direta e prática',
      energetico: 'Presta muita atenção nisso, porque hoje vamos direto ao ponto sobre'
    }[tone] || 'Hoje vamos falar sobre';

    if (format === 'reels') {
      return {
        folder: 'Reels / Shorts',
        content: `Você ainda comete esse erro quando o assunto é ${cleanTopic}? [PAUSA]

${introTone} ${cleanTopic}, em menos de um minuto. [OLHE PARA A LENTE]

Ponto 1: comece pelo básico bem feito. Muita gente tenta complicar antes de dominar o essencial. [RESPIRA]

Ponto 2: aplique uma mudança de cada vez e meça o resultado logo na primeira tentativa.

Ponto 3: crie consistência. É o ajuste constante que traz resultado de verdade. [SORRIA]

[ÊNFASE]

${cleanCta}`
      };
    }

    if (format === 'aula') {
      return {
        folder: 'Aulas',
        content: `Seja muito bem-vindo a esta aula! [SORRIA]

Hoje o nosso objetivo é claro: dominar ${cleanTopic} passo a passo, sem enrolação. [PAUSA]

Antes de começar, vale entender por que isso importa: quando você aplica este método corretamente, ganha tempo, clareza e previsibilidade.

[OLHE PARA A LENTE]

Vamos ao Passo 1 — Preparação:
Organize os elementos principais antes de executar. Isso evita retrabalho lá na frente. [RESPIRA]

Passo 2 — Execução prática:
Aplique o conceito principal observando cada detalhe. Se precisar, pause e revise este ponto.

Passo 3 — Verificação e ajuste:
Revise o resultado final e identifique o que pode ficar ainda melhor na próxima rodada. [PAUSA]

Para recapitular o que vimos hoje sobre ${cleanTopic}: preparação, prática guiada e revisão constante.

[SORRIA]

${cleanCta}`
      };
    }

    if (format === 'pitch') {
      return {
        folder: 'Apresentações',
        content: `Imagine resolver o principal gargalo de ${cleanTopic} de forma simples e rápida. [PAUSA]

Muitas pessoas e empresas perdem tempo e dinheiro tentando improvisar soluções que não escalam. [OLHE PARA A LENTE]

Foi exatamente por isso que criamos uma abordagem focada em resultado real: simples de implementar, clara de acompanhar e pensada para a sua rotina.

[ÊNFASE]

Na prática, você reduz esforço manual, ganha qualidade desde o primeiro dia e tem controle total do processo. [RESPIRA]

Se você quer dar o próximo passo com segurança em ${cleanTopic}, esta é a hora.

[SORRIA]

${cleanCta}`
      };
    }

    // YouTube padrão
    return {
      folder: 'YouTube',
      content: `${introTone} ${cleanTopic}. [SORRIA]

Se você já tentou resolver isso antes e sentiu que faltava um caminho claro, fica comigo até o final porque eu organizei tudo em 3 blocos fáceis de aplicar. [PAUSA]

Primeiro, vamos alinhar o contexto. [OLHE PARA A LENTE]
A maioria das dificuldades com ${cleanTopic} acontece não por falta de esforço, mas por falta de método.

Agora, vamos para o que realmente funciona na prática: [RESPIRA]

1. Clareza de objetivo: defina exatamente o resultado que você quer alcançar antes de começar.
2. Execução enxuta: foque nas poucas ações que trazem a maior parte do impacto.
3. Revisão inteligente: observe o que funcionou e ajuste o ritmo continuamente. [PAUSA]

[ÊNFASE]

Resumo rápido: quando você combina clareza, prática simples e constância, dominar ${cleanTopic} deixa de ser difícil e passa a ser natural.

[SORRIA]

${cleanCta}`
    };
  }

  /* ========================================================================
     MOTOR DO TELEPROMPTER
  ======================================================================== */
  function renderPrompterText() {
    const script = getActiveScript();
    const raw = (script && script.content ? script.content : '').trim();
    state.slides = [];
    state.currentSlideIndex = 0;

    if (!raw) {
      dom.prompterContent.innerHTML = '<p class="prompter-paragraph" style="opacity:0.5">Seu roteiro está vazio. Volte ao editor para escrever ou colar o texto.</p>';
      renderSlideNavUI();
      return;
    }

    const lines = raw.split(/\r?\n/);
    const chunks = [];
    let currentParagraph = [];
    let slideCounter = 0;

    const flushParagraph = () => {
      if (currentParagraph.length === 0) return;
      const joined = currentParagraph.join('\n').trim();
      if (joined) {
        const safe = escapeHtml(joined)
          .replace(/\n/g, '<br>')
          .replace(/\[([^\]]+)\]/g, '<span class="cue-tag">[$1]</span>');
        chunks.push(`<p class="prompter-paragraph">${safe}</p>`);
      }
      currentParagraph = [];
    };

    lines.forEach(line => {
      const slideLabel = isSlideMarkerLine(line);
      if (slideLabel !== null) {
        flushParagraph();
        chunks.push(`<div class="slide-marker" data-slide-index="${slideCounter}">${escapeHtml(slideLabel)}</div>`);
        slideCounter += 1;
      } else if (line.trim() === '') {
        flushParagraph();
      } else {
        currentParagraph.push(line);
      }
    });
    flushParagraph();

    dom.prompterContent.innerHTML = chunks.join('');

    const markerEls = dom.prompterContent.querySelectorAll('.slide-marker');
    state.slides = Array.from(markerEls).map((el, idx) => ({
      index: idx,
      label: el.textContent.trim(),
      el
    }));

    renderSlideNavUI();
  }

  function renderSlideNavUI() {
    const total = state.slides.length;
    dom.slideNavControl.classList.toggle('hidden', total === 0);
    dom.slideListPopover.classList.add('hidden');

    if (total === 0) return;

    dom.slideListItems.innerHTML = '';
    state.slides.forEach((slide, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'slide-popover-item' + (idx === state.currentSlideIndex ? ' active' : '');
      btn.innerHTML = `<span>${escapeHtml(slide.label)}</span><span style="opacity:0.6;font-size:0.78rem;">#${idx + 1}</span>`;
      btn.addEventListener('click', () => {
        jumpToSlide(idx);
        dom.slideListPopover.classList.add('hidden');
      });
      dom.slideListItems.appendChild(btn);
    });

    updateActiveSlideIndicator();
  }

  function updateActiveSlideIndicator() {
    const total = state.slides.length;
    if (total === 0) return;

    const vp = dom.prompterViewport;
    const eyeOffset = vp.clientHeight * (state.settings.eyePos / 100);
    const referenceY = vp.scrollTop + eyeOffset + 24;

    let activeIdx = 0;
    for (let i = 0; i < total; i++) {
      if (state.slides[i].el.offsetTop <= referenceY) {
        activeIdx = i;
      } else {
        break;
      }
    }

    state.currentSlideIndex = activeIdx;
    dom.slideIndicatorLabel.textContent = `Slide ${activeIdx + 1}/${total}`;

    state.slides.forEach((s, idx) => {
      s.el.classList.toggle('active-slide', idx === activeIdx);
    });

    const items = dom.slideListItems.querySelectorAll('.slide-popover-item');
    items.forEach((item, idx) => {
      item.classList.toggle('active', idx === activeIdx);
    });
  }

  function jumpToSlide(targetIdx) {
    const total = state.slides.length;
    if (total === 0) return;

    const clamped = Math.max(0, Math.min(total - 1, targetIdx));
    const slide = state.slides[clamped];
    const vp = dom.prompterViewport;
    const eyeOffset = vp.clientHeight * (state.settings.eyePos / 100);
    const maxScroll = Math.max(0, vp.scrollHeight - vp.clientHeight);
    const targetTop = Math.max(0, Math.min(maxScroll, slide.el.offsetTop - eyeOffset + 12));

    state.scrollPos = targetTop;
    vp.scrollTop = targetTop;
    state.currentSlideIndex = clamped;
    updateProgressAndRemaining();
    showToast(`${slide.label} (${clamped + 1}/${total})`);
  }

  function applySettingsToUI() {
    const s = state.settings;

    // Tipografia e layout do palco
    const fontMap = {
      sans: 'var(--font-ui)',
      mono: 'var(--font-mono)',
      serif: 'var(--font-serif)'
    };

    dom.prompterContent.style.fontSize = `${s.fontSize}px`;
    dom.prompterContent.style.lineHeight = s.lineHeight;
    dom.prompterContent.style.paddingLeft = `${s.margin}%`;
    dom.prompterContent.style.paddingRight = `${s.margin}%`;
    dom.prompterContent.style.fontFamily = fontMap[s.fontFamily] || fontMap.sans;
    dom.prompterContent.style.textAlign = s.align;
    dom.prompterContent.style.paddingTop = `${s.eyePos}%`;

    // Cores e opacidade
    dom.prompterStage.style.color = s.fgColor;
    if (state.mode === 'camera') {
      dom.prompterStage.style.background = hexToRgba(s.bgColor, s.overlayOpacity);
    } else {
      dom.prompterStage.style.background = s.bgColor;
    }

    // Espelhamento
    dom.prompterContent.classList.toggle('mirror-h', s.mirrorH);
    dom.prompterContent.classList.toggle('mirror-v', s.mirrorV);
    dom.quickMirrorHBtn.classList.toggle('active', s.mirrorH);
    dom.cameraVideo.classList.toggle('mirrored', s.mirrorCam && s.facingMode === 'user');

    // Guia de leitura e máscara de foco
    dom.eyeGuide.classList.toggle('hidden', !s.eyeGuide);
    dom.eyeGuide.style.top = `${s.eyePos}%`;
    dom.focusMaskTop.classList.toggle('hidden', !s.focusMask);
    dom.focusMaskBottom.classList.toggle('hidden', !s.focusMask);
    if (s.focusMask) {
      const bandHalf = Math.max(8, Math.min(18, (s.fontSize * s.lineHeight) / 10));
      dom.focusMaskTop.style.height = `${Math.max(0, s.eyePos - bandHalf)}%`;
      dom.focusMaskBottom.style.height = `${Math.max(0, 100 - (s.eyePos + bandHalf))}%`;
    }

    // Sincronizar controles do HUD e Drawer
    dom.speedSlider.value = s.speed;
    dom.speedValueLabel.textContent = Number(s.speed).toFixed(1);
    dom.fontSizeSlider.value = s.fontSize;
    dom.fontSizeVal.textContent = `${s.fontSize}px`;
    dom.lineHeightSlider.value = s.lineHeight;
    dom.lineHeightVal.textContent = Number(s.lineHeight).toFixed(2);
    dom.marginSlider.value = s.margin;
    dom.marginVal.textContent = `${s.margin}%`;
    dom.fontFamilySelect.value = s.fontFamily;
    dom.fgColorPicker.value = s.fgColor;
    dom.bgColorPicker.value = s.bgColor;
    dom.overlayOpacitySlider.value = s.overlayOpacity;
    dom.overlayOpacityVal.textContent = `${s.overlayOpacity}%`;
    dom.mirrorHToggle.checked = s.mirrorH;
    dom.mirrorVToggle.checked = s.mirrorV;
    dom.mirrorCamToggle.checked = s.mirrorCam;
    dom.eyeGuideToggle.checked = s.eyeGuide;
    dom.focusMaskToggle.checked = s.focusMask;
    dom.eyePosSlider.value = s.eyePos;
    dom.eyePosVal.textContent = `${s.eyePos}%`;
    dom.voiceScrollToggle.checked = s.voiceScroll;
    dom.quickVoiceBtn.classList.toggle('active', s.voiceScroll);
    dom.voiceMeterBar.classList.toggle('hidden', !s.voiceScroll);
    dom.voiceThresholdSlider.value = s.voiceThreshold;
    dom.voiceThresholdVal.textContent = s.voiceThreshold <= 14 ? 'Alta' : s.voiceThreshold <= 26 ? 'Média' : 'Baixa';

    // Segmentos
    document.querySelectorAll('[data-align]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.align === s.align);
    });
    dom.countdownSeg.querySelectorAll('[data-cd]').forEach(btn => {
      btn.classList.toggle('active', Number(btn.dataset.cd) === Number(s.countdown));
    });
    document.querySelectorAll('.theme-swatch').forEach(sw => {
      const match = sw.dataset.bg.toLowerCase() === s.bgColor.toLowerCase()
        && sw.dataset.fg.toLowerCase() === s.fgColor.toLowerCase();
      sw.classList.toggle('active', match);
    });

    updateAspectGuide();
    updateProgressAndRemaining();
    updateEditorStats();
  }

  function openPrompter(targetMode = 'prompter') {
    state.inPrompter = true;
    renderPrompterText();
    dom.prompterView.classList.remove('hidden');
    dom.prompterView.setAttribute('aria-hidden', 'false');
    dom.studioView.classList.add('hidden');

    setPrompterMode(targetMode);
    resetScrollPosition();
    requestWakeLock();

    if (state.settings.voiceScroll) {
      startVoiceDetection();
    }
  }

  function closePrompter() {
    cancelCountdown();
    stopPlaying();
    if (state.isRecording) {
      stopRecording();
    }
    stopCamera();
    stopVoiceDetection();
    releaseWakeLock();

    dom.settingsDrawer.classList.add('hidden');
    dom.prompterView.classList.add('hidden');
    dom.prompterView.setAttribute('aria-hidden', 'true');
    dom.studioView.classList.remove('hidden');
    state.inPrompter = false;
  }

  function setPrompterMode(mode) {
    state.mode = mode;
    const isCam = mode === 'camera';

    dom.modePrompterBtn.classList.toggle('active', !isCam);
    dom.modeCameraBtn.classList.toggle('active', isCam);
    dom.cameraLayer.classList.toggle('hidden', !isCam);
    dom.floatingHandle.classList.toggle('hidden', !isCam);
    dom.floatingResize.classList.toggle('hidden', !isCam);
    dom.prompterStage.classList.toggle('floating', isCam);

    document.querySelectorAll('.camera-only').forEach(el => {
      el.classList.toggle('hidden', !isCam);
    });

    if (isCam) {
      applyFloatingBoxLayout();
      startCamera();
    } else {
      dom.prompterStage.style.left = '';
      dom.prompterStage.style.top = '';
      dom.prompterStage.style.width = '';
      dom.prompterStage.style.height = '';
      if (state.isRecording) stopRecording();
      stopCamera();
    }

    applySettingsToUI();
  }

  function resetScrollPosition() {
    state.scrollPos = 0;
    state.elapsedSeconds = 0;
    dom.prompterViewport.scrollTop = 0;
    dom.elapsedTime.textContent = '00:00';
    updateProgressAndRemaining();
  }

  function getPixelsPerSecond() {
    // Velocidade confortável e linear para tablet: 0.5 -> ~17px/s, 3.0 -> ~102px/s, 10.0 -> ~340px/s
    return state.settings.speed * 34;
  }

  function updateProgressAndRemaining() {
    const vp = dom.prompterViewport;
    const maxScroll = Math.max(1, vp.scrollHeight - vp.clientHeight);
    const current = Math.min(maxScroll, Math.max(0, vp.scrollTop));
    const pct = (current / maxScroll) * 100;
    dom.prompterProgressBar.style.width = `${pct.toFixed(1)}%`;

    const remainingPx = Math.max(0, maxScroll - current);
    const remainingSecs = remainingPx / getPixelsPerSecond();
    dom.remainingTime.textContent = formatTime(remainingSecs);
    updateActiveSlideIndicator();
  }

  function scrollLoop(timestamp) {
    if (!state.isPlaying) return;

    if (!state.lastFrameTime) {
      state.lastFrameTime = timestamp;
    }
    const dt = Math.min(0.1, (timestamp - state.lastFrameTime) / 1000);
    state.lastFrameTime = timestamp;

    // Se controle por voz estiver ativo, só avança enquanto estiver falando
    const canAdvance = !state.userDraggingScroll && (!state.settings.voiceScroll || state.voiceSpeaking);

    state.elapsedSeconds += dt;
    dom.elapsedTime.textContent = formatTime(state.elapsedSeconds);

    if (canAdvance) {
      const vp = dom.prompterViewport;
      const maxScroll = Math.max(0, vp.scrollHeight - vp.clientHeight);
      state.scrollPos += getPixelsPerSecond() * dt;

      if (state.scrollPos >= maxScroll) {
        state.scrollPos = maxScroll;
        vp.scrollTop = maxScroll;
        updateProgressAndRemaining();
        stopPlaying();
        showToast('Fim do roteiro');
        return;
      }
      vp.scrollTop = state.scrollPos;
      updateProgressAndRemaining();
    }

    state.rafId = requestAnimationFrame(scrollLoop);
  }

  function startPlayingNow() {
    if (state.isPlaying) return;
    const vp = dom.prompterViewport;
    const maxScroll = Math.max(0, vp.scrollHeight - vp.clientHeight);
    if (vp.scrollTop >= maxScroll - 4) {
      resetScrollPosition();
    }
    state.scrollPos = vp.scrollTop;
    state.isPlaying = true;
    state.lastFrameTime = 0;
    dom.playPauseBtn.classList.add('playing');
    dom.playIcon.classList.add('hidden');
    dom.pauseIcon.classList.remove('hidden');
    scheduleHudDim();
    state.rafId = requestAnimationFrame(scrollLoop);
  }

  function stopPlaying() {
    state.isPlaying = false;
    if (state.rafId) {
      cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }
    dom.playPauseBtn.classList.remove('playing');
    dom.playIcon.classList.remove('hidden');
    dom.pauseIcon.classList.add('hidden');
    clearHudDim();
  }

  function runCountdown(seconds, onComplete) {
    cancelCountdown();
    if (!seconds || seconds <= 0) {
      onComplete();
      return;
    }
    state.isCountingDown = true;
    let remaining = seconds;
    dom.countdownOverlay.classList.remove('hidden');

    const tick = () => {
      if (remaining <= 0) {
        dom.countdownOverlay.classList.add('hidden');
        state.isCountingDown = false;
        onComplete();
        return;
      }
      dom.countdownNumber.textContent = remaining;
      dom.countdownNumber.style.animation = 'none';
      void dom.countdownNumber.offsetWidth;
      dom.countdownNumber.style.animation = '';

      remaining -= 1;
      state.countdownTimerId = setTimeout(tick, 1000);
    };
    tick();
  }

  function cancelCountdown() {
    if (state.countdownTimerId) {
      clearTimeout(state.countdownTimerId);
      state.countdownTimerId = null;
    }
    state.isCountingDown = false;
    dom.countdownOverlay.classList.add('hidden');
  }

  function togglePlayPause() {
    if (state.isCountingDown) {
      cancelCountdown();
      return;
    }
    if (state.isPlaying) {
      stopPlaying();
    } else {
      // Só faz countdown se estiver no começo do roteiro
      const nearTop = dom.prompterViewport.scrollTop < 15;
      const cd = nearTop ? state.settings.countdown : 0;
      runCountdown(cd, startPlayingNow);
    }
  }

  function scheduleHudDim() {
    clearHudDim();
    state.hudDimTimer = setTimeout(() => {
      if (state.isPlaying && dom.settingsDrawer.classList.contains('hidden')) {
        dom.prompterView.classList.add('hud-dim');
      }
    }, 2600);
  }

  function clearHudDim() {
    clearTimeout(state.hudDimTimer);
    dom.prompterView.classList.remove('hud-dim');
  }

  /* ========================================================================
     CAIXA FLUTUANTE ARRASTÁVEL E REDIMENSIONÁVEL (MODO CÂMERA)
  ======================================================================== */
  function applyFloatingBoxLayout() {
    if (state.mode !== 'camera') return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const box = state.settings.floatingBox;

    const w = Math.max(260, Math.min(vw - 24, box.w * vw));
    const h = Math.max(160, Math.min(vh - 150, box.h * vh));
    const x = Math.max(12, Math.min(vw - w - 12, box.x * vw));
    const y = Math.max(66, Math.min(vh - h - 98, box.y * vh));

    dom.prompterStage.style.left = `${x}px`;
    dom.prompterStage.style.top = `${y}px`;
    dom.prompterStage.style.width = `${w}px`;
    dom.prompterStage.style.height = `${h}px`;
  }

  function setupFloatingBoxInteractions() {
    // Arrastar pela alça superior
    let dragging = false;
    let startX = 0, startY = 0, origLeft = 0, origTop = 0;

    dom.floatingHandle.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      dragging = true;
      startX = e.clientX;
      startY = e.clientY;
      origLeft = dom.prompterStage.offsetLeft;
      origTop = dom.prompterStage.offsetTop;
      dom.floatingHandle.setPointerCapture(e.pointerId);
    });

    dom.floatingHandle.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const w = dom.prompterStage.offsetWidth;
      const h = dom.prompterStage.offsetHeight;
      const nx = Math.max(10, Math.min(vw - w - 10, origLeft + (e.clientX - startX)));
      const ny = Math.max(64, Math.min(vh - h - 92, origTop + (e.clientY - startY)));
      dom.prompterStage.style.left = `${nx}px`;
      dom.prompterStage.style.top = `${ny}px`;
      state.settings.floatingBox.x = nx / vw;
      state.settings.floatingBox.y = ny / vh;
    });

    const endDrag = () => {
      if (dragging) {
        dragging = false;
        persistSettings();
      }
    };
    dom.floatingHandle.addEventListener('pointerup', endDrag);
    dom.floatingHandle.addEventListener('pointercancel', endDrag);

    // Redimensionar pelo canto inferior direito
    let resizing = false;
    let rStartX = 0, rStartY = 0, origW = 0, origH = 0;

    dom.floatingResize.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      resizing = true;
      rStartX = e.clientX;
      rStartY = e.clientY;
      origW = dom.prompterStage.offsetWidth;
      origH = dom.prompterStage.offsetHeight;
      dom.floatingResize.setPointerCapture(e.pointerId);
    });

    dom.floatingResize.addEventListener('pointermove', (e) => {
      if (!resizing) return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const left = dom.prompterStage.offsetLeft;
      const top = dom.prompterStage.offsetTop;
      const nw = Math.max(250, Math.min(vw - left - 10, origW + (e.clientX - rStartX)));
      const nh = Math.max(150, Math.min(vh - top - 92, origH + (e.clientY - rStartY)));
      dom.prompterStage.style.width = `${nw}px`;
      dom.prompterStage.style.height = `${nh}px`;
      state.settings.floatingBox.w = nw / vw;
      state.settings.floatingBox.h = nh / vh;
    });

    const endResize = () => {
      if (resizing) {
        resizing = false;
        persistSettings();
      }
    };
    dom.floatingResize.addEventListener('pointerup', endResize);
    dom.floatingResize.addEventListener('pointercancel', endResize);

    dom.snapTopBtn.addEventListener('click', () => {
      state.settings.floatingBox = { x: 0.14, y: 0.08, w: 0.72, h: 0.34 };
      applyFloatingBoxLayout();
      persistSettings();
      showToast('Texto centralizado perto da lente superior');
    });
  }

  /* ========================================================================
     CÂMERA, ENQUADRAMENTO E GRAVAÇÃO DE VÍDEO
  ======================================================================== */
  async function startCamera() {
    stopCamera();
    dom.cameraStatusNotice.classList.add('hidden');

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      dom.cameraNoticeText.textContent = 'Câmera indisponível neste navegador ou contexto (use HTTPS ou localhost).';
      dom.cameraStatusNotice.classList.remove('hidden');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: state.settings.facingMode },
          width: { ideal: 1920 },
          height: { ideal: 1080 }
        },
        audio: true
      });
      state.mediaStream = stream;
      dom.cameraVideo.srcObject = stream;
      dom.cameraVideo.classList.toggle('mirrored', state.settings.mirrorCam && state.settings.facingMode === 'user');
    } catch (err) {
      dom.cameraNoticeText.textContent = `Não foi possível ativar a câmera (${err.name || 'permissão negada'}). Você ainda pode usar o modo Prompter normalmente.`;
      dom.cameraStatusNotice.classList.remove('hidden');
    }
  }

  function stopCamera() {
    if (state.mediaStream) {
      state.mediaStream.getTracks().forEach(t => t.stop());
      state.mediaStream = null;
    }
    dom.cameraVideo.srcObject = null;
  }

  function updateAspectGuide() {
    const ratio = state.settings.aspectRatio;
    const labels = { free: 'Livre', '9:16': '9:16', '16:9': '16:9', '1:1': '1:1' };
    dom.ratioBtnLabel.textContent = labels[ratio] || 'Livre';

    if (state.mode !== 'camera' || ratio === 'free') {
      dom.frameGuide.classList.add('hidden');
      return;
    }

    dom.frameGuide.classList.remove('hidden');
    dom.frameGuideLabel.textContent = labels[ratio];

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const target = ratio === '9:16' ? 9 / 16 : ratio === '16:9' ? 16 / 9 : 1;
    let boxW = vw * 0.92;
    let boxH = boxW / target;
    if (boxH > vh * 0.86) {
      boxH = vh * 0.86;
      boxW = boxH * target;
    }

    const box = dom.frameGuide.querySelector('.frame-guide-box');
    box.style.width = `${Math.round(boxW)}px`;
    box.style.height = `${Math.round(boxH)}px`;
  }

  function getSupportedVideoMime() {
    const candidates = [
      'video/mp4;codecs=avc1,mp4a.40.2',
      'video/mp4',
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm'
    ];
    if (typeof MediaRecorder === 'undefined') return '';
    return candidates.find(m => MediaRecorder.isTypeSupported(m)) || '';
  }

  function startRecordingNow() {
    if (!state.mediaStream) {
      showToast('Ative a câmera antes de gravar');
      return;
    }
    if (typeof MediaRecorder === 'undefined') {
      showToast('Gravação de vídeo não suportada neste navegador');
      return;
    }

    state.recordedChunks = [];
    const mimeType = getSupportedVideoMime();
    try {
      state.mediaRecorder = new MediaRecorder(state.mediaStream, mimeType ? { mimeType } : undefined);
    } catch (_) {
      state.mediaRecorder = new MediaRecorder(state.mediaStream);
    }

    state.mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) state.recordedChunks.push(e.data);
    };

    state.mediaRecorder.onstop = () => {
      if (state.recordedChunks.length === 0) return;
      const actualMime = state.mediaRecorder.mimeType || 'video/webm';
      const ext = actualMime.includes('mp4') ? 'mp4' : 'webm';
      const blob = new Blob(state.recordedChunks, { type: actualMime });

      if (state.recordedBlobUrl) URL.revokeObjectURL(state.recordedBlobUrl);
      state.recordedBlobUrl = URL.createObjectURL(blob);

      dom.recordedPreviewVideo.src = state.recordedBlobUrl;
      const script = getActiveScript();
      const safeName = (script?.title || 'tales-prompter').toLowerCase().replace(/[^a-z0-9]+/gi, '-').slice(0, 32);
      dom.downloadRecordingLink.href = state.recordedBlobUrl;
      dom.downloadRecordingLink.download = `${safeName}-${Date.now().toString().slice(-4)}.${ext}`;
      const mb = (blob.size / (1024 * 1024)).toFixed(1);
      dom.recordedFileMeta.textContent = `Formato: ${ext.toUpperCase()} · Tamanho: ${mb} MB · Duração: ${dom.recTimer.textContent}`;
      openModal('recordingModal');
    };

    state.mediaRecorder.start(400);
    state.isRecording = true;
    state.recStartTime = Date.now();
    dom.recordBtn.classList.add('recording');
    dom.recBadge.classList.remove('hidden');
    dom.recTimer.textContent = '00:00';

    clearInterval(state.recIntervalId);
    state.recIntervalId = setInterval(() => {
      const secs = Math.floor((Date.now() - state.recStartTime) / 1000);
      dom.recTimer.textContent = formatTime(secs);
    }, 500);

    // Inicia rolagem automaticamente junto com a gravação
    startPlayingNow();
  }

  function stopRecording() {
    if (!state.isRecording) return;
    state.isRecording = false;
    clearInterval(state.recIntervalId);
    dom.recordBtn.classList.remove('recording');
    dom.recBadge.classList.add('hidden');
    stopPlaying();

    if (state.mediaRecorder && state.mediaRecorder.state !== 'inactive') {
      state.mediaRecorder.stop();
    }
  }

  function toggleRecording() {
    if (state.isCountingDown) {
      cancelCountdown();
      return;
    }
    if (state.isRecording) {
      stopRecording();
    } else {
      if (!state.mediaStream) {
        showToast('Aguarde a câmera carregar ou verifique a permissão');
        return;
      }
      runCountdown(state.settings.countdown, startRecordingNow);
    }
  }

  /* ========================================================================
     ROLAGEM ATIVADA POR VOZ (DETECTOR DE FALA OFFLINE VIA MICROFONE)
  ======================================================================== */
  async function startVoiceDetection() {
    if (state.voiceAudioCtx) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showToast('Microfone não disponível neste navegador');
      state.settings.voiceScroll = false;
      applySettingsToUI();
      return;
    }

    try {
      const stream = state.mediaStream && state.mediaStream.getAudioTracks().length > 0
        ? state.mediaStream
        : await navigator.mediaDevices.getUserMedia({ audio: true });

      if (stream !== state.mediaStream) {
        state.voiceStream = stream;
      }

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      state.voiceAudioCtx = new AudioCtx();
      const source = state.voiceAudioCtx.createMediaStreamSource(stream);
      state.voiceAnalyser = state.voiceAudioCtx.createAnalyser();
      state.voiceAnalyser.fftSize = 512;
      source.connect(state.voiceAnalyser);
      state.voiceDataArray = new Uint8Array(state.voiceAnalyser.frequencyBinCount);

      pollVoiceLevel();
      showToast('Controle por voz ativado — fale para rolar');
    } catch (_) {
      showToast('Permita o microfone para usar a rolagem por voz');
      state.settings.voiceScroll = false;
      persistSettings();
      applySettingsToUI();
    }
  }

  function pollVoiceLevel() {
    if (!state.voiceAnalyser || !state.settings.voiceScroll) return;

    state.voiceAnalyser.getByteTimeDomainData(state.voiceDataArray);
    let sum = 0;
    for (let i = 0; i < state.voiceDataArray.length; i++) {
      const v = (state.voiceDataArray[i] - 128) / 128;
      sum += v * v;
    }
    const rms = Math.sqrt(sum / state.voiceDataArray.length) * 100;
    const now = performance.now();

    if (rms >= state.settings.voiceThreshold * 0.45) {
      state.voiceLastSpokeAt = now;
    }
    // Mantém rolando 550ms após última sílaba para fluidez natural entre palavras
    state.voiceSpeaking = (now - state.voiceLastSpokeAt) < 550;

    const pct = Math.min(100, rms * 3.5);
    dom.voiceLevelFill.style.width = `${pct.toFixed(0)}%`;
    dom.voiceStatusDot.classList.toggle('speaking', state.voiceSpeaking);
    dom.voiceStatusText.textContent = state.voiceSpeaking
      ? 'Ouvindo sua voz — rolando...'
      : 'Pausado — fale para continuar';

    requestAnimationFrame(pollVoiceLevel);
  }

  function stopVoiceDetection() {
    state.voiceSpeaking = false;
    if (state.voiceAudioCtx) {
      state.voiceAudioCtx.close().catch(() => {});
      state.voiceAudioCtx = null;
      state.voiceAnalyser = null;
    }
    if (state.voiceStream) {
      state.voiceStream.getTracks().forEach(t => t.stop());
      state.voiceStream = null;
    }
  }

  /* ========================================================================
     WAKE LOCK, FULLSCREEN & MODAIS
  ======================================================================== */
  async function requestWakeLock() {
    if ('wakeLock' in navigator) {
      try {
        state.wakeLock = await navigator.wakeLock.request('screen');
      } catch (_) { /* ignora se não permitido */ }
    }
  }

  function releaseWakeLock() {
    if (state.wakeLock) {
      state.wakeLock.release().catch(() => {});
      state.wakeLock = null;
    }
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {
        showToast('Tela cheia não suportada neste navegador');
      });
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  function openModal(id) {
    $(id).classList.remove('hidden');
  }

  function closeModal(id) {
    $(id).classList.add('hidden');
    if (id === 'recordingModal') {
      dom.recordedPreviewVideo.pause();
    }
  }

  /* ========================================================================
     IMPORTAÇÃO & EXPORTAÇÃO
  ======================================================================== */
  function exportCurrentTxt() {
    const script = getActiveScript();
    if (!script) return;
    const blob = new Blob([script.content || ''], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(script.title || 'roteiro').replace(/[^a-z0-9-_]+/gi, '_')}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Roteiro exportado (.txt)');
  }

  function exportAllJson() {
    const blob = new Blob([JSON.stringify(state.scripts, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tales-prompter-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup completo salvo (.json)');
  }

  function handleImportFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      if (file.name.endsWith('.json')) {
        try {
          const parsed = JSON.parse(text);
          if (Array.isArray(parsed) && parsed.length > 0 && parsed[0].content !== undefined) {
            state.scripts = parsed.map(item => ({
              id: item.id || generateId(),
              title: item.title || 'Roteiro Importado',
              folder: item.folder || 'YouTube',
              content: item.content || '',
              updatedAt: item.updatedAt || Date.now()
            }));
            persistScripts();
            selectScript(state.scripts[0].id);
            showToast(`${state.scripts.length} roteiros restaurados`);
            return;
          }
        } catch (_) {
          showToast('Arquivo JSON inválido');
          return;
        }
      }
      const title = file.name.replace(/\.(txt|md)$/i, '');
      createNewScript(title, 'YouTube', text);
      showToast(`"${title}" importado com sucesso`);
    };
    reader.readAsText(file, 'utf-8');
  }

  /* ========================================================================
     EVENTOS & ATALHOS
  ======================================================================== */
  function bindEvents() {
    // Sidebar responsiva
    dom.toggleSidebarBtn.addEventListener('click', openSidebar);
    dom.sidebarBackdrop.addEventListener('click', closeSidebar);

    // Biblioteca & Editor
    dom.newScriptBtn.addEventListener('click', () => createNewScript());
    dom.duplicateScriptBtn.addEventListener('click', duplicateActiveScript);
    dom.deleteScriptBtn.addEventListener('click', deleteActiveScript);
    dom.exportTxtBtn.addEventListener('click', exportCurrentTxt);
    dom.backupJsonBtn.addEventListener('click', exportAllJson);
    dom.importFileBtn.addEventListener('click', () => dom.importFileInput.click());
    dom.importFileInput.addEventListener('change', (e) => {
      handleImportFile(e.target.files[0]);
      e.target.value = '';
    });

    dom.searchScriptsInput.addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      renderScriptList();
    });

    dom.folderChips.addEventListener('click', (e) => {
      const chip = e.target.closest('.chip');
      if (!chip) return;
      state.activeFolder = chip.dataset.folder;
      dom.folderChips.querySelectorAll('.chip').forEach(c => c.classList.toggle('active', c === chip));
      renderScriptList();
    });

    dom.scriptTitleInput.addEventListener('input', scheduleScriptSave);
    dom.scriptFolderSelect.addEventListener('change', scheduleScriptSave);
    dom.scriptContentInput.addEventListener('input', scheduleScriptSave);

    document.querySelectorAll('.cue-pill[data-cue]').forEach(pill => {
      pill.addEventListener('click', () => insertCueAtCursor(pill.dataset.cue));
    });

    dom.insertSlideCueBtn.addEventListener('click', () => {
      const nextNum = getNextSlideNumber(dom.scriptContentInput.value);
      const el = dom.scriptContentInput;
      const start = el.selectionStart ?? el.value.length;
      const before = el.value.slice(0, start);
      const needsLeadingNewline = before.length > 0 && !before.endsWith('\n\n');
      const prefix = before.length === 0 ? '' : (before.endsWith('\n') ? '\n' : '\n\n');
      insertCueAtCursor(`${needsLeadingNewline ? prefix : ''}[SLIDE ${nextNum}]\n`);
      showToast(`[SLIDE ${nextNum}] inserido`);
    });

    // Abrir Prompter / Câmera
    dom.launchPrompterBtn.addEventListener('click', () => openPrompter('prompter'));
    dom.launchPrompterTopBtn.addEventListener('click', () => openPrompter('prompter'));
    dom.launchCameraBtn.addEventListener('click', () => openPrompter('camera'));
    dom.launchCameraTopBtn.addEventListener('click', () => openPrompter('camera'));

    // Controles do Prompter
    dom.exitPrompterBtn.addEventListener('click', closePrompter);
    dom.modePrompterBtn.addEventListener('click', () => setPrompterMode('prompter'));
    dom.modeCameraBtn.addEventListener('click', () => setPrompterMode('camera'));
    dom.playPauseBtn.addEventListener('click', togglePlayPause);
    dom.recordBtn.addEventListener('click', toggleRecording);
    dom.restartBtn.addEventListener('click', () => {
      resetScrollPosition();
      showToast('Voltou ao início');
    });
    dom.timerDisplay.addEventListener('click', () => {
      state.elapsedSeconds = 0;
      dom.elapsedTime.textContent = '00:00';
      showToast('Cronômetro zerado');
    });
    dom.prevSlideBtn.addEventListener('click', () => jumpToSlide(state.currentSlideIndex - 1));
    dom.nextSlideBtn.addEventListener('click', () => jumpToSlide(state.currentSlideIndex + 1));
    dom.slidePickerBtn.addEventListener('click', () => {
      dom.slideListPopover.classList.toggle('hidden');
      clearHudDim();
    });
    dom.closeSlidePopoverBtn.addEventListener('click', () => {
      dom.slideListPopover.classList.add('hidden');
    });
    dom.fullscreenBtn.addEventListener('click', toggleFullscreen);
    dom.retryCameraBtn.addEventListener('click', startCamera);

    // Toque na área do texto para Play/Pause (diferenciando de arraste manual)
    let tapStartY = 0;
    let tapMoved = false;
    dom.prompterViewport.addEventListener('pointerdown', (e) => {
      tapStartY = e.clientY;
      tapMoved = false;
      state.userDraggingScroll = true;
      clearHudDim();
    });
    dom.prompterViewport.addEventListener('pointermove', (e) => {
      if (Math.abs(e.clientY - tapStartY) > 10) tapMoved = true;
    });
    dom.prompterViewport.addEventListener('pointerup', () => {
      state.userDraggingScroll = false;
      state.scrollPos = dom.prompterViewport.scrollTop;
      if (!tapMoved) {
        togglePlayPause();
      } else if (state.isPlaying) {
        scheduleHudDim();
      }
    });
    dom.prompterViewport.addEventListener('pointercancel', () => {
      state.userDraggingScroll = false;
      state.scrollPos = dom.prompterViewport.scrollTop;
      if (state.isPlaying) scheduleHudDim();
    });
    dom.prompterViewport.addEventListener('scroll', () => {
      if (!state.isPlaying || state.userDraggingScroll) {
        state.scrollPos = dom.prompterViewport.scrollTop;
      }
      updateProgressAndRemaining();
    }, { passive: true });

    // Velocidade
    const setSpeed = (val) => {
      state.settings.speed = Math.max(0.5, Math.min(10, Math.round(val * 10) / 10));
      persistSettings();
      applySettingsToUI();
    };
    dom.speedSlider.addEventListener('input', (e) => setSpeed(Number(e.target.value)));
    dom.speedDownBtn.addEventListener('click', () => setSpeed(state.settings.speed - 0.3));
    dom.speedUpBtn.addEventListener('click', () => setSpeed(state.settings.speed + 0.3));

    // Fonte rápida
    const setFontSize = (val) => {
      state.settings.fontSize = Math.max(24, Math.min(116, Math.round(val)));
      persistSettings();
      applySettingsToUI();
    };
    dom.fontDownBtn.addEventListener('click', () => setFontSize(state.settings.fontSize - 4));
    dom.fontUpBtn.addEventListener('click', () => setFontSize(state.settings.fontSize + 4));

    // Câmera frontal/traseira e proporção
    dom.flipCameraBtn.addEventListener('click', () => {
      state.settings.facingMode = state.settings.facingMode === 'user' ? 'environment' : 'user';
      persistSettings();
      startCamera();
      showToast(state.settings.facingMode === 'user' ? 'Câmera frontal' : 'Câmera traseira');
    });

    const ratios = ['free', '9:16', '16:9', '1:1'];
    dom.cycleRatioBtn.addEventListener('click', () => {
      const idx = (ratios.indexOf(state.settings.aspectRatio) + 1) % ratios.length;
      state.settings.aspectRatio = ratios[idx];
      persistSettings();
      applySettingsToUI();
    });

    // Atalhos rápidos no HUD superior
    dom.quickMirrorHBtn.addEventListener('click', () => {
      state.settings.mirrorH = !state.settings.mirrorH;
      persistSettings();
      applySettingsToUI();
      showToast(state.settings.mirrorH ? 'Espelho horizontal ativado' : 'Espelho horizontal desativado');
    });

    const toggleVoice = (enabled) => {
      state.settings.voiceScroll = enabled;
      persistSettings();
      applySettingsToUI();
      if (enabled) {
        startVoiceDetection();
      } else {
        stopVoiceDetection();
        showToast('Rolagem por voz desativada');
      }
    };
    dom.quickVoiceBtn.addEventListener('click', () => toggleVoice(!state.settings.voiceScroll));
    dom.voiceScrollToggle.addEventListener('change', (e) => toggleVoice(e.target.checked));

    // Gaveta de ajustes
    dom.toggleSettingsBtn.addEventListener('click', () => {
      dom.settingsDrawer.classList.toggle('hidden');
      clearHudDim();
    });
    dom.closeSettingsBtn.addEventListener('click', () => dom.settingsDrawer.classList.add('hidden'));

    dom.fontSizeSlider.addEventListener('input', (e) => setFontSize(Number(e.target.value)));
    dom.lineHeightSlider.addEventListener('input', (e) => {
      state.settings.lineHeight = Number(e.target.value);
      persistSettings();
      applySettingsToUI();
    });
    dom.marginSlider.addEventListener('input', (e) => {
      state.settings.margin = Number(e.target.value);
      persistSettings();
      applySettingsToUI();
    });
    dom.fontFamilySelect.addEventListener('change', (e) => {
      state.settings.fontFamily = e.target.value;
      persistSettings();
      applySettingsToUI();
    });
    document.querySelectorAll('[data-align]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.settings.align = btn.dataset.align;
        persistSettings();
        applySettingsToUI();
      });
    });

    document.querySelectorAll('.theme-swatch').forEach(sw => {
      sw.addEventListener('click', () => {
        state.settings.bgColor = sw.dataset.bg;
        state.settings.fgColor = sw.dataset.fg;
        persistSettings();
        applySettingsToUI();
      });
    });
    dom.fgColorPicker.addEventListener('input', (e) => {
      state.settings.fgColor = e.target.value;
      persistSettings();
      applySettingsToUI();
    });
    dom.bgColorPicker.addEventListener('input', (e) => {
      state.settings.bgColor = e.target.value;
      persistSettings();
      applySettingsToUI();
    });
    dom.overlayOpacitySlider.addEventListener('input', (e) => {
      state.settings.overlayOpacity = Number(e.target.value);
      persistSettings();
      applySettingsToUI();
    });

    dom.mirrorHToggle.addEventListener('change', (e) => {
      state.settings.mirrorH = e.target.checked;
      persistSettings();
      applySettingsToUI();
    });
    dom.mirrorVToggle.addEventListener('change', (e) => {
      state.settings.mirrorV = e.target.checked;
      persistSettings();
      applySettingsToUI();
    });
    dom.mirrorCamToggle.addEventListener('change', (e) => {
      state.settings.mirrorCam = e.target.checked;
      persistSettings();
      applySettingsToUI();
    });
    dom.eyeGuideToggle.addEventListener('change', (e) => {
      state.settings.eyeGuide = e.target.checked;
      persistSettings();
      applySettingsToUI();
    });
    dom.focusMaskToggle.addEventListener('change', (e) => {
      state.settings.focusMask = e.target.checked;
      persistSettings();
      applySettingsToUI();
    });
    dom.eyePosSlider.addEventListener('input', (e) => {
      state.settings.eyePos = Number(e.target.value);
      persistSettings();
      applySettingsToUI();
    });
    dom.countdownSeg.querySelectorAll('[data-cd]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.settings.countdown = Number(btn.dataset.cd);
        persistSettings();
        applySettingsToUI();
      });
    });
    dom.voiceThresholdSlider.addEventListener('input', (e) => {
      state.settings.voiceThreshold = Number(e.target.value);
      persistSettings();
      applySettingsToUI();
    });

    dom.resetSettingsBtn.addEventListener('click', () => {
      state.settings = { ...DEFAULT_SETTINGS, floatingBox: { ...DEFAULT_SETTINGS.floatingBox } };
      stopVoiceDetection();
      persistSettings();
      applyFloatingBoxLayout();
      applySettingsToUI();
      showToast('Ajustes restaurados para o padrão');
    });

    // Modais
    dom.openGeneratorBtn.addEventListener('click', () => {
      openModal('generatorModal');
      dom.genTopicInput.focus();
    });
    dom.openHelpBtn.addEventListener('click', () => openModal('helpModal'));

    document.querySelectorAll('[data-close]').forEach(btn => {
      btn.addEventListener('click', () => closeModal(btn.dataset.close));
    });
    document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeModal(backdrop.id);
      });
    });

    dom.confirmGenerateBtn.addEventListener('click', () => {
      const topic = dom.genTopicInput.value.trim();
      const format = dom.genFormatSelect.value;
      const tone = dom.genToneSelect.value;
      const cta = dom.genCtaInput.value.trim();
      const result = buildTemplateScript(topic, format, tone, cta);
      const title = topic ? topic.slice(0, 60) : `Roteiro (${result.folder})`;
      createNewScript(title, result.folder, result.content);
      closeModal('generatorModal');
      dom.genTopicInput.value = '';
      dom.genCtaInput.value = '';
    });

    dom.discardRecordingBtn.addEventListener('click', () => {
      closeModal('recordingModal');
      resetScrollPosition();
    });

    // Redimensionamento / rotação do tablet
    window.addEventListener('resize', () => {
      if (state.inPrompter && state.mode === 'camera') {
        applyFloatingBoxLayout();
        updateAspectGuide();
      }
    });

    // Reativa WakeLock se voltar para a aba
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && state.inPrompter) {
        requestWakeLock();
      }
    });

    // Atalhos de Teclado / Controle Bluetooth / Pedal
    window.addEventListener('keydown', (e) => {
      if (!state.inPrompter) return;
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;

      switch (e.code) {
        case 'Space':
        case 'KeyB':
        case 'Period':
          e.preventDefault();
          togglePlayPause();
          break;
        case 'ArrowUp':
          e.preventDefault();
          setSpeed(state.settings.speed + 0.3);
          break;
        case 'ArrowDown':
          e.preventDefault();
          setSpeed(state.settings.speed - 0.3);
          break;
        case 'ArrowRight':
        case 'PageDown':
          e.preventDefault();
          if (state.slides.length > 0) {
            jumpToSlide(state.currentSlideIndex + 1);
          } else {
            dom.prompterViewport.scrollTop += 160;
            state.scrollPos = dom.prompterViewport.scrollTop;
          }
          break;
        case 'ArrowLeft':
        case 'PageUp':
          e.preventDefault();
          if (state.slides.length > 0) {
            jumpToSlide(state.currentSlideIndex - 1);
          } else {
            dom.prompterViewport.scrollTop = Math.max(0, dom.prompterViewport.scrollTop - 160);
            state.scrollPos = dom.prompterViewport.scrollTop;
          }
          break;
        case 'Home':
          e.preventDefault();
          if (state.slides.length > 0) {
            jumpToSlide(0);
          } else {
            resetScrollPosition();
          }
          break;
        case 'Equal':
        case 'NumpadAdd':
          e.preventDefault();
          setFontSize(state.settings.fontSize + 4);
          break;
        case 'Minus':
        case 'NumpadSubtract':
          e.preventDefault();
          setFontSize(state.settings.fontSize - 4);
          break;
        case 'KeyM':
          e.preventDefault();
          state.settings.mirrorH = !state.settings.mirrorH;
          persistSettings();
          applySettingsToUI();
          break;
        case 'KeyR':
          e.preventDefault();
          resetScrollPosition();
          break;
        case 'KeyF':
          e.preventDefault();
          toggleFullscreen();
          break;
        case 'Escape':
          if (!dom.settingsDrawer.classList.contains('hidden')) {
            dom.settingsDrawer.classList.add('hidden');
          } else {
            closePrompter();
          }
          break;
      }
    });

    // Instalação PWA
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      state.deferredInstallPrompt = e;
      dom.installAppBtn.classList.remove('hidden');
    });

    dom.installAppBtn.addEventListener('click', async () => {
      if (!state.deferredInstallPrompt) return;
      state.deferredInstallPrompt.prompt();
      const { outcome } = await state.deferredInstallPrompt.userChoice;
      if (outcome === 'accepted') {
        dom.installAppBtn.classList.add('hidden');
        showToast('Tales Prompter instalado!');
      }
      state.deferredInstallPrompt = null;
    });
  }

  /* ========================================================================
     SERVICE WORKER & BOOT
  ======================================================================== */
  function registerServiceWorker() {
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  function init() {
    loadState();
    selectScript(state.activeScriptId);
    applySettingsToUI();
    setupFloatingBoxInteractions();
    bindEvents();
    registerServiceWorker();
  }

  init();
})();

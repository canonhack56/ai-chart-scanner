// UI translations. Missing keys fall back to English.
// To add a language: copy the "es" block, change the code and translate the values.
// (The AI's analysis text is written in ANY language the user picks, even without a block here.)
window.I18N = {
  en: {
    scan: 'Scanner', signals: 'Signals', profile: 'Profile', admin: 'Admin',
    scanChart: 'Scan chart', scanning: 'Scanning…', chooseImage: 'Tap to choose a chart screenshot (or paste / drop it)',
    market: 'Market', symbol: 'Symbol', timeframe: 'Timeframe', strategies: 'Strategies',
    selectAll: 'Select all', clear: 'Clear', language: 'Language', accessCode: 'Access code', unlock: 'Unlock',
    entry: 'Entry', stopLoss: 'Stop loss', trigger: 'Trigger', invalidation: 'Invalidation', risks: 'Risks',
    copy: 'Copy plan', copied: 'Copied!', all: 'All', mine: 'Mine', open: 'Open', winRate: 'Win rate',
    noSignals: 'No signals here yet. Scan a chart and valid setups appear here.', pro: 'PRO', free: 'FREE',
    notes: 'Notes (optional)', aiExtra: 'Let the AI also check other strategies', thinking: 'AI reasoning',
    patterns: 'Patterns', keyLevels: 'Key levels', saved: 'Saved to signals', disclaimer: 'AI suggestions, not financial advice. Always verify levels on your chart and manage risk.',
    status: 'Status', total: 'Total', market_all: 'All markets', myStats: 'On this device',
  },
  es: {
    scan: 'Escáner', signals: 'Señales', profile: 'Perfil', admin: 'Admin', scanChart: 'Escanear gráfico', scanning: 'Escaneando…',
    chooseImage: 'Toca para elegir una captura del gráfico', market: 'Mercado', symbol: 'Símbolo', timeframe: 'Temporalidad', strategies: 'Estrategias',
    selectAll: 'Todas', clear: 'Borrar', language: 'Idioma', accessCode: 'Código de acceso', unlock: 'Desbloquear', entry: 'Entrada', stopLoss: 'Stop loss',
    trigger: 'Disparador', invalidation: 'Invalidación', risks: 'Riesgos', copy: 'Copiar plan', copied: '¡Copiado!', all: 'Todo', mine: 'Mías', open: 'Abiertas',
    winRate: 'Acierto', noSignals: 'Aún no hay señales.', notes: 'Notas (opcional)', thinking: 'Razonamiento de la IA', patterns: 'Patrones', keyLevels: 'Niveles clave',
    saved: 'Guardada en señales', disclaimer: 'Sugerencias de IA, no asesoría financiera.', status: 'Estado', total: 'Total',
  },
  fr: {
    scan: 'Scanner', signals: 'Signaux', profile: 'Profil', admin: 'Admin', scanChart: 'Analyser le graphique', scanning: 'Analyse…',
    chooseImage: 'Touchez pour choisir une capture du graphique', market: 'Marché', symbol: 'Symbole', timeframe: 'Unité de temps', strategies: 'Stratégies',
    selectAll: 'Tout', clear: 'Effacer', language: 'Langue', accessCode: "Code d'accès", unlock: 'Débloquer', entry: 'Entrée', stopLoss: 'Stop loss',
    trigger: 'Déclencheur', invalidation: 'Invalidation', risks: 'Risques', copy: 'Copier le plan', copied: 'Copié !', all: 'Tout', mine: 'Les miens', open: 'Ouverts',
    winRate: 'Réussite', noSignals: 'Pas encore de signaux.', notes: 'Notes (facultatif)', thinking: "Raisonnement de l'IA", patterns: 'Figures', keyLevels: 'Niveaux clés',
    saved: 'Ajouté aux signaux', disclaimer: "Suggestions d'IA, pas un conseil financier.", status: 'Statut', total: 'Total',
  },
  pt: {
    scan: 'Scanner', signals: 'Sinais', profile: 'Perfil', admin: 'Admin', scanChart: 'Escanear gráfico', scanning: 'Escaneando…',
    chooseImage: 'Toque para escolher uma captura do gráfico', market: 'Mercado', symbol: 'Símbolo', timeframe: 'Tempo gráfico', strategies: 'Estratégias',
    selectAll: 'Todas', clear: 'Limpar', language: 'Idioma', accessCode: 'Código de acesso', unlock: 'Desbloquear', entry: 'Entrada', stopLoss: 'Stop loss',
    trigger: 'Gatilho', invalidation: 'Invalidação', risks: 'Riscos', copy: 'Copiar plano', copied: 'Copiado!', all: 'Todos', mine: 'Meus', open: 'Abertos',
    winRate: 'Acerto', noSignals: 'Ainda sem sinais.', notes: 'Notas (opcional)', thinking: 'Raciocínio da IA', patterns: 'Padrões', keyLevels: 'Níveis-chave',
    saved: 'Salvo nos sinais', disclaimer: 'Sugestões de IA, não é conselho financeiro.', status: 'Estado', total: 'Total',
  },
  ar: {
    scan: 'الماسح', signals: 'الإشارات', profile: 'الملف', admin: 'المشرف', scanChart: 'تحليل الرسم', scanning: 'جارٍ التحليل…',
    chooseImage: 'اضغط لاختيار لقطة شاشة للرسم البياني', market: 'السوق', symbol: 'الرمز', timeframe: 'الإطار الزمني', strategies: 'الاستراتيجيات',
    selectAll: 'الكل', clear: 'مسح', language: 'اللغة', accessCode: 'رمز الدخول', unlock: 'فتح', entry: 'الدخول', stopLoss: 'وقف الخسارة',
    trigger: 'المحفّز', invalidation: 'إبطال الفكرة', risks: 'المخاطر', copy: 'نسخ الخطة', copied: 'تم النسخ!', all: 'الكل', mine: 'إشاراتي', open: 'مفتوحة',
    winRate: 'نسبة النجاح', noSignals: 'لا توجد إشارات بعد.', notes: 'ملاحظات (اختياري)', thinking: 'تفكير الذكاء الاصطناعي', patterns: 'الأنماط', keyLevels: 'المستويات',
    saved: 'تم الحفظ في الإشارات', disclaimer: 'اقتراحات ذكاء اصطناعي وليست نصيحة مالية.', status: 'الحالة', total: 'الإجمالي',
  },
  vi: {
    scan: 'Quét', signals: 'Tín hiệu', profile: 'Hồ sơ', admin: 'Quản trị', scanChart: 'Quét biểu đồ', scanning: 'Đang quét…',
    chooseImage: 'Chạm để chọn ảnh chụp biểu đồ', market: 'Thị trường', symbol: 'Mã', timeframe: 'Khung thời gian', strategies: 'Chiến lược',
    selectAll: 'Tất cả', clear: 'Xóa', language: 'Ngôn ngữ', accessCode: 'Mã truy cập', unlock: 'Mở khóa', entry: 'Vào lệnh', stopLoss: 'Cắt lỗ',
    trigger: 'Điều kiện vào', invalidation: 'Vô hiệu', risks: 'Rủi ro', copy: 'Sao chép kế hoạch', copied: 'Đã sao chép!', all: 'Tất cả', mine: 'Của tôi', open: 'Đang mở',
    winRate: 'Tỷ lệ thắng', noSignals: 'Chưa có tín hiệu.', notes: 'Ghi chú (tùy chọn)', thinking: 'Suy luận của AI', patterns: 'Mô hình', keyLevels: 'Mức quan trọng',
    saved: 'Đã lưu vào tín hiệu', disclaimer: 'Gợi ý của AI, không phải lời khuyên tài chính.', status: 'Trạng thái', total: 'Tổng',
  },
};
window.RTL = ['ar', 'ur'];

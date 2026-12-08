// App language. Translates the fixed interface text (menus, titles, buttons, labels)
// by swapping matching text on screen, and switches to right-to-left for Urdu and Arabic.
// User data and long texts (career descriptions, test questions) stay in English.

export const LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'ur', name: 'اردو (Urdu)', dir: 'rtl' },
  { code: 'hi', name: 'हिन्दी (Hindi)' },
  { code: 'ar', name: 'العربية (Arabic)', dir: 'rtl' },
  { code: 'es', name: 'Español (Spanish)' },
  { code: 'fr', name: 'Français (French)' },
  { code: 'zh', name: '中文 (Chinese)' },
  { code: 'tr', name: 'Türkçe (Turkish)' },
];

// English text -> [ur, hi, ar, es, fr, zh, tr]
const T = {
  Home: ['ہوم', 'होम', 'الرئيسية', 'Inicio', 'Accueil', '首页', 'Ana Sayfa'],
  Careers: ['کیریئر', 'करियर', 'المهن', 'Carreras', 'Carrières', '职业', 'Kariyerler'],
  Universities: ['یونیورسٹیاں', 'विश्वविद्यालय', 'الجامعات', 'Universidades', 'Universités', '大学', 'Üniversiteler'],
  Profile: ['پروفائل', 'प्रोफ़ाइल', 'الملف الشخصي', 'Perfil', 'Profil', '个人资料', 'Profil'],
  Overview: ['جائزہ', 'अवलोकन', 'نظرة عامة', 'Resumen', 'Aperçu', '概览', 'Genel Bakış'],
  Users: ['صارفین', 'उपयोगकर्ता', 'المستخدمون', 'Usuarios', 'Utilisateurs', '用户', 'Kullanıcılar'],
  'Academic Record': ['تعلیمی ریکارڈ', 'शैक्षणिक रिकॉर्ड', 'السجل الأكاديمي', 'Expediente académico', 'Dossier scolaire', '学业成绩', 'Akademik Kayıt'],
  'Student Assessment': ['طالب علم کا جائزہ', 'छात्र मूल्यांकन', 'تقييم الطالب', 'Evaluación del estudiante', "Évaluation de l'élève", '学生测评', 'Öğrenci Değerlendirmesi'],
  'Parent Questionnaire': ['والدین کا سوالنامہ', 'अभिभावक प्रश्नावली', 'استبيان الوالدين', 'Cuestionario para padres', 'Questionnaire des parents', '家长问卷', 'Veli Anketi'],
  'Career Recommendations': ['کیریئر کی تجاویز', 'करियर सुझाव', 'توصيات المهن', 'Recomendaciones de carrera', 'Recommandations de carrière', '职业推荐', 'Kariyer Önerileri'],
  'Career Details': ['کیریئر کی تفصیل', 'करियर विवरण', 'تفاصيل المهنة', 'Detalles de la carrera', 'Détails de la carrière', '职业详情', 'Kariyer Ayrıntıları'],
  'Compare Careers': ['کیریئرز کا موازنہ', 'करियर की तुलना', 'مقارنة المهن', 'Comparar carreras', 'Comparer les carrières', '比较职业', 'Kariyerleri Karşılaştır'],
  'University Details': ['یونیورسٹی کی تفصیل', 'विश्वविद्यालय विवरण', 'تفاصيل الجامعة', 'Detalles de la universidad', "Détails de l'université", '大学详情', 'Üniversite Ayrıntıları'],
  'University Suggestions': ['یونیورسٹی کی تجاویز', 'विश्वविद्यालय सुझाव', 'اقتراحات الجامعات', 'Universidades sugeridas', 'Universités suggérées', '大学推荐', 'Üniversite Önerileri'],
  'Saved Universities': ['محفوظ یونیورسٹیاں', 'सहेजे गए विश्वविद्यालय', 'الجامعات المحفوظة', 'Universidades guardadas', 'Universités enregistrées', '已收藏的大学', 'Kayıtlı Üniversiteler'],
  Settings: ['ترتیبات', 'सेटिंग्स', 'الإعدادات', 'Ajustes', 'Paramètres', '设置', 'Ayarlar'],
  'CV & Skills': ['سی وی اور مہارتیں', 'सीवी और कौशल', 'السيرة الذاتية والمهارات', 'CV y habilidades', 'CV et compétences', '简历与技能', 'CV ve Beceriler'],
  'Old Test Results': ['پرانے ٹیسٹ کے نتائج', 'पुराने टेस्ट परिणाम', 'نتائج الاختبارات السابقة', 'Resultados de exámenes anteriores', 'Anciens résultats de tests', '以往考试成绩', 'Eski Sınav Sonuçları'],
  'Free Mock Tests': ['مفت پریکٹس ٹیسٹ', 'मुफ़्त मॉक टेस्ट', 'اختبارات تجريبية مجانية', 'Exámenes de práctica gratis', "Tests d'entraînement gratuits", '免费模拟测试', 'Ücretsiz Deneme Sınavları'],
  'Log In': ['لاگ اِن', 'लॉग इन', 'تسجيل الدخول', 'Iniciar sesión', 'Se connecter', '登录', 'Giriş Yap'],
  'Create Account': ['اکاؤنٹ بنائیں', 'खाता बनाएँ', 'إنشاء حساب', 'Crear cuenta', 'Créer un compte', '创建账户', 'Hesap Oluştur'],
  'Your steps': ['آپ کے مراحل', 'आपके चरण', 'خطواتك', 'Tus pasos', 'Vos étapes', '你的步骤', 'Adımlarınız'],
  'Your progress': ['آپ کی پیش رفت', 'आपकी प्रगति', 'تقدمك', 'Tu progreso', 'Votre progression', '你的进度', 'İlerlemeniz'],
  Optional: ['اختیاری', 'वैकल्पिक', 'اختياري', 'Opcional', 'Facultatif', '可选', 'İsteğe bağlı'],
  'Results & practice': ['نتائج اور مشق', 'परिणाम और अभ्यास', 'النتائج والتدريب', 'Resultados y práctica', 'Résultats et entraînement', '结果与练习', 'Sonuçlar ve Pratik'],
  'Get Started': ['شروع کریں', 'शुरू करें', 'ابدأ', 'Empezar', 'Commencer', '开始', 'Başla'],
  'I already have an account': ['میرا اکاؤنٹ پہلے سے ہے', 'मेरा खाता पहले से है', 'لدي حساب بالفعل', 'Ya tengo una cuenta', "J'ai déjà un compte", '我已有账户', 'Zaten hesabım var'],
  'Add your academic record': ['اپنا تعلیمی ریکارڈ شامل کریں', 'अपना शैक्षणिक रिकॉर्ड जोड़ें', 'أضف سجلك الأكاديمي', 'Añade tu expediente académico', 'Ajoutez votre dossier scolaire', '添加你的学业成绩', 'Akademik kaydını ekle'],
  'Take the career assessment': ['کیریئر جائزہ دیں', 'करियर मूल्यांकन दें', 'قم بتقييم المهنة', 'Haz la evaluación de carrera', "Passez l'évaluation de carrière", '完成职业测评', 'Kariyer değerlendirmesini yap'],
  'Explore careers and universities': ['کیریئرز اور یونیورسٹیاں دیکھیں', 'करियर और विश्वविद्यालय देखें', 'استكشف المهن والجامعات', 'Explora carreras y universidades', 'Explorez carrières et universités', '探索职业和大学', 'Kariyerleri ve üniversiteleri keşfet'],
  'Welcome back': ['خوش آمدید', 'फिर से स्वागत है', 'مرحبًا بعودتك', 'Bienvenido de nuevo', 'Bon retour', '欢迎回来', 'Tekrar hoş geldiniz'],
  'Create your account': ['اپنا اکاؤنٹ بنائیں', 'अपना खाता बनाएँ', 'أنشئ حسابك', 'Crea tu cuenta', 'Créez votre compte', '创建你的账户', 'Hesabını oluştur'],
  Email: ['ای میل', 'ईमेल', 'البريد الإلكتروني', 'Correo electrónico', 'E-mail', '电子邮件', 'E-posta'],
  Password: ['پاس ورڈ', 'पासवर्ड', 'كلمة المرور', 'Contraseña', 'Mot de passe', '密码', 'Şifre'],
  'Full name': ['پورا نام', 'पूरा नाम', 'الاسم الكامل', 'Nombre completo', 'Nom complet', '全名', 'Ad Soyad'],
  'I am a': ['میں ہوں', 'मैं हूँ', 'أنا', 'Soy', 'Je suis', '我是', 'Ben bir'],
  Student: ['طالب علم', 'छात्र', 'طالب', 'Estudiante', 'Élève', '学生', 'Öğrenci'],
  Parent: ['والدین', 'अभिभावक', 'وليّ أمر', 'Padre/Madre', 'Parent', '家长', 'Veli'],
  Register: ['رجسٹر کریں', 'रजिस्टर करें', 'تسجيل', 'Registrarse', "S'inscrire", '注册', 'Kayıt Ol'],
  'Continue with Google': ['گوگل کے ساتھ جاری رکھیں', 'Google के साथ जारी रखें', 'المتابعة باستخدام Google', 'Continuar con Google', 'Continuer avec Google', '使用 Google 继续', 'Google ile devam et'],
  'Save & Continue': ['محفوظ کریں اور آگے بڑھیں', 'सहेजें और आगे बढ़ें', 'حفظ ومتابعة', 'Guardar y continuar', 'Enregistrer et continuer', '保存并继续', 'Kaydet ve devam et'],
  Next: ['اگلا', 'अगला', 'التالي', 'Siguiente', 'Suivant', '下一步', 'İleri'],
  Previous: ['پچھلا', 'पिछला', 'السابق', 'Anterior', 'Précédent', '上一步', 'Geri'],
  Submit: ['جمع کرائیں', 'जमा करें', 'إرسال', 'Enviar', 'Valider', '提交', 'Gönder'],
  'Submit Answers': ['جوابات جمع کرائیں', 'उत्तर जमा करें', 'إرسال الإجابات', 'Enviar respuestas', 'Envoyer les réponses', '提交答案', 'Cevapları Gönder'],
  'View Details': ['تفصیل دیکھیں', 'विवरण देखें', 'عرض التفاصيل', 'Ver detalles', 'Voir les détails', '查看详情', 'Ayrıntıları Gör'],
  'Find Universities': ['یونیورسٹیاں تلاش کریں', 'विश्वविद्यालय खोजें', 'ابحث عن الجامعات', 'Buscar universidades', 'Trouver des universités', '查找大学', 'Üniversite Bul'],
  'Take Photo': ['تصویر لیں', 'फ़ोटो लें', 'التقط صورة', 'Tomar foto', 'Prendre une photo', '拍照', 'Fotoğraf Çek'],
  'Upload Photo / PDF': ['تصویر / پی ڈی ایف اپ لوڈ کریں', 'फ़ोटो / PDF अपलोड करें', 'رفع صورة / PDF', 'Subir foto / PDF', 'Importer photo / PDF', '上传照片 / PDF', 'Fotoğraf / PDF Yükle'],
  'Subject-wise marks': ['مضمون وار نمبر', 'विषयवार अंक', 'الدرجات حسب المادة', 'Notas por asignatura', 'Notes par matière', '各科成绩', 'Ders bazında notlar'],
  'Add Subject': ['مضمون شامل کریں', 'विषय जोड़ें', 'إضافة مادة', 'Añadir asignatura', 'Ajouter une matière', '添加科目', 'Ders Ekle'],
  'Obtained marks': ['حاصل کردہ نمبر', 'प्राप्त अंक', 'الدرجات المحصلة', 'Nota obtenida', 'Note obtenue', '所得分数', 'Alınan not'],
  'Total marks': ['کل نمبر', 'कुल अंक', 'الدرجة الكلية', 'Nota total', 'Note totale', '总分', 'Toplam not'],
  'Your best field': ['آپ کا بہترین شعبہ', 'आपका सबसे अच्छा क्षेत्र', 'أفضل مجال لك', 'Tu mejor campo', 'Votre meilleur domaine', '最适合你的领域', 'En iyi alanınız'],
  'Top careers for you': ['آپ کے لیے بہترین کیریئر', 'आपके लिए शीर्ष करियर', 'أفضل المهن لك', 'Mejores carreras para ti', 'Meilleures carrières pour vous', '最适合你的职业', 'Sana en uygun kariyerler'],
  'All fields': ['تمام شعبے', 'सभी क्षेत्र', 'كل المجالات', 'Todos los campos', 'Tous les domaines', '所有领域', 'Tüm alanlar'],
  'Start Test': ['ٹیسٹ شروع کریں', 'टेस्ट शुरू करें', 'ابدأ الاختبار', 'Empezar examen', 'Commencer le test', '开始测试', 'Sınava Başla'],
  'Try Again': ['دوبارہ کوشش کریں', 'फिर से कोशिश करें', 'حاول مرة أخرى', 'Intentar de nuevo', 'Réessayer', '重试', 'Tekrar Dene'],
  'Go to Home': ['ہوم پر جائیں', 'होम पर जाएँ', 'الذهاب إلى الرئيسية', 'Ir al inicio', "Aller à l'accueil", '返回首页', 'Ana Sayfaya Git'],
  'Save CV Details': ['سی وی محفوظ کریں', 'सीवी सहेजें', 'حفظ السيرة الذاتية', 'Guardar CV', 'Enregistrer le CV', '保存简历', 'CV’yi Kaydet'],
  'Save Results': ['نتائج محفوظ کریں', 'परिणाम सहेजें', 'حفظ النتائج', 'Guardar resultados', 'Enregistrer les résultats', '保存结果', 'Sonuçları Kaydet'],
  Skills: ['مہارتیں', 'कौशल', 'المهارات', 'Habilidades', 'Compétences', '技能', 'Beceriler'],
  Education: ['تعلیم', 'शिक्षा', 'التعليم', 'Educación', 'Formation', '教育', 'Eğitim'],
  'Interests & hobbies': ['دلچسپیاں اور مشاغل', 'रुचियाँ और शौक', 'الاهتمامات والهوايات', 'Intereses y aficiones', "Centres d'intérêt", '兴趣爱好', 'İlgi alanları ve hobiler'],
  Preferences: ['ترجیحات', 'प्राथमिकताएँ', 'التفضيلات', 'Preferencias', 'Préférences', '偏好', 'Tercihler'],
  Notifications: ['اطلاعات', 'सूचनाएँ', 'الإشعارات', 'Notificaciones', 'Notifications', '通知', 'Bildirimler'],
  'Deadline reminders': ['آخری تاریخ کی یاد دہانی', 'अंतिम तिथि अनुस्मारक', 'تذكير بالمواعيد النهائية', 'Recordatorios de plazos', 'Rappels des échéances', '截止日期提醒', 'Son tarih hatırlatıcıları'],
  'Email updates': ['ای میل اپ ڈیٹس', 'ईमेल अपडेट', 'تحديثات البريد', 'Novedades por correo', 'Mises à jour par e-mail', '邮件更新', 'E-posta güncellemeleri'],
  Language: ['زبان', 'भाषा', 'اللغة', 'Idioma', 'Langue', '语言', 'Dil'],
  'Help & FAQ': ['مدد اور سوالات', 'सहायता और प्रश्न', 'المساعدة والأسئلة', 'Ayuda y preguntas', 'Aide et FAQ', '帮助与常见问题', 'Yardım ve SSS'],
  'About CareerPath': ['کیریئر پاتھ کے بارے میں', 'CareerPath के बारे में', 'حول CareerPath', 'Acerca de CareerPath', 'À propos de CareerPath', '关于 CareerPath', 'CareerPath Hakkında'],
  'Log Out': ['لاگ آؤٹ', 'लॉग आउट', 'تسجيل الخروج', 'Cerrar sesión', 'Se déconnecter', '退出登录', 'Çıkış Yap'],
  'Update Password': ['پاس ورڈ تبدیل کریں', 'पासवर्ड बदलें', 'تحديث كلمة المرور', 'Actualizar contraseña', 'Mettre à jour le mot de passe', '更新密码', 'Şifreyi Güncelle'],
  'View Recommendations': ['تجاویز دیکھیں', 'सुझाव देखें', 'عرض التوصيات', 'Ver recomendaciones', 'Voir les recommandations', '查看推荐', 'Önerileri Gör'],
  'Go to Dashboard': ['ڈیش بورڈ پر جائیں', 'डैशबोर्ड पर जाएँ', 'الذهاب إلى لوحة التحكم', 'Ir al panel', 'Aller au tableau de bord', '前往主页', 'Panele Git'],
  'Visit Website': ['ویب سائٹ دیکھیں', 'वेबसाइट देखें', 'زيارة الموقع', 'Visitar sitio web', 'Visiter le site', '访问网站', 'Web Sitesini Ziyaret Et'],
  Compare: ['موازنہ', 'तुलना', 'مقارنة', 'Comparar', 'Comparer', '比较', 'Karşılaştır'],
  Account: ['اکاؤنٹ', 'खाता', 'الحساب', 'Cuenta', 'Compte', '账户', 'Hesap'],
  'Help & About': ['مدد اور معلومات', 'सहायता और जानकारी', 'المساعدة وحول', 'Ayuda e información', 'Aide et à propos', '帮助与关于', 'Yardım ve Hakkında'],
  'Change password': ['پاس ورڈ تبدیل کریں', 'पासवर्ड बदलें', 'تغيير كلمة المرور', 'Cambiar contraseña', 'Changer le mot de passe', '修改密码', 'Şifreyi değiştir'],
  Done: ['مکمل', 'पूरा', 'مكتمل', 'Hecho', 'Fait', '已完成', 'Tamam'],
  'To do': ['باقی', 'बाकी', 'متبقٍ', 'Pendiente', 'À faire', '待完成', 'Yapılacak'],
  'Complete the steps below to get your career recommendations.': ['کیریئر کی تجاویز کے لیے نیچے دیے گئے مراحل مکمل کریں۔', 'करियर सुझाव पाने के लिए नीचे दिए चरण पूरे करें।', 'أكمل الخطوات أدناه للحصول على توصيات المهن.', 'Completa los pasos de abajo para recibir tus recomendaciones de carrera.', 'Complétez les étapes ci-dessous pour obtenir vos recommandations.', '完成以下步骤以获取职业推荐。', 'Kariyer önerilerini almak için aşağıdaki adımları tamamla.'],
};

const CODES = ['ur', 'hi', 'ar', 'es', 'fr', 'zh', 'tr'];
const KEY = 'careerpath.language';
const ORIGINAL = new WeakMap(); // text node / element -> original English
let current = 'en';
let observer = null;

export const getLanguage = () => {
  try { return localStorage.getItem(KEY) || 'en'; } catch { return 'en'; }
};

// Translation of an English text in a language, or null
const tr = (lang, english) => {
  const i = CODES.indexOf(lang);
  const row = T[english.trim()];
  return i >= 0 && row ? english.replace(english.trim(), row[i]) : null;
};

// Put English back (used before switching to another language)
function restore(node, lang) {
  const orig = ORIGINAL.get(node);
  if (node.nodeType === Node.TEXT_NODE) {
    if (orig !== undefined && node.nodeValue === tr(lang, orig)) node.nodeValue = orig;
    ORIGINAL.delete(node);
    return;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return;
  if (orig !== undefined && node.placeholder === tr(lang, orig)) node.placeholder = orig;
  ORIGINAL.delete(node);
  for (const child of node.childNodes) restore(child, lang);
}

function translateNode(node) {
  if (current === 'en') return;
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.nodeValue;
    if (!text.trim()) return;
    const orig = ORIGINAL.get(node);
    if (orig !== undefined && text === tr(current, orig)) return; // already translated
    const t = tr(current, text);
    if (t) { ORIGINAL.set(node, text); node.nodeValue = t; }
    return;
  }
  if (node.nodeType !== Node.ELEMENT_NODE || node.closest?.('[data-no-translate]')) return;
  if (node.placeholder) {
    const orig = ORIGINAL.get(node);
    if (!(orig !== undefined && node.placeholder === tr(current, orig))) {
      const t = tr(current, node.placeholder);
      if (t) { ORIGINAL.set(node, node.placeholder); node.placeholder = t; }
    }
  }
  for (const child of node.childNodes) translateNode(child);
}

/** Switch the interface language (saved on this device). */
export function setLanguage(code) {
  const previous = current;
  current = LANGUAGES.some((l) => l.code === code) ? code : 'en';
  if (previous !== 'en') restore(document.body, previous);
  try { localStorage.setItem(KEY, current); } catch { /* ignore */ }
  const lang = LANGUAGES.find((l) => l.code === current);
  document.documentElement.lang = current;
  document.documentElement.dir = lang.dir || 'ltr';
  translateNode(document.body);
  if (!observer) {
    observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === 'characterData') translateNode(m.target);
        else m.addedNodes.forEach(translateNode);
      }
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  }
}

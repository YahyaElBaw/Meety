import {
  resolveLanguage,
  type ResolvedLanguage,
  useLanguageStore,
} from '../core/i18n/langStore';

export interface WelcomeStrings {
  skipToContent: string;
  navFeatures: string;
  navHowItWorks: string;
  navQuestions: string;
  signIn: string;
  startMeeting: string;
  heroTitle: string;
  heroLead: string;
  joinLabel: string;
  joinPlaceholder: string;
  joinButton: string;
  joinError: string;
  guestNote: string;
  sceneAlt: string;
  featuresTitle: string;
  feature1Title: string;
  feature1Body: string;
  feature2Title: string;
  feature2Body: string;
  feature3Title: string;
  feature3Body: string;
  feature4Title: string;
  feature4Body: string;
  howTitle: string;
  how1Title: string;
  how1StartNow: string;
  how1Schedule: string;
  how2Title: string;
  how2Copy: string;
  how2Copied: string;
  how3Title: string;
  how3Waiting: string;
  how3Admit: string;
  how3Refuse: string;
  hostTitle: string;
  hostBody: string;
  hostPoint1: string;
  hostPoint2: string;
  hostPoint3: string;
  hostEncryptedNote: string;
  hostWaitingLabel: string;
  hostInsideLabel: string;
  hostRoleLabel: string;
  devicesTitle: string;
  devicesBody: string;
  devicesInstallLink: string;
  devicesIosNote: string;
  questionsTitle: string;
  q1: string;
  a1: string;
  q2: string;
  a2: string;
  q3: string;
  a3: string;
  q4: string;
  a4: string;
  finalTitle: string;
  footerTagline: string;
  themeLabel: string;
  themeSystem: string;
  themeLight: string;
  themeDark: string;
  langLabel: string;
  langSystem: string;
  installDialogTitle: string;
  installTabIphone: string;
  installTabPc: string;
  installIphoneSteps: string[];
  installPcSteps: string[];
  closeLabel: string;
}

const TRANSLATIONS: Record<ResolvedLanguage, WelcomeStrings> = {
  en: {
    skipToContent: 'Skip to content',
    navFeatures: 'Features',
    navHowItWorks: 'How it works',
    navQuestions: 'Questions',
    signIn: 'Sign in',
    startMeeting: 'Start a meeting',
    heroTitle: 'Meetings that feel like the same room',
    heroLead:
      'Clear video, readable screen sharing and chat, right in your browser.',
    joinLabel: 'Meeting code or link',
    joinPlaceholder: 'Enter a code or link',
    joinButton: 'Join',
    joinError: 'Check the code. It looks like abc-defg-hij.',
    guestNote: 'Guests can join from a link, without an account.',
    sceneAlt: 'A Meety meeting with three people and a shared screen.',
    featuresTitle: 'Everything a good meeting needs',
    feature1Title: 'Share your screen',
    feature1Body:
      'Keep text sharp for documents, or switch to smooth motion for video.',
    feature2Title: 'See who is speaking',
    feature2Body:
      'The view follows the conversation, and you can pin anyone.',
    feature3Title: 'Chat while you talk',
    feature3Body: 'Send messages and files without interrupting.',
    feature4Title: 'Stay clear on weak networks',
    feature4Body: 'When the connection drops, your voice comes first.',
    howTitle: 'In a meeting in three steps',
    how1Title: 'Start or plan',
    how1StartNow: 'Start now',
    how1Schedule: 'Schedule',
    how2Title: 'Share the link',
    how2Copy: 'Copy',
    how2Copied: 'Copied',
    how3Title: 'Let people in',
    how3Waiting: 'Nour (Guest) is waiting',
    how3Admit: 'Admit',
    how3Refuse: 'Refuse',
    hostTitle: 'You decide who gets in',
    hostBody:
      'Guests wait until you admit them. Mute, remove or lock the meeting whenever you need to.',
    hostPoint1: 'Waiting room for guests',
    hostPoint2: 'Lock the meeting once everyone is in',
    hostPoint3: 'Hand over to a co-host',
    hostEncryptedNote: 'Calls are encrypted in transit.',
    hostWaitingLabel: 'Waiting (1)',
    hostInsideLabel: 'In the meeting (3)',
    hostRoleLabel: 'Host',
    devicesTitle: 'Start on your PC, continue on your iPhone',
    devicesBody:
      'Meety runs in the browser. Add it to your Home Screen or desktop to open it like an app.',
    devicesInstallLink: 'How to install it',
    devicesIosNote:
      'Sharing your screen from an iPhone needs iOS 27 or later.',
    questionsTitle: 'Questions',
    q1: 'Do guests need an account?',
    a1: 'No. They open the link, enter a name and wait for the host to let them in.',
    q2: 'Do I need to install anything?',
    a2: 'No. Meety works in your browser. Installing it is optional and makes notifications possible on iPhone.',
    q3: 'How many people can join?',
    a3: 'Up to 12 people can join a meeting.',
    q4: 'Can I share my iPhone screen?',
    a4: 'Yes, with iOS 27 or later. On older versions you can still watch a shared screen.',
    finalTitle: 'Your next meeting is one link away',
    footerTagline: 'Video meetings in your browser.',
    themeLabel: 'Theme',
    themeSystem: 'System',
    themeLight: 'Light',
    themeDark: 'Dark',
    langLabel: 'Language',
    langSystem: 'System',
    installDialogTitle: 'Install Meety',
    installTabIphone: 'iPhone',
    installTabPc: 'PC',
    installIphoneSteps: [
      'Open Meety in Safari on your iPhone.',
      'Tap the Share button at the bottom of Safari.',
      'Scroll down and tap Add to Home Screen, then tap Add.',
    ],
    installPcSteps: [
      'Open Meety in Chrome or Edge.',
      'Click the Install icon on the right side of the address bar.',
      'Confirm Install to open Meety in its own window.',
    ],
    closeLabel: 'Close',
  },
  fr: {
    skipToContent: 'Aller au contenu',
    navFeatures: 'Fonctionnalités',
    navHowItWorks: 'Fonctionnement',
    navQuestions: 'Questions',
    signIn: 'Connexion',
    startMeeting: 'Démarrer une réunion',
    heroTitle: 'Des réunions comme dans la même pièce',
    heroLead:
      'Vidéo nette, partage d’écran lisible et messagerie directement dans votre navigateur.',
    joinLabel: 'Code ou lien de réunion',
    joinPlaceholder: 'Saisir un code ou un lien',
    joinButton: 'Rejoindre',
    joinError: 'Vérifiez le code. Format attendu : abc-defg-hij.',
    guestNote: 'Les invités rejoignent via un lien, sans compte.',
    sceneAlt: 'Une réunion Meety avec trois personnes et un écran partagé.',
    featuresTitle: 'Tout ce dont une bonne réunion a besoin',
    feature1Title: 'Partagez votre écran',
    feature1Body:
      'Gardez le texte net pour les documents, ou passez en mode fluide pour la vidéo.',
    feature2Title: 'Voyez qui parle',
    feature2Body:
      'La vue suit la conversation et vous pouvez épingler un participant.',
    feature3Title: 'Discutez pendant l’appel',
    feature3Body: 'Envoyez des messages et des fichiers sans interrompre.',
    feature4Title: 'Reste clair sur réseau faible',
    feature4Body:
      'Quand la connexion baisse, votre voix passe toujours en premier.',
    howTitle: 'En réunion en trois étapes',
    how1Title: 'Démarrer ou planifier',
    how1StartNow: 'Démarrer',
    how1Schedule: 'Planifier',
    how2Title: 'Partager le lien',
    how2Copy: 'Copier',
    how2Copied: 'Copié',
    how3Title: 'Accepter les participants',
    how3Waiting: 'Nour (Invité) attend',
    how3Admit: 'Admettre',
    how3Refuse: 'Refuser',
    hostTitle: 'Vous décidez qui entre',
    hostBody:
      'Les invités attendent votre accord. Coupez le micro, retirez un participant ou verrouillez la réunion à tout moment.',
    hostPoint1: 'Salle d’attente pour les invités',
    hostPoint2: 'Verrouiller la réunion une fois tous présents',
    hostPoint3: 'Passer la main à un co-animateur',
    hostEncryptedNote: 'Les appels sont chiffrés en transit.',
    hostWaitingLabel: 'En attente (1)',
    hostInsideLabel: 'Dans la réunion (3)',
    hostRoleLabel: 'Hôte',
    devicesTitle: 'Commencez sur PC, continuez sur iPhone',
    devicesBody:
      'Meety fonctionne dans le navigateur. Ajoutez-le à l’écran d’accueil ou au bureau pour l’ouvrir comme une app.',
    devicesInstallLink: 'Comment l’installer',
    devicesIosNote:
      'Le partage d’écran depuis un iPhone nécessite iOS 27 ou plus récent.',
    questionsTitle: 'Questions',
    q1: 'Les invités ont-ils besoin d’un compte ?',
    a1: 'Non. Ils ouvrent le lien, saisissent leur nom et attendent que l’hôte les accepte.',
    q2: 'Dois-je installer quelque chose ?',
    a2: 'Non. Meety fonctionne dans votre navigateur. L’installation est optionnelle et active les notifications sur iPhone.',
    q3: 'Combien de personnes peuvent rejoindre ?',
    a3: 'Jusqu’à 12 personnes peuvent rejoindre une réunion.',
    q4: 'Puis-je partager l’écran de mon iPhone ?',
    a4: 'Oui, avec iOS 27 ou ultérieur. Sur les versions précédentes, vous pouvez toujours voir un écran partagé.',
    finalTitle: 'Votre prochaine réunion est à un lien',
    footerTagline: 'Réunions vidéo dans votre navigateur.',
    themeLabel: 'Thème',
    themeSystem: 'Système',
    themeLight: 'Clair',
    themeDark: 'Sombre',
    langLabel: 'Langue',
    langSystem: 'Système',
    installDialogTitle: 'Installer Meety',
    installTabIphone: 'iPhone',
    installTabPc: 'PC',
    installIphoneSteps: [
      'Ouvrez Meety dans Safari sur votre iPhone.',
      'Appuyez sur le bouton Partager en bas de Safari.',
      'Faites défiler, touchez Sur l’écran d’accueil, puis Ajouter.',
    ],
    installPcSteps: [
      'Ouvrez Meety dans Chrome ou Edge.',
      'Cliquez sur l’icône Installer à droite de la barre d’adresse.',
      'Confirmez pour ouvrir Meety dans sa propre fenêtre.',
    ],
    closeLabel: 'Fermer',
  },
  ar: {
    skipToContent: 'الانتقال إلى المحتوى',
    navFeatures: 'المميزات',
    navHowItWorks: 'كيف يعمل',
    navQuestions: 'الأسئلة',
    signIn: 'تسجيل الدخول',
    startMeeting: 'بدء اجتماع',
    heroTitle: 'اجتماعات تشعركم أنكم في نفس الغرفة',
    heroLead:
      'فيديو واضح، ومشاركة شاشة مقروءة، ودردشة مباشرة في متصفحك.',
    joinLabel: 'رمز أو رابط الاجتماع',
    joinPlaceholder: 'أدخل الرمز أو الرابط',
    joinButton: 'انضمام',
    joinError: 'تحقق من الرمز. الشكل الصحيح مثل abc-defg-hij.',
    guestNote: 'يمكن للضيوف الانضمام عبر الرابط بدون حساب.',
    sceneAlt: 'اجتماع Meety يضم ثلاثة أشخاص وشاشة مشتركة.',
    featuresTitle: 'كل ما يحتاجه أي اجتماع ناجح',
    feature1Title: 'شارك شاشتك',
    feature1Body:
      'حافظ على وضوح النص للمستندات، أو بدّل إلى الحركة السلسة للفيديو.',
    feature2Title: 'اعرف من يتحدث',
    feature2Body:
      'يتبع العرض المتحدث تلقائياً، ويمكنك تثبيت أي شخص.',
    feature3Title: 'دردش أثناء الحديث',
    feature3Body: 'أرسل الرسائل والملفات دون مقاطعة.',
    feature4Title: 'وضوح حتى مع ضعف الشبكة',
    feature4Body: 'عند ضعف الاتصال، يبقى لصوتك الأولوية دائماً.',
    howTitle: 'في اجتماع خلال ثلاث خطوات',
    how1Title: 'ابدأ أو خطط',
    how1StartNow: 'ابدأ الآن',
    how1Schedule: 'جدولة',
    how2Title: 'شارك الرابط',
    how2Copy: 'نسخ',
    how2Copied: 'تم النسخ',
    how3Title: 'اسمح بالدخول',
    how3Waiting: 'نور (ضيف) في الانتظار',
    how3Admit: 'قبول',
    how3Refuse: 'رفض',
    hostTitle: 'أنت تقرر من يدخل',
    hostBody:
      'ينتظر الضيوف حتى تقبلهم. اكتم الصوت، أو أزل مشاركاً، أو اقفل الاجتماع متى شئت.',
    hostPoint1: 'غرفة انتظار للضيوف',
    hostPoint2: 'قفل الاجتماع بعد دخول الجميع',
    hostPoint3: 'تسليم الإدارة لمضيف مشارك',
    hostEncryptedNote: 'المكالمات مشفرة أثناء النقل.',
    hostWaitingLabel: 'في الانتظار (1)',
    hostInsideLabel: 'في الاجتماع (3)',
    hostRoleLabel: 'المضيف',
    devicesTitle: 'ابدأ على الحاسوب، وأكمل على آيفون',
    devicesBody:
      'يعمل Meety في المتصفح. أضفه إلى الشاشة الرئيسية أو سطح المكتب لفتحه كتطبيق.',
    devicesInstallLink: 'كيفية التثبيت',
    devicesIosNote:
      'مشاركة الشاشة من آيفون تتطلب iOS 27 أو أحدث.',
    questionsTitle: 'الأسئلة الشائعة',
    q1: 'هل يحتاج الضيوف إلى حساب؟',
    a1: 'لا. يفتحون الرابط ويكتبون أسماءهم ثم ينتظرون موافقة المضيف.',
    q2: 'هل أحتاج لتثبيت أي برنامج؟',
    a2: 'لا. يعمل Meety في المتصفح، والتثبيت اختياري ويتيح الإشعارات على آيفون.',
    q3: 'كم شخصاً يمكنه الانضمام؟',
    a3: 'يمكن انضمام ما يصل إلى 12 شخصاً في الاجتماع.',
    q4: 'هل يمكنني مشاركة شاشة آيفون؟',
    a4: 'نعم، مع iOS 27 أو أحدث. في الإصدارات الأقدم يمكنك مشاهدة الشاشة المشاركة.',
    finalTitle: 'اجتماعك القادم على بُعد رابط واحد',
    footerTagline: 'اجتماعات فيديو مباشرة في متصفحك.',
    themeLabel: 'المظهر',
    themeSystem: 'النظام',
    themeLight: 'فاتح',
    themeDark: 'داكن',
    langLabel: 'اللغة',
    langSystem: 'النظام',
    installDialogTitle: 'تثبيت Meety',
    installTabIphone: 'آيفون',
    installTabPc: 'الحاسوب',
    installIphoneSteps: [
      'افتح Meety في متصفح Safari على آيفون.',
      'اضغط على زر المشاركة أسفل الشاشة.',
      'مرر للأسفل واختر إضافة إلى الشاشة الرئيسية ثم إضافة.',
    ],
    installPcSteps: [
      'افتح Meety في Chrome أو Edge.',
      'انقر على أيقونة التثبيت في شريط العنوان.',
      'أكد التثبيت لفتح Meety في نافذة مستقلة.',
    ],
    closeLabel: 'إغلاق',
  },
};

export function useWelcomeStrings(): WelcomeStrings {
  const pref = useLanguageStore((s) => s.language);
  return TRANSLATIONS[resolveLanguage(pref)];
}

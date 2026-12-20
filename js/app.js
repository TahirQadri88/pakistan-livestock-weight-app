import { PROFILES, ANIMALS, LIMITS, findBreed, estimateWeight, deriveWeights, validateMeasurements } from './estimator.js';
import { send, flush, uuid, ask } from './sync.js';
import { normalizeMobile } from './mobile.js';

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];

/* ---------- storage ---------- */
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch { /* storage unavailable */ } }
};
const HISTORY_LIMIT = 200;
const validRecord = r => r && typeof r === 'object' && Number.isFinite(r.weight) && Number.isFinite(r.girth) && Number.isFinite(r.length) && typeof r.date === 'string';
const readHistory = () => { const a = store.get('plw-history'); return Array.isArray(a) ? a.filter(validRecord) : []; };
const saveRecord = rec => store.set('plw-history', [rec, ...readHistory().filter(r => r.id !== rec.id)].slice(0, HISTORY_LIMIT));

/* ---------- text ---------- */
const TEXT = {
  en: {
    skip: 'Skip to calculator', appName: 'Livestock Weight', history: 'Saved weights', theme: 'Dark mode',
    stepProfile: 'Profile', stepAnimal: 'Animal', stepMeasure: 'Measure', stepResult: 'Result',
    profileTitle: 'Your farm', profileIntro: 'Register free. These details appear on your weight report and are saved with Khyber Traders.',
    guestStart: 'Try as a guest (2 free weights)', guestOver: 'Your 2 free guest weights are used. Register free to keep weighing.',
    welcomeTitle: 'Welcome', welcomeIntro: 'Find the live weight of your animal with only a measuring tape.',
    chooseLang: 'Choose your language', chooseStart: 'How do you want to start?', tileBest: 'Best choice',
    tileRegister: 'Register free', tileRegisterGo: 'Register now', tileGuest: 'Use as a guest', tileGuestGo: 'Try now',
    benefit1: 'Weigh as many animals as you like.', benefit2: 'Every weight is saved, so you can see how each animal is growing.', benefit3: 'Send the weight report on WhatsApp in one tap.',
    benefit4: 'Keep the report as a picture, PDF or Excel file.', benefit5: 'Get updates and useful information on goat, cattle and dairy farming.',
    guestPoint1: 'You can weigh only 2 animals.', guestPoint2: 'Your weights are not saved and cannot be shared.',
    historyShort: 'History', historyOpen: 'See my saved weights ({n})',
    editRecord: 'Correct record', deleteRecord: 'Delete record', editNote: 'You are correcting a saved record. The old weight will be replaced.',
    confirmDeleteRecord: 'Delete this saved weight?', recordDeleted: 'The record is deleted.', recordUpdated: 'The record is corrected.',
    pdfSaved: 'PDF saved.', pdfFailed: 'Could not make the PDF. Please use Image.',
    installTitle: 'Install this app on your phone', installText: 'It opens faster and works without internet.', installGo: 'Install', installLater: 'Not now', installIos: 'Tap the Share button below, then tap Add to Home Screen.', installMenu: 'Open the browser menu, then tap Install app or Add to Home screen.', installLink: 'Install app',
    guestTitle: 'Guest mode', guestUsed: '{n} of {max} free weights used.', guestLock: 'Register free to get unlimited weights, saved history, WhatsApp sharing, picture, PDF and Excel file.',
    signUp: 'Register free', contactOk: 'Khyber Traders may send me updates, useful information on goat, cattle and dairy farming, and product offers on WhatsApp or by phone.',
    promoTitle: 'Need medicine, vaccine or feed supplement for this animal?', promoText: 'Khyber Traders supplies veterinary medicines for cattle, buffalo, sheep and goats across Pakistan.',
    promoShop: 'See products on AnimalHealth.PK', promoAsk: 'Ask us on WhatsApp', promoChannel: 'Useful updates: WhatsApp Channel', promoVideo: 'Farm videos on YouTube', guestHistory: 'Saved weights are for registered farmers. Register free to keep every result here.',
    farm: 'Farm name', owner: 'Owner name', mobile: 'Mobile number', city: 'City', start: 'Start',
    signOut: 'Sign out', forgetFarm: 'Remove this farm from this phone', confirmForget: 'Remove this farm and its saved weights from this phone?',
    continueAs: 'Continue as {farm}', farmSaved: 'Saved on this phone',
    tileRestore: 'I am already registered', tileRestoreText: 'Open your farm and your saved weights with your mobile number.', tileRestoreGo: 'Sign in',
    restoreTitle: 'Sign in with your mobile number', restoreIntro: 'Type the mobile number you used when you registered.', restoreBack: 'Back',
    country: 'Country', phPk: '03XX XXXXXXX', phOther: '+countrycode number', mobileHelpPk: 'Write the number like 0300 1234567.', mobileHelpCc: 'Write your mobile number without the country code.', mobileHelpOther: 'Write the full number, starting with + and the country code.',
    mobileBadCc: 'This mobile number is not correct. Check the country and the number.',
    mobileBad: 'Write the mobile number like 0300 1234567. It must have 11 digits.', welcomeBack: 'Welcome back. {n} saved weights are restored.',
    restoreOk: 'Welcome back. {n} saved weights are restored.', restoreNone: 'This mobile number is not registered. Please register first.', restoreLocked: 'Too many tries. Please try again after one hour.', restoreOffline: 'No internet. Please connect and try again.',
    profileError: 'Please fill in all four farm details.',
    animalTitle: 'Choose the animal', editProfile: 'Edit farm details',
    breedTitle: 'Choose the breed', breedIntro: 'Pick the closest match. Each breed has its own calculation.', changeAnimal: 'Change animal',
    measureTitle: 'Measure the animal', girthShort: 'Chest girth', lengthShort: 'Body length', girth: 'Chest girth (G)', length: 'Body length (L)',
    girthHelp: 'Around the chest, just behind the front legs.', lengthHelp: 'From the point of the shoulder to the pin bone beside the tail.',
    tag: 'Animal tag ID', optional: 'optional', tip: 'Keep the tape level and snug. Do not pull it tight.',
    calc: 'Calculate weight', changeBreed: 'Change breed',
    required: 'Enter this measurement.', invalid: 'Enter a valid number.', range: 'Enter a value between {min} and {max} cm.',
    resultTitle: 'Weight result', report: 'Weight Report', liveWeight: 'Live weight',
    tradeWeight: 'Trade weight', maunds: 'Maunds', meat: 'Meat estimate (~50%)', measurements: 'Girth × Length',
    tagShort: 'Tag ID', noTag: 'No tag', animal: 'Animal', breed: 'Breed', date: 'Date',
    formula: 'Formula', estimation: 'For reference only. Not a scale weight.',
    share: 'Share result', whatsapp: 'WhatsApp', image: 'Image', pdf: 'PDF', csv: 'Excel (CSV)',
    newCalc: 'Weigh another animal', changeMeasure: 'Change measurements',
    farmReport: 'Farm report', pdfReport: 'PDF report', farmReportTitle: 'Farm Weight Report', colNo: 'No.', colGirth: 'Girth', colLength: 'Length', colWeight: 'Weight',
    reportDate: 'Report date', animalsCount: 'Animals', totalWeight: 'Total live weight', avgWeight: 'Average weight', byType: 'By animal type', pageOf: 'Page {n} of {t}', tagWord: 'Tag',
    segRegister: 'Register', segLabel: 'Register or sign in', registered: 'Farm registered.', calcSaved: 'Weight calculated and saved.', calcDone: 'Weight calculated.',
    summary: 'Summary', period: 'Weights period', colType: 'Type', colTotal: 'Total', colAvg: 'Average', colLightest: 'Lightest', colHeaviest: 'Heaviest', subtotal: 'Subtotal', nAnimals: '{n} animals', reportMethod: "Method: Schaeffer's formula.",
    historyTitle: 'Saved weights', clear: 'Delete all', backToCalc: 'Back to calculator',
    noHistory: 'No weights saved yet. Each result you calculate is kept here on this phone.',
    confirmClearHistory: 'Delete all saved weights?',
    alsoFor: 'Includes:',
    source: "Method: Schaeffer's formula, tested on Pakistani cattle and Nili-Ravi buffalo. The breed divisors (D) are this app's own settings.",
    disclaimer: 'For reference only. This is an estimate, not a scale weight. Do not rely on it alone for buying, selling or medicine doses; confirm on a weighing scale or with your vet.',
    copied: 'Result copied. Paste it anywhere.', copyFailed: 'Could not copy. Please use WhatsApp instead.',
    imageSaved: 'Image saved.', imageFailed: 'Could not make the image. Please try PDF.',
    csvSaved: 'Excel file saved.', historyCleared: 'Saved weights cleared.', storageOff: 'This phone is not letting the app save data.',
    shareHeading: 'Pakistan Livestock Weight Result', langSwitch: 'اردو میں دیکھیں'
  },
  ur: {
    skip: 'کیلکولیٹر پر جائیں', appName: 'مویشی کا وزن', history: 'محفوظ وزن', theme: 'ڈارک موڈ',
    stepProfile: 'پروفائل', stepAnimal: 'جانور', stepMeasure: 'ناپ', stepResult: 'نتیجہ',
    profileTitle: 'آپ کا فارم', profileIntro: 'مفت رجسٹر کریں۔ یہ معلومات وزن کی رپورٹ پر آئیں گی اور خیبر ٹریڈرز کے پاس محفوظ ہوں گی۔',
    guestStart: 'مہمان کے طور پر آزمائیں (2 مفت وزن)', guestOver: 'آپ کے 2 مفت وزن استعمال ہو چکے ہیں۔ مزید وزن کے لیے مفت رجسٹر کریں۔',
    welcomeTitle: 'خوش آمدید', welcomeIntro: 'صرف فیتے کی ناپ سے اپنے جانور کا زندہ وزن معلوم کریں۔',
    chooseLang: 'اپنی زبان چنیں', chooseStart: 'آپ کیسے شروع کرنا چاہتے ہیں؟', tileBest: 'بہترین انتخاب',
    tileRegister: 'مفت رجسٹر کریں', tileRegisterGo: 'ابھی رجسٹر کریں', tileGuest: 'بطور مہمان استعمال کریں', tileGuestGo: 'ابھی آزمائیں',
    benefit1: 'جتنے جانور چاہیں، ان کا وزن معلوم کریں۔', benefit2: 'ہر وزن محفوظ رہتا ہے، آپ دیکھ سکتے ہیں کہ جانور کتنا بڑھ رہا ہے۔', benefit3: 'وزن کی رپورٹ ایک بٹن سے واٹس ایپ پر بھیجیں۔',
    benefit4: 'رپورٹ کو تصویر، پی ڈی ایف یا ایکسل فائل میں محفوظ رکھیں۔', benefit5: 'گوٹ فارمنگ، کیٹل فارمنگ اور ڈیری فارمنگ کے بارے میں تازہ خبریں اور مفید معلومات پائیں۔',
    guestPoint1: 'آپ صرف 2 جانوروں کا وزن معلوم کر سکتے ہیں۔', guestPoint2: 'وزن محفوظ نہیں ہوتا اور شیئر نہیں کیا جا سکتا۔',
    historyShort: 'ریکارڈ', historyOpen: 'میرے محفوظ وزن دیکھیں ({n})',
    editRecord: 'ریکارڈ درست کریں', deleteRecord: 'ریکارڈ حذف کریں', editNote: 'آپ ایک محفوظ ریکارڈ درست کر رہے ہیں۔ پرانا وزن بدل جائے گا۔',
    confirmDeleteRecord: 'یہ محفوظ وزن حذف کریں؟', recordDeleted: 'ریکارڈ حذف ہو گیا۔', recordUpdated: 'ریکارڈ درست ہو گیا۔',
    pdfSaved: 'پی ڈی ایف محفوظ ہو گئی۔', pdfFailed: 'پی ڈی ایف نہیں بن سکی۔ تصویر استعمال کریں۔',
    installTitle: 'یہ ایپ فون میں انسٹال کریں', installText: 'یہ جلدی کھلتی ہے اور انٹرنیٹ کے بغیر بھی چلتی ہے۔', installGo: 'انسٹال کریں', installLater: 'ابھی نہیں', installIos: 'نیچے شیئر کا بٹن دبائیں، پھر ہوم اسکرین میں شامل کریں کو دبائیں۔', installMenu: 'براؤزر کا مینو کھولیں، پھر ایپ انسٹال کریں یا ہوم اسکرین میں شامل کریں کو دبائیں۔', installLink: 'ایپ انسٹال کریں',
    guestTitle: 'مہمان موڈ', guestUsed: '{max} میں سے {n} مفت وزن استعمال ہو چکے۔', guestLock: 'لامحدود وزن، محفوظ ریکارڈ، واٹس ایپ شیئر، تصویر، پی ڈی ایف اور ایکسل فائل کے لیے مفت رجسٹر کریں۔',
    signUp: 'مفت رجسٹر کریں', contactOk: 'خیبر ٹریڈرز مجھے واٹس ایپ یا فون پر گوٹ فارمنگ، کیٹل فارمنگ اور ڈیری فارمنگ کی مفید معلومات، تازہ خبریں اور مصنوعات کی آفرز بھیج سکتا ہے۔',
    promoTitle: 'اس جانور کے لیے دوا، ویکسین یا فیڈ سپلیمنٹ چاہیے؟', promoText: 'خیبر ٹریڈرز پورے پاکستان میں گائے، بھینس، بھیڑ اور بکری کی ویٹرنری ادویات فراہم کرتا ہے۔',
    promoShop: 'ہماری ویب سائٹ پر مصنوعات دیکھیں', promoAsk: 'واٹس ایپ پر ہم سے پوچھیں', promoChannel: 'مفید معلومات: واٹس ایپ چینل', promoVideo: 'یوٹیوب پر فارم ویڈیوز', guestHistory: 'محفوظ وزن صرف رجسٹرڈ فارمرز کے لیے ہیں۔ ہر نتیجہ یہاں رکھنے کے لیے مفت رجسٹر کریں۔',
    farm: 'فارم کا نام', owner: 'مالک کا نام', mobile: 'موبائل نمبر', city: 'شہر', start: 'شروع کریں',
    signOut: 'سائن آؤٹ کریں', forgetFarm: 'اس فارم کو اس فون سے ہٹا دیں', confirmForget: 'کیا اس فارم اور اس کے محفوظ وزن کو اس فون سے ہٹا دیں؟',
    continueAs: '{farm} کے ساتھ جاری رکھیں', farmSaved: 'اس فون پر محفوظ ہے',
    tileRestore: 'میں پہلے سے رجسٹرڈ ہوں', tileRestoreText: 'اپنا موبائل نمبر لکھ کر اپنا فارم اور محفوظ وزن دوبارہ کھولیں۔', tileRestoreGo: 'سائن ان کریں',
    restoreTitle: 'موبائل نمبر سے سائن ان کریں', restoreIntro: 'رجسٹر کرتے وقت جو موبائل نمبر دیا تھا وہ لکھیں۔', restoreBack: 'واپس جائیں',
    country: 'ملک', phPk: '03XX XXXXXXX', phOther: '+ملک کا کوڈ اور نمبر', mobileHelpPk: 'نمبر اس طرح لکھیں: ⁦0300 1234567⁩۔', mobileHelpCc: 'اپنا موبائل نمبر ملک کے کوڈ کے بغیر لکھیں۔', mobileHelpOther: 'پورا نمبر لکھیں، جو + اور ملک کے کوڈ سے شروع ہو۔',
    mobileBadCc: 'یہ موبائل نمبر درست نہیں ہے۔ ملک اور نمبر دیکھ لیں۔',
    mobileBad: 'موبائل نمبر اس طرح لکھیں: ⁦0300 1234567⁩۔ اس میں 11 ہندسے ہونے چاہییں۔', welcomeBack: 'خوش آمدید۔ آپ کے {n} محفوظ وزن واپس آ گئے ہیں۔',
    restoreOk: 'خوش آمدید۔ آپ کے {n} محفوظ وزن واپس آ گئے ہیں۔', restoreNone: 'یہ موبائل نمبر رجسٹرڈ نہیں ہے۔ براہ کرم پہلے رجسٹر کریں۔', restoreLocked: 'بہت زیادہ کوششیں ہو گئیں۔ براہ کرم ایک گھنٹے بعد دوبارہ کوشش کریں۔', restoreOffline: 'انٹرنیٹ نہیں ہے۔ براہ کرم جڑیں اور دوبارہ کوشش کریں۔',
    profileError: 'براہ کرم فارم کی چاروں معلومات مکمل کریں۔',
    animalTitle: 'جانور منتخب کریں', editProfile: 'فارم کی معلومات بدلیں',
    breedTitle: 'نسل منتخب کریں', breedIntro: 'قریب ترین نسل چنیں۔ ہر نسل کا حساب الگ ہے۔', changeAnimal: 'جانور بدلیں',
    measureTitle: 'جانور کی ناپ لیں', girthShort: 'سینے کی گھیرائی', lengthShort: 'جسم کی لمبائی', girth: 'سینے کی گھیرائی (G)', length: 'جسم کی لمبائی (L)',
    girthHelp: 'اگلی ٹانگوں کے پیچھے سینے کے گرد ناپ لیں۔', lengthHelp: 'کندھے کی نوک سے دم کے پاس والی ہڈی تک ناپ لیں۔',
    tag: 'جانور کا ٹیگ نمبر', optional: 'اختیاری', tip: 'فیتہ سیدھا اور ہلکا کسا ہوا رکھیں، زیادہ نہ کھینچیں۔',
    calc: 'وزن نکالیں', changeBreed: 'نسل بدلیں',
    required: 'یہ ناپ درج کریں۔', invalid: 'درست عدد درج کریں۔', range: 'ناپ {min} سے {max} سینٹی میٹر کے درمیان ہونی چاہیے۔',
    resultTitle: 'وزن کا نتیجہ', report: 'وزن کی رپورٹ', liveWeight: 'زندہ وزن',
    tradeWeight: 'تجارتی وزن', maunds: 'من', meat: 'گوشت کا تخمینہ (50 فیصد)', measurements: 'گھیرائی × لمبائی',
    tagShort: 'ٹیگ نمبر', noTag: 'ٹیگ نہیں', animal: 'جانور', breed: 'نسل', date: 'تاریخ',
    formula: 'فارمولا', estimation: 'صرف اندازے کے لیے۔ یہ کانٹے کا وزن نہیں۔',
    share: 'نتیجہ شیئر کریں', whatsapp: 'واٹس ایپ', image: 'تصویر', pdf: 'پی ڈی ایف', csv: 'ایکسل فائل',
    newCalc: 'دوسرے جانور کا وزن', changeMeasure: 'ناپ بدلیں',
    farmReport: 'فارم رپورٹ', pdfReport: 'پی ڈی ایف رپورٹ', farmReportTitle: 'فارم وزن رپورٹ', colNo: 'نمبر', colGirth: 'گھیرائی', colLength: 'لمبائی', colWeight: 'وزن',
    reportDate: 'رپورٹ کی تاریخ', animalsCount: 'جانور', totalWeight: 'کل زندہ وزن', avgWeight: 'اوسط وزن', byType: 'جانور کی قسم', pageOf: 'صفحہ {n} از {t}', tagWord: 'ٹیگ نمبر',
    segRegister: 'رجسٹر کریں', segLabel: 'رجسٹر کریں یا سائن ان کریں', registered: 'فارم رجسٹر ہو گیا۔', calcSaved: 'وزن نکال کر محفوظ کر لیا گیا۔', calcDone: 'وزن نکل آیا۔',
    summary: 'خلاصہ', period: 'وزن کی مدت', colType: 'قسم', colTotal: 'کل', colAvg: 'اوسط', colLightest: 'سب سے ہلکا', colHeaviest: 'سب سے بھاری', subtotal: 'ذیلی کل', nAnimals: '{n} جانور', reportMethod: 'طریقہ: شیفر فارمولا۔',
    historyTitle: 'محفوظ وزن', clear: 'سب حذف کریں', backToCalc: 'کیلکولیٹر پر واپس',
    noHistory: 'ابھی کوئی وزن محفوظ نہیں۔ ہر نتیجہ اسی فون میں یہاں محفوظ ہوتا ہے۔',
    confirmClearHistory: 'تمام محفوظ وزن حذف کریں؟',
    alsoFor: 'شامل نسلیں:',
    source: 'طریقہ: شیفر فارمولا، جو پاکستانی گائے اور نیلی راوی بھینس پر جانچا گیا ہے۔ نسل کے حساب سے تقسیم کا عدد اس ایپ کی اپنی ترتیب ہے۔',
    disclaimer: 'صرف اندازے کے لیے۔ یہ کانٹے کا وزن نہیں۔ خرید و فروخت یا دوا کی خوراک کے لیے صرف اسی پر انحصار نہ کریں؛ کانٹے پر وزن کریں یا اپنے ویٹرنری ڈاکٹر سے تصدیق کریں۔',
    copied: 'نتیجہ کاپی ہو گیا۔ کہیں بھی پیسٹ کریں۔', copyFailed: 'کاپی نہیں ہو سکا۔ براہ کرم واٹس ایپ استعمال کریں۔',
    imageSaved: 'تصویر محفوظ ہو گئی۔', imageFailed: 'تصویر نہیں بن سکی۔ براہ کرم پی ڈی ایف آزمائیں۔',
    csvSaved: 'ایکسل فائل محفوظ ہو گئی۔', historyCleared: 'محفوظ وزن صاف ہو گئے۔', storageOff: 'یہ فون ایپ کو ڈیٹا محفوظ نہیں کرنے دے رہا۔',
    shareHeading: 'مویشی کے وزن کا نتیجہ', langSwitch: 'Switch to English'
  }
};
// Where the tape goes on each outline, in % of the picture (animal faces right).
// gx: girth line; gt-gb: its top and bottom; ly: height of the length line; lx0-lx1: tail base to shoulder point.
const GUIDES = {
  cattle: { ar: 1.208, gx: 47, gt: 21, gb: 61, ly: 31, lx0: 5, lx1: 69 },
  buffalo: { ar: 1.332, gx: 46, gt: 14, gb: 56, ly: 26, lx0: 14, lx1: 64 },
  sheep: { ar: 1.341, gx: 58, gt: 17, gb: 68, ly: 32, lx0: 7, lx1: 73 },
  goat: { ar: 1.089, gx: 52, gt: 31, gb: 64, ly: 41, lx0: 10, lx1: 73 }
};
const BRAND = { name: 'Khyber Traders', site: 'AnimalHealth.PK', phones: ['0335 2999006', '0310-2999262'] };

/* ---------- state ---------- */
const state = {
  lang: document.documentElement.lang === 'ur' ? 'ur' : 'en',
  profile: store.get('plw-profile'),
  guest: { on: false, used: 0, ...store.get('plw-guest') },
  animal: null, breed: null, result: null,
  screen: null, returnTo: 'animal', signupOpen: false, restoreOpen: false
};
const GUEST_LIMIT = 2;
const isGuest = () => !state.profile && state.guest.on;
const guestLeft = () => Math.max(0, GUEST_LIMIT - (Number(state.guest.used) || 0));
const L = (k, vars) => { let s = TEXT[state.lang][k] ?? TEXT.en[k] ?? k; if (vars) for (const [n, v] of Object.entries(vars)) s = s.replace(`{${n}}`, v); return s; };
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Number(n).toFixed(2);
const dateFmt = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true });
const fmtDate = iso => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : dateFmt.format(d); };
const animalKeyOf = r => r.animalKey || ANIMALS.find(k => PROFILES[k].en === r.animal) || null;
const animalName = r => { const k = animalKeyOf(r); return k ? PROFILES[k][state.lang] : (r.animal || ''); };
const breedName = r => (state.lang === 'ur' && r.breedUr) ? r.breedUr : (r.breed || '');

/* ---------- toast ---------- */
let toastTimer;
const TICK_SVG = '<svg class="tick" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" pathLength="1"/><path d="M7.5 12.5l3 3 6-6.5" pathLength="1"/></svg>';
function toast(msg, tick = false) {
  const el = $('#toast');
  el.textContent = ''; // a fresh tick each time, so its drawing animation restarts
  if (tick) el.insertAdjacentHTML('beforeend', TICK_SVG);
  const span = document.createElement('span'); span.textContent = msg; el.append(span); el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
}

// Says something to screen readers through the toast's live region without showing the toast.
function announce(msg) { const el = $('#toast'); clearTimeout(toastTimer); el.classList.remove('show'); el.textContent = msg; }
// A button that waits for something: disabled, label kept for screen readers, ring in the middle.
// A second tap while it is busy does nothing; the state is always cleared, also after an error.
const isBusy = btn => btn.getAttribute('aria-busy') === 'true';
async function busy(btn, task) {
  if (isBusy(btn)) return;
  btn.setAttribute('aria-busy', 'true'); btn.classList.add('is-busy'); btn.disabled = true;
  try { return await task(); }
  finally { btn.disabled = false; btn.classList.remove('is-busy'); btn.removeAttribute('aria-busy'); }
}

/* ---------- navigation ---------- */
const STEP_OF = { profile: 'profile', animal: 'animal', breed: 'animal', measure: 'measure', result: 'result' };
const STEP_ORDER = ['profile', 'animal', 'measure', 'result'];
function reachable(screen) {
  if (!state.profile && ['animal', 'breed', 'measure'].includes(screen) && (!state.guest.on || !guestLeft())) return 'profile';
  if (screen === 'breed') return state.animal ? screen : 'animal';
  if (screen === 'measure') return findBreed(state.animal, state.breed) ? screen : 'animal';
  if (screen === 'result') return state.result ? screen : 'animal';
  if (screen === 'result' && !state.profile && !state.guest.on) return 'profile';
  return screen;
}
function show(screen, { push = true, focus = true } = {}) {
  screen = reachable(screen);
  if (screen === 'history' && state.screen !== 'history') state.returnTo = state.screen || 'animal';
  state.screen = screen;
  for (const s of $$('.screen')) s.hidden = s.dataset.screen !== screen;
  const step = STEP_OF[screen], idx = STEP_ORDER.indexOf(step);
  $('#steps').hidden = !step;
  $$('#steps li').forEach((li, i) => {
    li.classList.toggle('done', idx > i); li.classList.toggle('current', idx === i);
    if (idx === i) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
  });
  if (screen === 'history') renderHistory();
  if (screen === 'profile') refreshGuest();
  $('#editNote').hidden = !state.editId;
  const saved = state.profile ? readHistory().length : 0;
  $('#historyOpen').hidden = !saved; $('#historyOpenLabel').textContent = L('historyOpen', { n: saved });
  if (push) history.pushState({ screen }, '');
  window.scrollTo(0, 0);
  if (focus) [...$$(`[data-screen="${screen}"] h1`)].find(h => h.offsetParent)?.focus({ preventScroll: true });
}
window.addEventListener('popstate', e => show(e.state?.screen || (state.profile ? 'animal' : 'profile'), { push: false }));

/* ---------- guest mode ---------- */
// A visitor may try two weights without signing up. Sharing, exports and history stay locked
// until the farm details are filled in. The count is kept on the phone only.
function refreshGuest() {
  const guest = isGuest(), over = !state.profile && !guestLeft();
  $('#guestBtn').hidden = Boolean(state.profile) || over;
  $('#guestNote').hidden = !over; $('#signOut').hidden = !state.profile;
  // First visit: the welcome tiles. The sign-up form opens from the Register tile.
  const welcome = !state.profile && !state.signupOpen && !state.restoreOpen, restoring = !state.profile && state.restoreOpen;
  $('#welcome').hidden = !welcome; $('#restore').hidden = !restoring; $('#signup').hidden = welcome || restoring;
  const saved = state.profile ? null : store.get('plw-saved-farm');
  $('#continueWrap').hidden = !saved?.farm;
  if (saved?.farm) { $('#continueName').innerHTML = esc(L('continueAs', { farm: '\u0001' })).replace('\u0001', `<bdi>${esc(saved.farm)}</bdi>`); $('#continueSub').innerHTML = `<bdi>${esc(saved.owner)}</bdi> · <bdi>${esc(saved.city)}</bdi>`; }
  syncSeg();
  $('#farmCard').hidden = !state.profile;
  if (state.profile) { $('#farmCardName').innerHTML = `<bdi>${esc(state.profile.farm)}</bdi>`; $('#farmCardSub').innerHTML = `<bdi>${esc(state.profile.owner)}</bdi> · <bdi>${esc(state.profile.city)}</bdi>`; }
  $('#guestTile').hidden = over; $('#welcomeOver').hidden = !over;
  for (const b of $$('.lang-tile')) b.setAttribute('aria-pressed', String(b.dataset.lang === state.lang));
  $('#guestLock').hidden = !guest;
  for (const id of ['shareBtn', 'whatsappBtn', 'imageBtn', 'pdfBtn', 'csvBtn']) $('#' + id).hidden = guest;
  $('#newBtn').hidden = guest && !guestLeft();
  $('#guestUsed').textContent = L('guestUsed', { n: GUEST_LIMIT - guestLeft(), max: GUEST_LIMIT });
  $('#editProfileLabel').textContent = L(state.profile ? 'editProfile' : 'signUp');
  document.body.classList.toggle('guest', guest);
}

/* ---------- language & theme ---------- */
function applyLanguage() {
  const ur = state.lang === 'ur', root = document.documentElement;
  root.lang = state.lang; root.dir = ur ? 'rtl' : 'ltr';
  for (const el of $$('[data-i18n]')) el.textContent = L(el.dataset.i18n);
  for (const el of $$('[data-i18n-label]')) el.setAttribute('aria-label', L(el.dataset.i18nLabel));
  const lb = $('#langBtn');
  lb.setAttribute('aria-label', L('langSwitch'));
  lb.firstElementChild.textContent = ur ? 'English' : 'اردو';
  lb.firstElementChild.lang = ur ? 'en' : 'ur';
  $('#steps').setAttribute('aria-label', ur ? 'پیش رفت' : 'Progress');
  renderAnimals(); renderBreeds(); renderContext(); refreshGuest(); mobileHints();
  if (state.result) renderResult();
  if (state.screen === 'history') renderHistory();
}
$('#langBtn').addEventListener('click', () => { state.lang = state.lang === 'en' ? 'ur' : 'en'; store.set('plw-lang', state.lang); applyLanguage(); });
function syncTheme() { $('#themeBtn').setAttribute('aria-pressed', String(document.documentElement.dataset.theme === 'dark')); }
$('#themeBtn').addEventListener('click', () => {
  const root = document.documentElement, dark = root.dataset.theme !== 'dark';
  if (dark) root.dataset.theme = 'dark'; else delete root.dataset.theme;
  store.set('plw-dark', dark); syncTheme();
});

/* ---------- profile ---------- */
const PROFILE_FIELDS = ['farm', 'owner', 'mobile', 'city'];
function fillProfile() {
  for (const f of PROFILE_FIELDS) $('#' + f).value = state.profile?.[f] || '';
  const m = state.profile?.mobile;
  if (m) {   // show the country and the national part, so the form reads like what was typed
    const cc = state.profile.cc ?? ccOf(m);
    $('#country').value = $('#rCountry').value = cc; store.set('plw-cc', cc); mobileHints();
    $('#mobile').value = cc === '92' || !cc ? m : m.slice(1 + cc.length);
  }
  mobileHints();
  $('#contactOk').checked = state.profile?.contactOk !== false;
}
// Mobile numbers: the shared rule is in mobile.js. Countries are proper names, so they stay in English.
const COUNTRIES = [['92', 'Pakistan +92'], ['971', 'UAE +971'], ['966', 'Saudi Arabia +966'], ['974', 'Qatar +974'], ['968', 'Oman +968'], ['965', 'Kuwait +965'], ['973', 'Bahrain +973'],
  ['93', 'Afghanistan +93'], ['91', 'India +91'], ['880', 'Bangladesh +880'], ['98', 'Iran +98'], ['44', 'UK +44'], ['1', 'USA / Canada +1'], ['61', 'Australia +61'], ['60', 'Malaysia +60'], ['90', 'Turkey +90'], ['', 'Other country']];
const ccOf = m => m?.startsWith('+') ? (COUNTRIES.map(c => c[0]).filter(c => c && m.startsWith('+' + c)).sort((a, b) => b.length - a.length)[0] ?? '') : '92';
const cleanMobile = (cc, v) => normalizeMobile(cc, v)?.mobile ?? null;
const sameMobile = (a, b) => { const x = normalizeMobile('92', a), y = normalizeMobile('92', b); return Boolean(x && y && x.n === y.n); };
function mobileHint(sel, input, help) {
  const cc = $(sel).value;
  input.placeholder = L(cc === '92' ? 'phPk' : cc ? 'mobile' : 'phOther');
  $(help).textContent = L(cc === '92' ? 'mobileHelpPk' : cc ? 'mobileHelpCc' : 'mobileHelpOther');
}
const mobileBadKey = cc => cc === '92' ? 'mobileBad' : 'mobileBadCc';
for (const [sel, inp, help] of [['#country', '#mobile', '#mobileHelp'], ['#rCountry', '#rMobile', '#rHelp']]) {
  const el = $(sel); el.innerHTML = COUNTRIES.map(([v, t]) => `<option value="${v}">${t}</option>`).join('');
  el.value = store.get('plw-cc') ?? '92'; if (el.selectedIndex < 0) el.value = '92';
  el.addEventListener('change', () => { store.set('plw-cc', el.value); $('#country').value = $('#rCountry').value = el.value; mobileHints(); });
  for (const ev of ['pointerdown', 'keydown']) el.addEventListener(ev, () => ccLabels(el, true));
  el.addEventListener('blur', () => ccLabels(el, false));
}
function ccLabels(el, open) {
  for (const o of el.options) o.textContent = open || !o.selected ? COUNTRIES.find(c => c[0] === o.value)[1] : (o.value ? '+' + o.value : 'Other');
}
function mobileHints() { mobileHint('#country', $('#mobile'), '#mobileHelp'); mobileHint('#rCountry', $('#rMobile'), '#rHelp'); ccLabels($('#country'), false); ccLabels($('#rCountry'), false); }
// Adds restored records to this phone's history (by id, newest first) and takes over the farmer's id.
function adoptFarm(id, calcs, profile) {
  const back = (calcs || []).flatMap(c => {
    const b = PROFILES[c.animal] && findBreed(c.animal, c.breed); if (!b) return [];
    return [{ id: c.id, date: c.at, profile: { ...profile }, animalKey: c.animal, breedKey: b.key, animal: PROFILES[c.animal].en, breed: b.en, breedUr: b.ur, tag: c.tag || '', girth: c.girth, length: c.length, density: c.density, weight: c.weight }];
  }).filter(validRecord);
  const have = readHistory(), ids = new Set(have.map(r => r.id));
  store.set('plw-history', [...have, ...back.filter(r => !ids.has(r.id))].sort((a, b) => Date.parse(b.date) - Date.parse(a.date)).slice(0, HISTORY_LIMIT));
  store.set('plw-id', id); state.profile = profile; state.guest.on = false; store.set('plw-guest', state.guest);
  if (!store.set('plw-profile', profile)) toast(L('storageOff'));
  store.del('plw-saved-farm');
  return back.length;
}
$('#profileForm').addEventListener('submit', async e => {
  e.preventDefault();
  if (isBusy($('#profileSubmit'))) return;
  const p = Object.fromEntries(PROFILE_FIELDS.map(f => [f, $('#' + f).value.trim()]));
  const missing = PROFILE_FIELDS.filter(f => !p[f]);
  const err = $('#profileError'), cc = $('#country').value, mobile = p.mobile && cleanMobile(cc, p.mobile);
  if (!missing.length && !mobile) missing.push('mobile');
  for (const f of PROFILE_FIELDS) $('#' + f).setAttribute('aria-invalid', String(missing.includes(f)));
  const mErr = $('#mobileError'), badMobile = missing.length === 1 && p.mobile && !mobile;
  err.hidden = mErr.hidden = true;
  if (missing.length) { const box = badMobile ? mErr : err; box.textContent = L(badMobile ? mobileBadKey(cc) : 'profileError'); box.hidden = false; $('#' + missing[0]).focus(); return; }
  p.mobile = mobile; p.cc = cc; $('#mobile').value = cc === '92' || !cc ? mobile : mobile.slice(1 + cc.length); store.set('plw-cc', cc); p.contactOk = $('#contactOk').checked;
  const fresh = !state.profile, saved = fresh && store.get('plw-saved-farm');
  // A different mobile number than the saved farm means a different farmer; the same number continues that farm.
  if (saved) { if (!sameMobile(saved.mobile, mobile)) wipeFarm(); else store.del('plw-saved-farm'); }
  let back = null;
  // A new registration first asks the server whether this mobile number already has a farm (a new phone).
  if (fresh && !saved && navigator.onLine) {
    await busy($('#profileSubmit'), async () => {
      try { const r = await ask('/v1/restore', { mobile }, 5000); if (r.status === 200 && r.data?.farmer?.id) back = r.data; } catch { /* offline: register as new */ }
    });
  }
  if (back) { const n = adoptFarm(back.farmer.id, back.calcs, p); toast(L('welcomeBack', { n }), true); }
  else { state.profile = p; state.guest.on = false; store.set('plw-guest', state.guest); if (!store.set('plw-profile', p)) toast(L('storageOff')); else if (fresh) toast(L('registered'), true); }
  syncFarmer();
  // A guest who signs up keeps the weight they just calculated.
  if (state.result && !state.result.profile?.farm) { state.result.profile = { ...p }; saveRecord(state.result); renderResult(); refreshGuest(); show('result'); return; }
  refreshGuest(); show('animal');
});
function syncFarmer() {
  if (!state.profile) return;
  let id = store.get('plw-id'); if (!id) { id = uuid(); store.set('plw-id', id); }
  const body = { id, ...state.profile, lang: state.lang }, mark = JSON.stringify(body);
  if (store.get('plw-sent') === mark) return;
  send('/v1/farmer', body); store.set('plw-sent', mark);
}
for (const b of $$('.lang-tile')) b.addEventListener('click', () => { state.lang = b.dataset.lang; store.set('plw-lang', state.lang); applyLanguage(); });
$('#registerTile').addEventListener('click', () => { state.signupOpen = true; show('profile', { push: false }); });
$('#guestTile').addEventListener('click', () => $('#guestBtn').click());
$('#guestBtn').addEventListener('click', () => { state.guest.on = true; store.set('plw-guest', state.guest); refreshGuest(); show('animal'); });
// Removes everything kept for one farmer on this phone (so a different farmer can register cleanly).
const wipeFarm = () => { for (const k of ['plw-saved-farm', 'plw-history', 'plw-sent', 'plw-id']) store.del(k); };
function resetFarmState() {
  Object.assign(state, { profile: null, animal: null, breed: null, result: null, signupOpen: false, restoreOpen: false });
  fillProfile(); $('#measureForm').reset(); renderAnimals(); refreshGuest();
}
$('#signOut').addEventListener('click', () => {
  if (state.profile) store.set('plw-saved-farm', state.profile);
  store.del('plw-profile'); resetFarmState();
  show('profile');
});
$('#continueTile').addEventListener('click', () => {
  const p = store.get('plw-saved-farm'); if (!p?.farm) return;
  state.profile = p; state.guest.on = false; store.set('plw-profile', p); store.del('plw-saved-farm');
  fillProfile(); syncFarmer(); refreshGuest(); show('animal');
});
$('#forgetFarm').addEventListener('click', () => {
  if (!confirm(L('confirmForget'))) return;
  wipeFarm(); refreshGuest();
});
$('#restoreTile').addEventListener('click', () => { state.restoreOpen = true; state.signupOpen = false; $('#restoreError').hidden = true; show('profile', { push: false }); });
$('#restoreBack').addEventListener('click', () => { state.restoreOpen = false; show('profile', { push: false }); });
$('#restoreForm').addEventListener('submit', async e => {
  e.preventDefault();
  const btn = $('#restoreSubmit'); if (isBusy(btn)) return;
  const err = $('#restoreError'), cc = $('#rCountry').value, mobile = cleanMobile(cc, $('#rMobile').value), fail = k => { err.textContent = L(k); err.hidden = false; };
  if (!mobile) return fail(mobileBadKey(cc));
  err.hidden = true;
  await busy(btn, async () => {
    let res; try { res = await ask('/v1/restore', { mobile }, 8000); } catch { return fail('restoreOffline'); }
    const f = res.data?.farmer;
    if (res.status === 404) return fail('restoreNone');
    if (res.status === 429) return fail('restoreLocked');
    if (res.status === 400) return fail(mobileBadKey(cc));
    if (res.status !== 200 || !f?.id) return fail('restoreOffline');
    const profile = { farm: f.farm, owner: f.owner, mobile: f.mobile, city: f.city, cc: ccOf(f.mobile), contactOk: f.contactOk !== false };
    const n = adoptFarm(f.id, res.data.calcs, profile);
    store.set('plw-sent', JSON.stringify({ id: f.id, ...profile, lang: state.lang }));   // the server already has these details
    $('#rMobile').value = ''; state.restoreOpen = false; fillProfile(); refreshGuest(); show('animal');
    toast(L('restoreOk', { n }), true);
  });
});
// Register | I am already registered: same screen, the typed mobile number goes with the user.
function syncSeg() {
  for (const seg of $$('.seg')) for (const b of $$('.seg-btn', seg)) {
    const on = (b.dataset.mode === 'restore') === state.restoreOpen;
    b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1;
  }
  $('#segSignup').hidden = Boolean(state.profile);
}
function switchMode(mode) {
  const toRestore = mode === 'restore';
  if (toRestore === state.restoreOpen) return;
  const from = toRestore ? ['#mobile', '#country'] : ['#rMobile', '#rCountry'], to = toRestore ? ['#rMobile', '#rCountry'] : ['#mobile', '#country'];
  if ($(from[0]).value.trim()) { $(to[0]).value = $(from[0]).value; $(to[1]).value = $(from[1]).value; mobileHints(); }
  state.restoreOpen = toRestore; state.signupOpen = !toRestore; $('#restoreError').hidden = true;
  show('profile', { push: false, focus: false });
  $(toRestore ? '#rMobile' : '#farm').focus({ preventScroll: true });
}
for (const seg of $$('.seg')) {
  seg.addEventListener('click', e => { const b = e.target.closest('.seg-btn'); if (b) switchMode(b.dataset.mode); });
  seg.addEventListener('keydown', e => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault(); switchMode(state.restoreOpen ? 'register' : 'restore');
    $('.seg-btn[aria-selected=true]', $(state.restoreOpen ? '#segRestore' : '#segSignup')).focus();
  });
}

/* ---------- animal & breed ---------- */
function renderAnimals() {
  const ur = state.lang === 'ur';
  $('#animalGrid').innerHTML = ANIMALS.map(key => {
    const p = PROFILES[key];
    return `<button type="button" class="animal-card${state.animal === key ? ' selected' : ''}" data-animal="${key}" aria-pressed="${state.animal === key}">
      <span class="art"><img src="./assets/animals/photos/${key}.webp" width="560" height="420" alt="" decoding="async"></span>
      <strong lang="${ur ? 'ur' : 'en'}">${esc(ur ? p.ur : p.en)}</strong>
      <small lang="${ur ? 'en' : 'ur'}">${esc(ur ? p.en : p.ur)}</small>
    </button>`;
  }).join('');
}
$('#animalGrid').addEventListener('click', e => {
  const card = e.target.closest('[data-animal]'); if (!card) return;
  if (state.animal !== card.dataset.animal) state.breed = null;
  state.animal = card.dataset.animal;
  renderAnimals(); renderBreeds(); show('breed');
});
// Other common Pakistani breeds that use each profile. Names only: the divisors stay in estimator.js.
const ALSO = {
  cattle: {
    sahiwal: { en: 'Sahiwal, Cholistani, Red Sindhi, Tharparkar, Dhanni, Bhagnari (Sibi), Dajal, Rojhan, Lohani, Achai, Brahman, Gir, Nelore, Guzera and their crosses', ur: 'ساہیوال، چولستانی، ریڈ سندھی، تھرپارکر، دھنی، بھاگ ناڑی (سبی)، داجل، روجھان، لوہانی، اچئی، براہمن، گیر، نیلور، گزیرا اور ان کی کراس' },
    crossbred: { en: 'Friesian, Holstein, Jersey cross, Australian, Angus, Wagyu and other beef crosses', ur: 'فریزین، ہولسٹین، جرسی کراس، آسٹریلین، اینگس، واگیو اور دوسری بیف کراس' },
    general: { en: 'Mixed desi cattle', ur: 'ملی جلی دیسی گائے' }
  },
  buffalo: {
    'nili-ravi': { en: 'Nili-Ravi, Kundi', ur: 'نیلی راوی، کُنڈی' },
    general: { en: 'Azi Kheli and other local buffalo', ur: 'ازی خیلی اور دوسری مقامی بھینسیں' }
  },
  sheep: {
    'lohi-kajli': { en: 'Lohi, Kajli', ur: 'لوہی، کاجلی' },
    dumba: { en: 'Balkhi, Baluchi, Waziri, Hashtnagri', ur: 'بلخی، بلوچی، وزیری، ہشت نگری' },
    general: { en: 'Thalli, Kachhi, Dorper cross and mixed desi sheep', ur: 'تھلی، کچھی، ڈورپر کراس اور ملی جلی دیسی بھیڑ' }
  },
  goat: {
    teddy: { en: 'Teddy, Barbari', ur: 'ٹیڈی، بربری' },
    'beetal-rajanpuri': { en: 'Beetal, Rajanpuri, Kamori, Nachi, Dera Din Panah, Makhi Cheeni', ur: 'بیٹل، راجن پوری، کاموری، ناچی، ڈیرہ دین پناہ، مکھی چینی' },
    general: { en: 'Boer, Saanen, their crosses and mixed desi goats', ur: 'بوئر، سانن، ان کی کراس اور ملی جلی دیسی بکریاں' }
  }
};
function renderBreeds() {
  const p = PROFILES[state.animal], ur = state.lang === 'ur';
  $('#breedGrid').innerHTML = !p ? '' : p.breeds.map(b =>
    `<button type="button" class="breed-card${state.breed === b.key ? ' selected' : ''}" data-breed="${b.key}" aria-pressed="${state.breed === b.key}">
      <span class="breed-names"><strong lang="${ur ? 'ur' : 'en'}">${esc(ur ? b.ur : b.en)}</strong><small lang="${ur ? 'en' : 'ur'}">${esc(ur ? b.en : b.ur)}</small>${ALSO[state.animal]?.[b.key] ? `<small class="also" lang="${ur ? 'ur' : 'en'}">${L('alsoFor')} ${esc(ALSO[state.animal][b.key][ur ? 'ur' : 'en'])}</small>` : ''}</span>
      <span class="divisor" dir="ltr">D ${b.d}</span>
    </button>`).join('');
}
$('#breedGrid').addEventListener('click', e => {
  const card = e.target.closest('[data-breed]'); if (!card) return;
  state.breed = card.dataset.breed;
  renderBreeds(); renderContext(); show('measure', { focus: false });
  $('#girth').focus({ preventScroll: true });
});
function renderContext() {
  const p = PROFILES[state.animal], b = findBreed(state.animal, state.breed);
  $('#context').innerHTML = !p || !b ? '' :
    `<span class="pill solid">${esc(p[state.lang])}</span><span class="pill">${esc(b[state.lang])}</span><span class="pill mono" dir="ltr">G² × L ÷ ${b.d}</span>`;
  const box = $('#diagram'), g = GUIDES[state.animal];
  box.hidden = !p || !b || !g; if (box.hidden) return;
  const pic = $('.diagram-pic', box), set = (sel, props) => { for (const [k, v] of Object.entries(props)) $(sel, box).style.setProperty(k, v + '%'); };
  pic.style.aspectRatio = String(g.ar);
  $('.sil', pic).className = `sil sil-${state.animal}`;
  set('.g-line', { left: g.gx, top: g.gt - 6, height: g.gb - g.gt + 12 });
  set('.l-line', { left: g.lx0, top: g.ly, width: g.lx1 - g.lx0 });
}

/* ---------- measurements ---------- */
function showFieldErrors(errors) {
  for (const key of ['girth', 'length']) {
    const input = $('#' + key), msg = $(`#${key}Error`), code = errors[key];
    input.setAttribute('aria-invalid', String(Boolean(code)));
    msg.hidden = !code;
    msg.textContent = code ? L(code, LIMITS[key]) : '';
  }
}
$('#measureForm').addEventListener('submit', e => {
  e.preventDefault();
  const values = { girth: $('#girth').value, length: $('#length').value };
  const errors = validateMeasurements(values);
  showFieldErrors(errors);
  const firstBad = ['girth', 'length'].find(k => errors[k]);
  if (firstBad) { $('#' + firstBad).focus(); return; }
  const b = findBreed(state.animal, state.breed);
  if (!b) { show('animal'); return; }
  const g = Number(values.girth), l = Number(values.length);
  const weight = Number(fmt(estimateWeight(state.animal, state.breed, g, l)));
  const old = state.editId ? readHistory().find(h => h.id === state.editId) : null;
  state.editId = null;
  state.result = {
    id: old ? old.id : uuid(),
    date: old ? old.date : new Date().toISOString(), profile: old?.profile?.farm ? old.profile : { ...state.profile },
    animalKey: state.animal, breedKey: b.key, animal: PROFILES[state.animal].en, breed: b.en, breedUr: b.ur,
    tag: $('#tag').value.trim(), girth: g, length: l, density: b.d, weight
  };
  const r = state.result;
  if (isGuest()) { state.guest.used = (Number(state.guest.used) || 0) + 1; store.set('plw-guest', state.guest); }
  else if (old) { store.set('plw-history', readHistory().map(h => h.id === r.id ? r : h)); toast(L('recordUpdated')); }
  else if (!saveRecord(r)) toast(L('storageOff'));
  send('/v1/calc', { id: r.id, farmerId: state.profile ? store.get('plw-id') : null, animal: r.animalKey, breed: r.breedKey, girth: g, length: l, tag: r.tag, at: r.date });
  state.tickFor = old ? null : r.id;
  renderResult(); refreshGuest(); show('result');
  if (!old) announce(L(isGuest() ? 'calcDone' : 'calcSaved'));
});
for (const key of ['girth', 'length']) $('#' + key).addEventListener('input', () => {
  if ($('#' + key).getAttribute('aria-invalid') === 'true') showFieldErrors({ ...validateMeasurements({ girth: $('#girth').value, length: $('#length').value }) });
});

/* ---------- result ---------- */
function resultRows(r) {
  const { maunds, meat } = deriveWeights(r.weight);
  return [
    [L('tradeWeight'), `<bdi dir="ltr">${fmt(maunds)}</bdi> ${esc(L('maunds'))}`, `${fmt(maunds)} ${L('maunds')}`],
    [L('meat'), `<bdi dir="ltr">~${fmt(meat)} KG</bdi>`, `~${fmt(meat)} KG`],
    [L('measurements'), `<bdi dir="ltr">${r.girth} cm × ${r.length} cm</bdi>`, `${r.girth} cm × ${r.length} cm`],
    [L('tagShort'), `<bdi>${esc(r.tag || L('noTag'))}</bdi>`, r.tag || L('noTag')],
    [L('farm'), `<bdi>${esc(r.profile?.farm)}</bdi>`, r.profile?.farm || ''],
    [L('owner'), `<bdi>${esc(r.profile?.owner)}</bdi>`, r.profile?.owner || ''],
    [L('city'), `<bdi>${esc(r.profile?.city)}</bdi>`, r.profile?.city || ''],
    [L('mobile'), `<bdi dir="ltr">${esc(r.profile?.mobile)}</bdi>`, r.profile?.mobile || '']
  ].slice(0, r.profile?.farm ? 8 : 4);
}
function renderResult() {
  const r = state.result; if (!r) return;
  const saved = Boolean(r.id) && readHistory().some(h => h.id === r.id), key = animalKeyOf(r);
  const tickNow = state.tickFor === r.id; state.tickFor = null; // the tick is drawn once, when a new weight arrives
  $('#editBtn').hidden = !saved || !key || !findBreed(key, r.breedKey);
  $('#deleteBtn').hidden = !saved; $('#guestChange').hidden = saved;
  $('#resultCard').innerHTML = `
    <header class="report-head">
      <img src="./assets/brand/kt-monogram-yellow.png" width="38" height="36" alt="">
      <div><strong>${esc(L('report'))}</strong><span dir="ltr">${esc(fmtDate(r.date))}</span></div>
    </header>
    <div class="report-hero">
      <div class="hero-top"><span class="kicker">${esc(L('liveWeight'))}</span>${tickNow ? TICK_SVG : ''}</div>
      <p class="weight" dir="ltr"><span class="num">${fmt(r.weight)}</span><span class="kg">KG</span></p>
      <p class="who">${esc(animalName(r))} <span aria-hidden="true">·</span> ${esc(breedName(r))}</p>
      ${animalKeyOf(r) ? `<span class="sil sil-${animalKeyOf(r)} hero-sil" aria-hidden="true"></span>` : ''}
    </div>
    <dl class="report-rows">${resultRows(r).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join('')}</dl>
    <p class="report-note"><span dir="ltr">G² × L ÷ D · D = ${Number(r.density)}</span><span>${esc(L('estimation'))}</span></p>
    <p class="report-credit" dir="ltr">${[BRAND.name, BRAND.site, ...BRAND.phones].map(t => `<span>${t}</span>`).join(' · ')}</p>`;
}
function resultText(r) {
  const { maunds, meat } = deriveWeights(r.weight);
  return [
    `*${L('shareHeading')}*`, `(${BRAND.name} - ${BRAND.site})`, '',
    `${L('farm')}: ${r.profile?.farm || ''}`, `${L('owner')}: ${r.profile?.owner || ''}`,
    `${L('city')}: ${r.profile?.city || ''}`, `${L('mobile')}: ${r.profile?.mobile || ''}`,
    `${L('tagShort')}: ${r.tag || L('noTag')}`, `${L('date')}: ${fmtDate(r.date)}`, '---',
    `${L('animal')}: ${animalName(r)} (${breedName(r)})`,
    `${L('girth')}: ${r.girth} cm`, `${L('length')}: ${r.length} cm`, '---',
    `*${L('liveWeight')}: ${fmt(r.weight)} KG*`,
    `${L('tradeWeight')}: ${fmt(maunds)} ${L('maunds')}`,
    `${L('meat')}: ~${fmt(meat)} KG`, '',
    `${L('formula')}: G² × L ÷ D (D=${r.density})`, L('estimation'), 'https://animalhealth.pk',
    '#LiveWeightCalculator #KhyberTraders #AnimalHealthPK'
  ].join('\n');
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* fall through */ }
  const ta = document.createElement('textarea');
  ta.value = text; ta.className = 'sr-only'; ta.setAttribute('readonly', '');
  document.body.append(ta); ta.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch { ok = false; }
  ta.remove(); return ok;
}
async function shareResult() {
  const r = state.result; if (!r) return;
  const text = resultText(r);
  if (navigator.share) {
    try { await navigator.share({ title: L('shareHeading'), text }); return; }
    catch (e) { if (e?.name === 'AbortError') return; }
  }
  toast(await copyText(text) ? L('copied') : L('copyFailed'));
}
function shareWhatsApp() {
  if (!state.result) return;
  // A plain navigation is the most reliable way to open WhatsApp from an installed app on iOS.
  location.href = 'https://wa.me/?text=' + encodeURIComponent(resultText(state.result));
}
function download(name, blob) {
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name; a.hidden = true;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
// Stops a spreadsheet from treating typed text (e.g. "=A1") as a formula.
const csvCell = v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replaceAll('"', '""') + '"'; };
function exportCsv() {
  let list = readHistory(); if (!list.length && state.result) list.push(state.result);
  if (!list.length) return;
  list = groupByType(list).flatMap(g => g.rows); // grouped by animal type, newest first
  const head = ['Date', 'Farm', 'Owner', 'City', 'Mobile', 'Tag ID', 'Animal', 'Breed', 'Divisor (D)', 'Girth (cm)', 'Length (cm)', 'Live weight (kg)', 'Trade weight (maunds)', 'Meat estimate (kg)'];
  const rows = list.map(r => { const { maunds, meat } = deriveWeights(r.weight); return [fmtDate(r.date), r.profile?.farm, r.profile?.owner, r.profile?.city, r.profile?.mobile, r.tag || '', r.animal, r.breed, r.density, r.girth, r.length, fmt(r.weight), fmt(maunds), fmt(meat)]; });
  const body = '﻿' + [head, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n');
  download('livestock-weights.csv', new Blob([body], { type: 'text/csv;charset=utf-8' }));
  toast(L('csvSaved'), true);
}

/* ---------- image export (drawn on a canvas, shared as PNG) ---------- */
// Tag pill in the top corner opposite the logo: yellow outline and text on the black band.
// The label and the number are drawn apart so the number always reads left to right.
function drawTagBadge(x, tag, ur, W, M, { body, display }) {
  const lf = `800 ${ur ? 30 : 28}px ${ur ? display : body}`, nf = '800 36px Archivo', h = 68, y = (ur ? 92 : 98) - 34, pad = 26, gap = 14;
  x.textBaseline = 'middle'; x.font = lf; x.direction = ur ? 'rtl' : 'ltr';
  const label = L('tagWord'), lw = x.measureText(label).width;
  x.font = nf; x.direction = 'ltr';
  let num = String(tag); const maxN = 300 - 2 * pad - gap - lw;
  if (x.measureText(num).width > maxN) { while (num.length > 1 && x.measureText(num + '…').width > maxN) num = num.slice(0, -1); num += '…'; }
  const nw = x.measureText(num).width, w = pad * 2 + lw + gap + nw, left = ur ? M : W - M - w;
  x.fillStyle = '#000'; x.beginPath(); x.roundRect(left, y, w, h, h / 2); x.fill();
  x.strokeStyle = '#FFF200'; x.lineWidth = 3; x.stroke();
  x.fillStyle = '#FFF200'; x.textAlign = 'left'; x.direction = 'ltr';
  if (ur) { x.fillText(num, left + pad, y + h / 2 + 2); x.font = lf; x.direction = 'rtl'; x.textAlign = 'right'; x.fillText(label, left + w - pad, y + h / 2 - 2); }
  else { x.font = lf; x.fillText(label, left + pad, y + h / 2); x.font = nf; x.fillText(num, left + pad + lw + gap, y + h / 2 + 1); }
  x.direction = 'ltr'; x.textAlign = 'left';
}
async function buildImage(r, type = 'image/png') {
  const ur = state.lang === 'ur', W = 1080, H = 1350, M = 72;
  const URDU = 'Mehr, Manrope', URDU_HEAD = 'Aslam, Mehr, Archivo';
  const body = ur ? URDU : 'Manrope', display = ur ? URDU_HEAD : 'Archivo';
  const sample = ur ? 'وزن' : 'Weight';
  await Promise.all([...(ur ? ['400 40px Mehr', '400 40px Aslam'] : []), '800 40px Archivo', '700 40px Manrope', '500 40px Manrope'].map(f => document.fonts.load(f, sample)));
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  const start = ur ? W - M : M, end = ur ? M : W - M;
  const text = (s, px, y, font, color, align) => { x.font = font; x.fillStyle = color; x.textAlign = align; x.direction = 'inherit'; x.fillText(s, px, y); };
  const fit = (s, max) => { s = String(s ?? ''); if (x.measureText(s).width <= max) return s; while (s.length > 1 && x.measureText(s + '…').width > max) s = s.slice(0, -1); return s + '…'; };
  c.dir = ur ? 'rtl' : 'ltr'; x.textBaseline = 'middle';

  x.fillStyle = '#F6F3EA'; x.fillRect(0, 0, W, H);
  x.fillStyle = '#000'; x.fillRect(0, 0, W, 230);
  const logo = $('.brand img');
  if (logo?.complete && logo.naturalWidth) { const lh = 104, lw = lh * logo.naturalWidth / logo.naturalHeight; x.drawImage(logo, ur ? W - M - lw : M, 63, lw, lh); }
  const tx = ur ? W - M - 136 : M + 136;
  text(L('report'), tx, ur ? 92 : 98, `800 ${ur ? 46 : 56}px ${display}`, '#fff', ur ? 'right' : 'left');
  x.direction = 'ltr';
  x.font = '700 28px Manrope'; x.fillStyle = '#FFF200'; x.textAlign = ur ? 'right' : 'left';
  x.fillText(`${BRAND.name} · ${BRAND.site}`, tx, 160);
  if (r.tag) drawTagBadge(x, r.tag, ur, W, M, { body, display });

  x.fillStyle = '#141414'; x.beginPath(); x.roundRect(M, 270, W - 2 * M, 370, 28); x.fill();
  x.fillStyle = '#FFF200'; x.fillRect(ur ? W - M - 12 : M, 310, 12, 60);
  const hx = ur ? W - M - 48 : M + 48;
  text(L('liveWeight').toUpperCase(), hx, 340, `700 ${ur ? 30 : 28}px ${body}`, '#BDB8A9', ur ? 'right' : 'left');
  x.direction = 'ltr'; x.font = '500 26px Manrope'; x.fillStyle = '#BDB8A9'; x.textAlign = ur ? 'left' : 'right';
  x.fillText(fmtDate(r.date), ur ? M + 48 : W - M - 48, 340);
  x.font = '800 176px Archivo'; x.textAlign = 'left'; x.fillStyle = '#FFF200';
  const num = fmt(r.weight), nw = x.measureText(num).width;
  x.fillText(num, M + 48, 470);
  x.font = '800 64px Archivo'; x.fillStyle = '#fff'; x.fillText('KG', M + 48 + nw + 20, 500);
  x.font = `700 ${ur ? 30 : 32}px ${body}`; x.direction = 'inherit';
  text(fit(`${animalName(r)} · ${breedName(r)}`, W - 2 * M - 96), hx, 585, x.font, '#fff', ur ? 'right' : 'left');

  const rows = resultRows(r).map(([k, , plain]) => [k, plain]);
  let y = 700; const rh = 58;
  for (const [k, v] of rows) {
    text(k, start, y, `500 ${ur ? 24 : 27}px ${body}`, '#6B675C', ur ? 'right' : 'left');
    x.font = `700 ${ur ? 26 : 29}px ${/[؀-ۿ]/.test(v) ? URDU : 'Manrope'}`;
    x.direction = /[؀-ۿ]/.test(v) ? 'rtl' : 'ltr';
    x.fillStyle = '#141414'; x.textAlign = ur ? 'left' : 'right';
    x.fillText(fit(v, 560), end, y);
    x.fillStyle = '#E7E3D8'; x.fillRect(M, y + rh / 2 - 1, W - 2 * M, 2);
    y += rh;
  }
  x.direction = 'ltr'; x.font = '500 23px Manrope'; x.fillStyle = '#6B675C'; x.textAlign = ur ? 'right' : 'left';
  x.fillText(`G² × L ÷ D · D = ${r.density}`, start, y + 18);
  x.direction = 'inherit';
  text(L('estimation'), end, y + 18, `500 ${ur ? 21 : 23}px ${body}`, '#6B675C', ur ? 'left' : 'right');

  x.fillStyle = '#000'; x.fillRect(0, H - 110, W, 110);
  x.fillStyle = '#FFF200'; x.fillRect(0, H - 110, W, 6);
  x.direction = 'ltr'; x.font = '800 34px Archivo'; x.fillStyle = '#FFF200'; x.textAlign = 'left';
  x.fillText(BRAND.site, M, H - 52);
  x.font = '700 28px Manrope'; x.fillStyle = '#fff'; x.textAlign = 'right';
  x.fillText(BRAND.phones.join('   ·   '), W - M, H - 52);
  return new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('toBlob failed')), type, 0.92));
}
function exportImage() {
  const r = state.result; if (!r) return;
  return busy($('#imageBtn'), async () => {
  try {
    const blob = await buildImage(r);
    const file = new File([blob], 'livestock-weight.png', { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: L('shareHeading') }); return; }
      catch (e) { if (e?.name === 'AbortError') return; }
    }
    download(file.name, blob); toast(L('imageSaved'), true);
  } catch { toast(L('imageFailed')); }
  });
}

// A real PDF file with the report picture on one page. Printing does not work on an iPhone
// when the app is opened from the home screen or inside another app, a file always does.
function makePdf(jpg, w, h) {
  // One JPEG (w x h) as before, or an array of JPEGs of the same size for a multi-page A4 document.
  const pages = Array.isArray(jpg) ? jpg : [jpg], n = pages.length;
  const enc = new TextEncoder(), parts = [], at = []; let len = 0;
  const add = d => { const u = typeof d === 'string' ? enc.encode(d) : d; parts.push(u); len += u.length; };
  const obj = (id, dict, stream) => { at[id] = len; add(`${id} 0 obj\n${dict}\n`); if (stream) { add('stream\n'); add(stream); add('\nendstream\n'); } add('endobj\n'); };
  const pw = Array.isArray(jpg) ? 595 : 540, ph = Math.round(pw * h / w), draw = `q ${pw} 0 0 ${ph} 0 0 cm /Im0 Do Q`;
  add('%PDF-1.4\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Kids [${pages.map((_, i) => `${3 + 3 * i} 0 R`).join(' ')}] /Count ${n} >>`);
  pages.forEach((data, i) => {
    const id = 3 + 3 * i;
    obj(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 ${id + 1} 0 R >> >> /Contents ${id + 2} 0 R >>`);
    obj(id + 1, `<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${data.length} >>`, data);
    obj(id + 2, `<< /Length ${draw.length} >>`, draw);
  });
  const total = 3 + 3 * n, xref = len;
  add(`xref\n0 ${total}\n0000000000 65535 f \n` + Array.from({ length: total - 1 }, (_, i) => String(at[i + 1]).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}
function exportPdf() {
  const r = state.result; if (!r) return;
  return busy($('#pdfBtn'), async () => {
  try {
    const jpg = new Uint8Array(await (await buildImage(r, 'image/jpeg')).arrayBuffer());
    const blob = makePdf(jpg, 1080, 1350);
    const file = new File([blob], 'livestock-weight.pdf', { type: 'application/pdf' });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: L('shareHeading') }); return; }
      catch (e) { if (e?.name === 'AbortError') return; }
    }
    download(file.name, blob); toast(L('pdfSaved'), true);
  } catch { toast(L('pdfFailed')); }
  });
}

/* ---------- farm report (all saved animals, A4 pages drawn on canvases) ---------- */
// Groups records by animal type in the fixed order cattle, buffalo, sheep, goat (anything else last), newest first.
function groupByType(list) {
  const groups = new Map();
  for (const r of list) { const k = animalKeyOf(r) || 'other'; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); }
  const order = [...ANIMALS, 'other'].filter(k => groups.has(k));
  return order.map(k => ({ key: k, rows: groups.get(k).slice().sort((a, b) => Date.parse(b.date) - Date.parse(a.date)) }));
}
async function buildFarmReportPages(list) {
  const ur = state.lang === 'ur', W = 1240, H = 1754, M = 60;
  const URDU = 'Mehr, Manrope', URDU_HEAD = 'Aslam, Mehr, Archivo';
  const body = ur ? URDU : 'Manrope', display = ur ? URDU_HEAD : 'Archivo';
  const sample = ur ? 'وزن' : 'Weight';
  await Promise.all([...(ur ? ['400 40px Mehr', '400 40px Aslam'] : []), '800 40px Archivo', '700 40px Manrope', '500 40px Manrope'].map(f => document.fonts.load(f, sample)));
  const prof = state.profile || list.find(r => r.profile?.farm)?.profile || {};
  const day = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const shortDate = iso => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : day.format(d); };
  const TW = W - 2 * M, FOOT = H - 110, LIMIT = FOOT - 24, NEXT_Y = 160, RH = 50;
  const side = ur ? 'right' : 'left', far = ur ? 'left' : 'right', S = ur ? W - M : M, E = ur ? M : W - M;
  const hasAr = s => /[؀-ۿ]/.test(s);
  const typeName = (k, r) => PROFILES[k] ? PROFILES[k][state.lang] : (r?.animal || '-');
  const groups = groupByType(list);
  const sum = rows => rows.reduce((a, r) => a + r.weight, 0);
  const stats = rows => { const w = rows.map(r => r.weight), t = sum(rows); return { n: rows.length, total: t, avg: t / rows.length, min: Math.min(...w), max: Math.max(...w) }; };
  const logo = $('.brand img'), canvases = [];
  let c, x, y;
  const t = (s, px, py, font, color, align = 'left', maxW = 0) => {
    s = String(s ?? ''); x.font = font; x.fillStyle = color; x.textAlign = align; x.direction = hasAr(s) ? 'rtl' : 'ltr';
    if (maxW && x.measureText(s).width > maxW) { // shrink up to 25%, then cut
      const m = font.match(/(\d+)px/), size = m ? Number(m[1]) : 0; let f = font, px2 = size;
      while (size && px2 > size * 0.75 && x.measureText(s).width > maxW) { px2 -= 1; f = font.replace(/\d+px/, px2 + 'px'); x.font = f; }
      if (x.measureText(s).width > maxW) { while (s.length > 1 && x.measureText(s + '…').width > maxW) s = s.slice(0, -1); s += '…'; }
    }
    x.fillText(s, px, py);
  };
  // number followed by its unit, in reading order for the current language
  const numUnit = (num, unit, px, py, nf, uf, nc, uc, maxW) => {
    x.font = nf; let w = x.measureText(num).width; const unitW = () => { x.font = uf; return x.measureText(unit).width + 10; };
    let f = nf; if (unit && w + unitW() > maxW) { const sz = Number(nf.match(/(\d+)px/)[1]); let q = sz; while (q > sz * 0.6 && w + unitW() > maxW) { q -= 2; f = nf.replace(/\d+px/, q + 'px'); x.font = f; w = x.measureText(num).width; } }
    x.font = f; x.direction = 'ltr'; x.fillStyle = nc; x.textAlign = ur ? 'right' : 'left'; x.fillText(num, px, py);
    if (unit) { x.font = uf; x.fillStyle = uc; x.direction = hasAr(unit) ? 'rtl' : 'ltr'; x.textAlign = ur ? 'right' : 'left'; x.fillText(unit, ur ? px - w - 10 : px + w + 10, py + 2); }
  };
  const newPage = () => {
    c = document.createElement('canvas'); c.width = W; c.height = H; x = c.getContext('2d'); x.textBaseline = 'middle';
    const first = !canvases.length; canvases.push(c);
    x.fillStyle = '#F6F3EA'; x.fillRect(0, 0, W, H);
    const bandH = first ? 210 : 130, lh = first ? 100 : 70;
    x.fillStyle = '#000'; x.fillRect(0, 0, W, bandH);
    if (logo?.complete && logo.naturalWidth) { const lw = lh * logo.naturalWidth / logo.naturalHeight; x.drawImage(logo, ur ? W - M - lw : M, (bandH - lh) / 2, lw, lh); }
    const tx = ur ? W - M - 130 : M + 130;
    t(L('farmReportTitle'), tx, first ? 86 : 52, `800 ${ur ? 50 : 54}px ${display}`, '#fff', side);
    t(`${BRAND.name} · ${BRAND.site}`, tx, first ? 156 : 100, '700 26px Manrope', '#FFF200', side);
    y = first ? 250 : NEXT_Y;
  };
  // table helpers: cols = [{ k, w, al: 's'|'c', label, unit }]
  const layout = cols => { let o = 0; return cols.map(col => { const l = ur ? W - M - o - col.w : M + o; o += col.w; return { ...col, l }; }); };
  const cellX = col => col.al === 'c' ? col.l + col.w / 2 : (ur ? col.l + col.w - 10 : col.l + 10);
  const cellA = col => col.al === 'c' ? 'center' : side;
  const header = (cols, h = 70) => {
    x.fillStyle = '#141414'; x.fillRect(M, y, TW, h);
    for (const col of cols) {
      t(col.label, cellX(col), y + (col.unit ? 24 : h / 2), `700 ${ur ? 22 : 21}px ${body}`, '#fff', cellA(col), col.w - 14);
      if (col.unit) t(col.unit, cellX(col), y + 52, '700 17px Manrope', '#FFF200', cellA(col));
    }
    y += h;
  };
  const row = (cols, vals, shade, bold) => {
    x.fillStyle = shade ? '#F6F3EA' : '#FFFFFF'; x.fillRect(M, y, TW, RH); x.fillStyle = '#E7E3D8'; x.fillRect(M, y + RH - 1, TW, 1);
    for (const col of cols) {
      const v = String(vals[col.k] ?? ''), isAr = hasAr(v), wt = bold || col.k === 'weight' ? 800 : col.k === 'no' ? 500 : 700;
      t(v, cellX(col), y + RH / 2 + (isAr ? 2 : 0), `${wt} ${isAr ? 23 : 24}px ${isAr ? URDU : 'Manrope'}`, col.k === 'no' ? '#6B675C' : '#141414', cellA(col), col.w - 16);
    }
    y += RH;
  };
  const sectionTitle = (text) => { t(text, S, y + 14, `800 ${ur ? 32 : 30}px ${display}`, '#141414', side); y += 44; };

  newPage();
  // 1. farm details
  const dates = list.map(r => Date.parse(r.date)).filter(Number.isFinite).sort((a, b) => a - b);
  const d1 = dates.length ? shortDate(new Date(dates[0]).toISOString()) : '', d2 = dates.length ? shortDate(new Date(dates.at(-1)).toISOString()) : '';
  const fields = [[L('farm'), prof.farm], [L('owner'), prof.owner], [L('city'), prof.city], [L('mobile'), prof.mobile], [L('reportDate'), shortDate(new Date().toISOString())], [L('period'), d1 === d2 ? d1 : `${d1} – ${d2}`]];
  const cw = TW / 3;
  fields.forEach(([k, v], n) => {
    const col = n % 3, r = Math.floor(n / 3), px = ur ? W - M - col * cw : M + col * cw, yy = 250 + r * 112;
    t(k, px, yy, `500 22px ${body}`, '#6B675C', side, cw - 24);
    const vs = String(v || '-'), vf = hasAr(vs) ? URDU : 'Manrope'; x.font = `700 30px ${vf}`;
    if (x.measureText(vs).width <= cw - 24) t(vs, px, yy + 44, `700 30px ${vf}`, '#141414', side);
    else { // two lines at a smaller size; cut only if still too long
      const f = `700 26px ${vf}`, lines = ['']; x.font = f;
      for (const wd of vs.split(' ')) { const tl = lines.at(-1) ? lines.at(-1) + ' ' + wd : wd; if (x.measureText(tl).width <= cw - 24 || !lines.at(-1)) lines[lines.length - 1] = tl; else lines.push(wd); }
      t(lines[0], px, yy + 36, f, '#141414', side, cw - 24);
      if (lines.length > 1) t(lines.slice(1).join(' '), px, yy + 68, f, '#141414', side, cw - 24);
    }
  });
  y = 250 + 112 * 2 + 10;
  // 2. summary tiles
  const all = stats(list), { maunds: allMaunds, meat } = deriveWeights(all.total);
  sectionTitle(L('summary'));
  const gap = 16, tw = (TW - 3 * gap) / 4, th = 176;
  const tiles = [[L('animalsCount'), String(all.n), '', ''], [L('totalWeight'), fmt(all.total), 'KG', `${fmt(allMaunds)}|${L('maunds')}`], [L('avgWeight'), fmt(all.avg), 'KG', ''], [L('meat'), '~' + fmt(meat), 'KG', '']];
  tiles.forEach(([k, v, u, sub], n) => {
    const tl = ur ? W - M - n * (tw + gap) - tw : M + n * (tw + gap), px = ur ? tl + tw - 22 : tl + 22, iw = tw - 44;
    x.fillStyle = '#141414'; x.beginPath(); x.roundRect(tl, y, tw, th, 20); x.fill();
    t(k, px, y + 34, `700 ${ur ? 22 : 20}px ${body}`, '#BDB8A9', side, iw);
    numUnit(v, u, px, y + 94, '800 46px Archivo', '800 24px Archivo', '#FFF200', '#fff', iw);
    if (sub) { const [sn, su] = sub.split('|'); numUnit(sn, su, px, y + 144, '700 26px Manrope', `700 ${ur ? 24 : 22}px ${ur ? URDU : 'Manrope'}`, '#fff', '#BDB8A9', iw); }
  });
  y += th + 36;
  // by animal type
  sectionTitle(L('byType'));
  const tcols = layout([{ k: 'type', w: 300, al: 's', label: L('colType') }, { k: 'n', w: 140, al: 'c', label: L('animalsCount') }, { k: 'total', w: 190, al: 'c', label: L('colTotal'), unit: 'kg' }, { k: 'avg', w: 190, al: 'c', label: L('colAvg'), unit: 'kg' }, { k: 'min', w: 150, al: 'c', label: L('colLightest'), unit: 'kg' }, { k: 'max', w: 150, al: 'c', label: L('colHeaviest'), unit: 'kg' }]);
  header(tcols);
  groups.forEach((g, i) => { const st = stats(g.rows); row(tcols, { type: typeName(g.key, g.rows[0]), n: st.n, total: fmt(st.total), avg: fmt(st.avg), min: fmt(st.min), max: fmt(st.max) }, i % 2); });
  { // bold total row
    const row0 = y; row(tcols, { type: L('colTotal'), n: all.n, total: fmt(all.total), avg: fmt(all.avg), min: fmt(all.min), max: fmt(all.max) }, false, true);
    x.fillStyle = '#E7E3D8'; x.fillRect(M, row0, TW, RH); x.fillStyle = '#141414'; x.fillRect(M, row0, TW, 3);
    for (const col of tcols) { const v = String({ type: L('colTotal'), n: all.n, total: fmt(all.total), avg: fmt(all.avg), min: fmt(all.min), max: fmt(all.max) }[col.k]); t(v, cellX(col), row0 + RH / 2 + (hasAr(v) ? 2 : 0), `800 ${hasAr(v) ? 24 : 25}px ${hasAr(v) ? URDU : 'Manrope'}`, '#141414', cellA(col), col.w - 16); }
  }
  y += 40;
  // 3. one section per animal type
  const cols = layout([{ k: 'no', w: 60, al: 'c', label: L('colNo') }, { k: 'tag', w: 160, al: 's', label: L('tagShort') }, { k: 'breed', w: 280, al: 's', label: L('breed') }, { k: 'girth', w: 100, al: 'c', label: L('colGirth'), unit: 'cm' }, { k: 'length', w: 100, al: 'c', label: L('colLength'), unit: 'cm' }, { k: 'weight', w: 130, al: 'c', label: L('colWeight'), unit: 'kg' }, { k: 'maunds', w: 120, al: 'c', label: L('maunds') }, { k: 'date', w: 170, al: 's', label: L('date') }]);
  const SUBH = 74, HEADH = 70, TITLEH = 64;
  const subtotal = (st) => {
    x.fillStyle = '#E7E3D8'; x.fillRect(M, y, TW, SUBH); x.fillStyle = '#141414'; x.fillRect(M, y, TW, 3);
    const colOf = k => cols.find(q => q.k === k);
    t(L('subtotal'), cellX(colOf('tag')), y + SUBH / 2, `800 24px ${ur ? URDU : 'Manrope'}`, '#141414', side, colOf('tag').w - 12);
    t(L('nAnimals', { n: st.n }), cellX(colOf('breed')), y + SUBH / 2 + (ur ? 2 : 0), `700 ${ur ? 23 : 24}px ${ur ? URDU : 'Manrope'}`, '#141414', side, colOf('breed').w - 12);
    const gc = colOf('girth'), lc = colOf('length'), midx = ur ? (lc.l + gc.l + gc.w) / 2 : (gc.l + lc.l + lc.w) / 2;
    const two = [[midx, L('colAvg'), fmt(st.avg), 200], [colOf('weight').l + colOf('weight').w / 2, L('colTotal'), fmt(st.total), 130], [colOf('maunds').l + colOf('maunds').w / 2, L('colTotal'), fmt(deriveWeights(st.total).maunds), 120]];
    for (const [cx, lab, val, wd] of two) { t(lab, cx, y + 22, `700 ${ur ? 20 : 18}px ${body}`, '#4A463D', 'center', wd - 10); t(val, cx, y + 52, '800 25px Manrope', '#141414', 'center', wd - 10); }
    y += SUBH;
  };
  for (const g of groups) {
    const st = stats(g.rows), rest = Math.min(3, g.rows.length), needSub = g.rows.length <= 3 ? SUBH : 0;
    if (y + TITLEH + HEADH + rest * RH + needSub + 14 > LIMIT) newPage();
    // heading bar
    x.fillStyle = '#FFF200'; x.beginPath(); x.roundRect(M, y, TW, TITLEH - 8, 14); x.fill(); x.strokeStyle = '#141414'; x.lineWidth = 2; x.stroke();
    t(typeName(g.key, g.rows[0]), ur ? W - M - 24 : M + 24, y + (TITLEH - 8) / 2 + (ur ? 3 : 0), `800 ${ur ? 34 : 32}px ${display}`, '#000', side);
    t(L('nAnimals', { n: st.n }), ur ? M + 24 : W - M - 24, y + (TITLEH - 8) / 2 + (ur ? 2 : 0), `700 ${ur ? 26 : 26}px ${body}`, '#000', far);
    y += TITLEH; header(cols, HEADH);
    g.rows.forEach((r, i) => {
      const last = i === g.rows.length - 1;
      if (y + RH + (last ? SUBH : 0) > LIMIT) { newPage(); header(cols, HEADH); }
      row(cols, { no: i + 1, tag: r.tag || '—', breed: breedName(r).replace(/\s*[(（].*$/, ''), girth: r.girth, length: r.length, weight: fmt(r.weight), maunds: fmt(deriveWeights(r.weight).maunds), date: shortDate(r.date) }, i % 2);
    });
    subtotal(st); y += 36;
  }
  // 4. source line once, on the last page
  if (y + 90 > LIMIT) newPage();
  const cite = 'Riaz, Tahir, Waseem, Asif & Khan (2018). Pakistan Journal of Science 70(3): 225.';
  if (ur) { t(L('reportMethod'), S, y + 14, `500 24px ${URDU}`, '#4A463D', 'right'); t(cite, S, y + 54, '500 21px Manrope', '#4A463D', 'right', TW); }
  else t(`${L('reportMethod')} ${cite}`, S, y + 20, '500 21px Manrope', '#4A463D', 'left', TW);
  // footers
  canvases.forEach((cv, i) => {
    x = cv.getContext('2d'); x.textBaseline = 'middle';
    x.fillStyle = '#000'; x.fillRect(0, FOOT, W, H - FOOT); x.fillStyle = '#FFF200'; x.fillRect(0, FOOT, W, 6);
    t(L('estimation'), S, FOOT + 56, `500 24px ${body}`, '#fff', side, 760);
    t(L('pageOf', { n: i + 1, t: canvases.length }), E, FOOT + 56, `700 24px ${body}`, '#FFF200', far);
  });
  return Promise.all(canvases.map(cv => new Promise((res, rej) => cv.toBlob(b => b ? res(b) : rej(new Error('toBlob failed')), 'image/jpeg', 0.9))))
    .then(bl => Promise.all(bl.map(b => b.arrayBuffer()))).then(bufs => ({ pages: bufs.map(b => new Uint8Array(b)), w: W, h: H }));
}
function exportFarmPdf() {
  const list = readHistory(); if (!list.length) return;
  return busy($('#farmPdfBtn'), async () => {
  try {
    const { pages, w, h } = await buildFarmReportPages(list);
    const blob = makePdf(pages, w, h);
    const file = new File([blob], 'livestock-farm-report.pdf', { type: 'application/pdf' });
    // iPhone Safari: share sheet when it takes files, otherwise a normal file download.
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: L('farmReportTitle') }); return; }
      catch (e) { if (e?.name === 'AbortError') return; }
    }
    download(file.name, blob); toast(L('pdfSaved'), true);
  } catch { toast(L('pdfFailed')); }
  });
}
$('#farmPdfBtn').addEventListener('click', exportFarmPdf);
$('#farmCsvBtn').addEventListener('click', exportCsv);

$('#shareBtn').addEventListener('click', shareResult);
$('#whatsappBtn').addEventListener('click', shareWhatsApp);
$('#imageBtn').addEventListener('click', exportImage);
$('#pdfBtn').addEventListener('click', exportPdf);
$('#editBtn').addEventListener('click', () => {
  const r = state.result, key = r && animalKeyOf(r), b = key && findBreed(key, r.breedKey); if (!b) return;
  Object.assign(state, { editId: r.id, animal: key, breed: b.key });
  $('#girth').value = r.girth; $('#length').value = r.length; $('#tag').value = r.tag || '';
  showFieldErrors({}); renderAnimals(); renderBreeds(); renderContext(); show('measure');
});
$('#deleteBtn').addEventListener('click', () => {
  const r = state.result; if (!r || !confirm(L('confirmDeleteRecord'))) return;
  store.set('plw-history', readHistory().filter(h => h.id !== r.id));
  state.result = null; state.editId = null; toast(L('recordDeleted')); show('history');
});
$('#csvBtn').addEventListener('click', exportCsv);
$('#newBtn').addEventListener('click', () => {
  Object.assign(state, { animal: null, breed: null, result: null, editId: null });
  $('#measureForm').reset(); showFieldErrors({}); renderAnimals(); show('animal');
});

/* ---------- history ---------- */
function renderHistory() {
  const list = readHistory(), box = $('#historyList');
  $('#clearHistory').hidden = !list.length; $('#farmReport').hidden = !list.length || isGuest();
  box.innerHTML = !list.length ? `<p class="empty">${esc(L(state.profile ? 'noHistory' : 'guestHistory'))}</p>` : list.map((r, i) =>
    `<button type="button" class="history-row" data-index="${i}">
      <span class="h-main"><strong>${esc(animalName(r))} · ${esc(breedName(r))}</strong>
      <small dir="ltr"><span>${esc(r.tag || '—')}</span> <span>G ${r.girth} × L ${r.length} cm</span> <span>${esc(fmtDate(r.date))}</span></small></span>
      <span class="h-weight" dir="ltr">${fmt(r.weight)} <i>KG</i></span>
    </button>`).join('');
}
$('#historyList').addEventListener('click', e => {
  const row = e.target.closest('[data-index]'); if (!row) return;
  const r = readHistory()[Number(row.dataset.index)]; if (!r) return;
  state.result = r; state.editId = null; renderResult(); show('result');
});
$('#historyOpen').addEventListener('click', () => show('history'));
$('#historyBtn').addEventListener('click', () => show('history'));
$('#historyBack').addEventListener('click', () => show(state.returnTo));
$('#clearHistory').addEventListener('click', () => {
  if (!confirm(L('confirmClearHistory'))) return;
  store.del('plw-history'); renderHistory(); toast(L('historyCleared'));
});
for (const b of $$('[data-go]')) b.addEventListener('click', () => { if (b.dataset.go === 'profile') { state.signupOpen = true; state.restoreOpen = false; } show(b.dataset.go); });

/* ---------- install prompt ---------- */
// Chrome on Android hands us a ready prompt; an iPhone has none, so we show the two taps instead.
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let installEvent = null;
function showInstall(force) {
  if (standalone || (!force && store.get('plw-install') === 'later')) return;
  $('#installSteps').hidden = true; $('#installBar').hidden = false; $('#installLink').hidden = false;
  if (force) $('#installBar').scrollIntoView({ block: 'center' });
}
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; showInstall(false); });
window.addEventListener('appinstalled', () => { $('#installBar').hidden = true; $('#installLink').hidden = true; });
$('#installGo').addEventListener('click', async () => {
  if (installEvent) { installEvent.prompt(); const c = await installEvent.userChoice.catch(() => null); installEvent = null; if (c?.outcome === 'accepted') $('#installBar').hidden = true; return; }
  const steps = $('#installSteps'); steps.textContent = L(isIos ? 'installIos' : 'installMenu'); steps.hidden = false;
});
$('#installLater').addEventListener('click', () => { store.set('plw-install', 'later'); $('#installBar').hidden = true; });
$('#installLink').addEventListener('click', () => showInstall(true));
if (!standalone) { $('#installLink').hidden = false; if (isIos || /android/i.test(navigator.userAgent)) setTimeout(() => showInstall(false), 1500); }

/* ---------- start ---------- */
fillProfile(); syncTheme(); applyLanguage(); syncFarmer(); flush();
// A returning farmer goes straight to the animal choice.
const first = state.profile ? 'animal' : 'profile';
history.replaceState({ screen: first }, '');
show(first, { push: false, focus: false });

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  const opened = Date.now(), had = !!navigator.serviceWorker.controller;
  // A new release took over: show it at once if the visitor has only just opened the app.
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    const typing = /^(INPUT|SELECT|TEXTAREA)$/.test((document.activeElement || {}).tagName || '');
    if (had && !typing && Date.now() - opened < 10000) location.reload();
  });
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => { /* offline mode simply stays off */ }));
}

// Tells the safety check in theme.js that the app started properly.
window.zwReady = true;

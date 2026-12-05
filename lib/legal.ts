import type { Locale } from "./types";

/**
 * Privacy Policy and Terms of Service in English, Arabic and Urdu.
 * English is the source text and prevails if the versions differ (stated in each document).
 * Keep all three in step: change the English first, then the translations, then `UPDATED`.
 */

export type LegalSection = { h: string; p?: string[]; list?: string[] };
export type LegalText = { title: string; intro: string; sections: LegalSection[] };

export const UPDATED: Record<Locale, string> = {
  en: "5 December 2026",
  ar: "5 ديسمبر 2026",
  ur: "5 دسمبر 2026",
};

export const LEGAL_UI: Record<
  Locale,
  { lastUpdated: string; privacy: string; terms: string; home: string; translated: string; readEnglish: string; language: string }
> = {
  en: {
    lastUpdated: "Last updated",
    privacy: "Privacy Policy",
    terms: "Terms of Service",
    home: "Home",
    translated: "",
    readEnglish: "",
    language: "Language",
  },
  ar: {
    lastUpdated: "آخر تحديث",
    privacy: "سياسة الخصوصية",
    terms: "شروط الخدمة",
    home: "الرئيسية",
    translated: "هذه ترجمة للنص الإنجليزي. وفي حال وجود اختلاف، تُعتمد النسخة الإنجليزية.",
    readEnglish: "اقرأ النسخة الإنجليزية",
    language: "اللغة",
  },
  ur: {
    lastUpdated: "آخری تازہ کاری",
    privacy: "رازداری کی پالیسی",
    terms: "سروس کی شرائط",
    home: "ہوم",
    translated: "یہ انگریزی متن کا ترجمہ ہے۔ کسی فرق کی صورت میں انگریزی نسخہ نافذ ہوگا۔",
    readEnglish: "انگریزی نسخہ پڑھیں",
    language: "زبان",
  },
};

export const PRIVACY: Record<Locale, LegalText> = {
  en: {
    title: "Privacy Policy",
    intro:
      "This policy explains what information Table & Bell collects when guests use a restaurant's QR waiting list or table ordering, and when restaurant owners and staff use their account; how we use and protect it; and the choices you have.",
    sections: [
      {
        h: "Who we are and our role",
        p: [
          "Table & Bell (tableandbell.com) is software that restaurants use to run a digital waiting list, take orders at the table, and manage service.",
          "Table & Bell is provided by Mahmood & Sons Technologies (Private) Limited, a company registered in Pakistan (SECP CUIN 0369490, FBR NTN K733022, PSEB registration Z-25-23860/26), with its registered office at Double Flat, 2nd Floor, Satti Plaza, Gul Ahmed Block, Phase 4-C (C11-4), Ghauri Town, Islamabad, Pakistan. In this policy, \"we\" and \"us\" mean that company.",
          "For information about guests, the restaurant you are visiting decides why and how it is used, and Table & Bell processes it on the restaurant's behalf. For information about restaurant owners and staff accounts, Table & Bell is responsible for it.",
        ],
      },
      {
        h: "Information we collect from guests",
        list: [
          "Waiting list: the name you type, party size, seating preference, language and, only if you choose to give it, a phone number.",
          "At the table: what you order, service requests (for example water or the bill), the tip and payment method you choose, and any rating or comment you leave.",
          "Loyalty, if the restaurant runs it and you choose to join: your mobile number and the stamps or points you collect.",
          "Trivia: the nickname you choose for the game.",
          "Technical: a cookie that remembers your ticket or table on your phone, your language choice, and your IP address, which we use only in a scrambled (hashed) form to stop abuse such as fake queue entries.",
        ],
        p: ["We never ask guests for card numbers or bank details. Table & Bell records how you said you would pay; the restaurant's own card machine or cash desk takes the money."],
      },
      {
        h: "Information we collect from restaurants",
        list: [
          "Owner and staff accounts: name, email address or mobile number, role, and a password. Passwords are stored only in a protected, one-way form by our login provider; we cannot see them.",
          "Restaurant details: name, logo, menu, tables, seating sections, contact details, and the legal details the owner enters.",
          "An activity log of important actions (for example who marked a bill paid or changed a price), so the owner can see who did what.",
          "Billing: plan, subscription status and invoices. Card payments for subscriptions are handled by our payment provider, Safepay; we do not receive or store card numbers.",
        ],
      },
      {
        h: "How we use information",
        list: [
          "To run the service: add you to the queue, tell you when your table is ready, send orders to the kitchen, and prepare the bill.",
          "To give restaurants reports about their own service, such as waiting times and popular dishes.",
          "To keep the service secure: prevent password guessing, fake sign-ups and queue flooding.",
          "To provide support, send important account and billing emails, and meet legal and tax duties.",
        ],
        p: ["We do not sell personal information, and we do not use it for advertising."],
      },
      {
        h: "Cookies",
        p: [
          "We use only cookies needed for the service to work: the staff login (protected so page scripts cannot read it), your language choice, and cookies that remember your ticket, table or kitchen display on that device.",
          "We measure overall site visits and page speed with Vercel Web Analytics and Speed Insights, which do not use cookies and do not identify you.",
        ],
      },
      {
        h: "Who we share information with",
        p: [
          "Guest information is shown only to the staff of the restaurant you visit. Each restaurant's information is kept separate from every other restaurant.",
          "We use trusted service providers to run Table & Bell: Supabase (database and login), Vercel (hosting), Resend (system emails), Zoho (company email) and Safepay (subscription payments). They may process information only to provide their service to us and must protect it.",
          "Our providers keep data in secure, professionally run data centres. Information may be stored and processed in a country other than your own; we choose providers that protect it to a high standard, and we transfer personal information across borders only as the data protection laws that apply to you allow. Details of where data is stored are available on request.",
          "We may disclose information if the law requires it, or to protect the safety of people or the security of the service.",
        ],
      },
      {
        h: "How long we keep information",
        list: [
          "Guest phone numbers on the waiting list are deleted automatically 30 days after the visit.",
          'Guest names on the waiting list are replaced with "Guest" automatically 180 days after the visit. Anonymous numbers (such as party size and waiting time) stay in the restaurant\'s reports.',
          "Loyalty members are kept while the restaurant runs its loyalty programme, or until the guest asks for removal.",
          "Owner and staff account information is kept while the account is active and deleted within 90 days after the restaurant closes its account, except invoices and records we must keep for tax and legal reasons.",
          "Security records used to stop abuse are kept for no more than one day.",
        ],
      },
      {
        h: "Your rights",
        p: [
          "You can ask to see, correct or delete your personal information, or object to how it is used, in line with the data protection laws that apply to you, including Saudi Arabia's Personal Data Protection Law and the laws of Pakistan.",
          "Guests can ask the restaurant directly, or write to us and we will pass the request to the restaurant. Owners and staff can write to us. We reply within 30 days.",
        ],
      },
      {
        h: "Security",
        p: [
          "All connections to Table & Bell are encrypted. Access to data goes through our own server, which checks every request, and staff see only what their role allows.",
          "No system is perfectly secure. If we learn of a breach that affects your information, we will tell the affected restaurants and, where the law requires, the people affected and the authorities.",
        ],
      },
      {
        h: "Children",
        p: ["Table & Bell is meant to be used by adults. Children may visit a restaurant with their family, but the waiting list should be joined by an adult."],
      },
      {
        h: "Changes to this policy",
        p: [
          "If we make important changes, we will update the date at the top of this page and, for restaurants, tell the account owner by email.",
          "This policy is also available in Arabic and Urdu. If the versions differ, the English version applies.",
        ],
      },
      {
        h: "Contact",
        p: ['For privacy questions or requests, email support@tableandbell.com. For security reports, email support@tableandbell.com with the subject "Security".'],
      },
    ],
  },

  ar: {
    title: "سياسة الخصوصية",
    intro:
      "توضح هذه السياسة المعلومات التي تجمعها Table & Bell عندما يستخدم الضيوف قائمة الانتظار عبر رمز QR أو الطلب من الطاولة في أحد المطاعم، وعندما يستخدم مالكو المطاعم وموظفوها حساباتهم؛ وكيف نستخدم هذه المعلومات ونحميها؛ والخيارات المتاحة لك.",
    sections: [
      {
        h: "من نحن ودورنا",
        p: [
          "Table & Bell (tableandbell.com) برنامج تستخدمه المطاعم لإدارة قائمة انتظار رقمية، واستقبال الطلبات من الطاولة، وإدارة الخدمة.",
          "تقدّم خدمة Table & Bell شركة محمود آند سنز تكنولوجيز (برايفت) ليمتد (Mahmood & Sons Technologies (Private) Limited)، وهي شركة مسجلة في باكستان (رقم SECP CUIN 0369490، والرقم الضريبي FBR NTN K733022، وتسجيل PSEB رقم Z-25-23860/26)، ومقرها المسجل: Double Flat, 2nd Floor, Satti Plaza, Gul Ahmed Block, Phase 4-C (C11-4), Ghauri Town, Islamabad, Pakistan. ويُقصد بكلمة \"نحن\" في هذه السياسة هذه الشركة.",
          "بالنسبة لمعلومات الضيوف، يحدد المطعم الذي تزوره سبب استخدامها وطريقته، وتعالجها Table & Bell نيابةً عن المطعم. أما معلومات مالكي المطاعم وحسابات الموظفين، فإن Table & Bell هي المسؤولة عنها.",
        ],
      },
      {
        h: "المعلومات التي نجمعها من الضيوف",
        list: [
          "قائمة الانتظار: الاسم الذي تكتبه، وعدد الأشخاص، وتفضيل الجلوس، واللغة، ورقم الهاتف فقط إذا اخترت تقديمه.",
          "على الطاولة: ما تطلبه، وطلبات الخدمة (مثل الماء أو الفاتورة)، والإكرامية وطريقة الدفع التي تختارها، وأي تقييم أو تعليق تتركه.",
          "برنامج الولاء، إذا كان المطعم يقدمه واخترت الانضمام إليه: رقم جوالك والأختام أو النقاط التي تجمعها.",
          "المسابقات: الاسم المستعار الذي تختاره للعبة.",
          "المعلومات التقنية: ملف تعريف ارتباط (كوكي) يتذكر تذكرتك أو طاولتك على جوالك، واختيارك للغة، وعنوان IP الخاص بك، الذي لا نستخدمه إلا بصيغة مشفّرة غير قابلة للاسترجاع (مُجزّأة) لمنع إساءة الاستخدام مثل الإدخالات الوهمية في قائمة الانتظار.",
        ],
        p: ["لا نطلب من الضيوف أبداً أرقام البطاقات أو البيانات المصرفية. تسجّل Table & Bell طريقة الدفع التي ذكرتها فقط؛ ويتولى جهاز البطاقات أو صندوق النقد الخاص بالمطعم استلام المبلغ."],
      },
      {
        h: "المعلومات التي نجمعها من المطاعم",
        list: [
          "حسابات المالكين والموظفين: الاسم، والبريد الإلكتروني أو رقم الجوال، والدور، وكلمة المرور. تُحفظ كلمات المرور لدى مزوّد خدمة تسجيل الدخول بصيغة محمية أحادية الاتجاه فقط، ولا يمكننا الاطلاع عليها.",
          "بيانات المطعم: الاسم، والشعار، وقائمة الطعام، والطاولات، وأقسام الجلوس، وبيانات التواصل، والبيانات النظامية التي يدخلها المالك.",
          "سجل نشاط للإجراءات المهمة (مثل من سجّل سداد فاتورة أو غيّر سعراً)، ليتمكن المالك من معرفة من قام بكل إجراء.",
          "الفوترة: الخطة، وحالة الاشتراك، والفواتير. يتولى مزوّد خدمة الدفع لدينا، Safepay، مدفوعات البطاقات الخاصة بالاشتراكات؛ ولا نستلم أرقام البطاقات ولا نحتفظ بها.",
        ],
      },
      {
        h: "كيف نستخدم المعلومات",
        list: [
          "لتشغيل الخدمة: إضافتك إلى قائمة الانتظار، وإبلاغك عندما تجهز طاولتك، وإرسال الطلبات إلى المطبخ، وإعداد الفاتورة.",
          "لتزويد المطاعم بتقارير عن خدمتها، مثل أوقات الانتظار والأطباق الأكثر طلباً.",
          "للحفاظ على أمان الخدمة: منع تخمين كلمات المرور، والتسجيلات الوهمية، وإغراق قائمة الانتظار.",
          "لتقديم الدعم، وإرسال رسائل البريد الإلكتروني المهمة المتعلقة بالحساب والفوترة، والوفاء بالالتزامات النظامية والضريبية.",
        ],
        p: ["لا نبيع المعلومات الشخصية، ولا نستخدمها لأغراض الإعلان."],
      },
      {
        h: "ملفات تعريف الارتباط (الكوكيز)",
        p: [
          "لا نستخدم إلا ملفات تعريف الارتباط اللازمة لعمل الخدمة: تسجيل دخول الموظفين (محمي بحيث لا تستطيع النصوص البرمجية في الصفحة قراءته)، واختيارك للغة، وملفات تتذكر تذكرتك أو طاولتك أو شاشة المطبخ على ذلك الجهاز.",
          "نقيس إجمالي زيارات الموقع وسرعة الصفحات باستخدام Vercel Web Analytics وSpeed Insights، وهما لا يستخدمان ملفات تعريف الارتباط ولا يحددان هويتك.",
        ],
      },
      {
        h: "مع من نشارك المعلومات",
        p: [
          "لا تُعرض معلومات الضيوف إلا لموظفي المطعم الذي تزوره. وتُحفظ معلومات كل مطعم منفصلة عن معلومات أي مطعم آخر.",
          "نستعين بمزوّدي خدمات موثوقين لتشغيل Table & Bell: Supabase (قاعدة البيانات وتسجيل الدخول)، وVercel (الاستضافة)، وResend (رسائل البريد الإلكتروني الآلية)، وZoho (البريد الإلكتروني للشركة)، وSafepay (مدفوعات الاشتراكات). ولا يجوز لهم معالجة المعلومات إلا لتقديم خدماتهم لنا، ويلتزمون بحمايتها.",
          "يحتفظ مزوّدونا بالبيانات في مراكز بيانات آمنة تُدار باحترافية. وقد تُحفظ المعلومات وتُعالج في بلد غير بلدك؛ ونختار مزوّدين يحمونها بمستوى عالٍ، ولا ننقل البيانات الشخصية عبر الحدود إلا بما تسمح به أنظمة حماية البيانات المطبقة عليك. وتتوفر تفاصيل أماكن حفظ البيانات عند الطلب.",
          "يجوز لنا الإفصاح عن المعلومات إذا اقتضى النظام ذلك، أو لحماية سلامة الأشخاص أو أمن الخدمة.",
        ],
      },
      {
        h: "مدة الاحتفاظ بالمعلومات",
        list: [
          "تُحذف أرقام هواتف الضيوف في قائمة الانتظار تلقائياً بعد 30 يوماً من الزيارة.",
          'تُستبدل أسماء الضيوف في قائمة الانتظار بكلمة "ضيف" تلقائياً بعد 180 يوماً من الزيارة. وتبقى الأرقام المجهّلة (مثل عدد الأشخاص ومدة الانتظار) في تقارير المطعم.',
          "يُحتفظ ببيانات أعضاء برنامج الولاء طوال مدة تشغيل المطعم للبرنامج، أو إلى أن يطلب الضيف حذفها.",
          "يُحتفظ بمعلومات حسابات المالكين والموظفين طوال فترة نشاط الحساب، وتُحذف خلال 90 يوماً من إغلاق المطعم لحسابه، باستثناء الفواتير والسجلات التي يلزمنا الاحتفاظ بها لأسباب ضريبية ونظامية.",
          "لا يُحتفظ بالسجلات الأمنية المستخدمة لمنع إساءة الاستخدام لأكثر من يوم واحد.",
        ],
      },
      {
        h: "حقوقك",
        p: [
          "يحق لك طلب الاطلاع على معلوماتك الشخصية أو تصحيحها أو حذفها، أو الاعتراض على طريقة استخدامها، وفقاً لأنظمة حماية البيانات المطبقة عليك، بما في ذلك نظام حماية البيانات الشخصية في المملكة العربية السعودية وقوانين باكستان.",
          "يمكن للضيوف التقدم بطلبهم إلى المطعم مباشرة، أو مراسلتنا وسنحيل الطلب إلى المطعم. ويمكن للمالكين والموظفين مراسلتنا. ونرد خلال 30 يوماً.",
        ],
      },
      {
        h: "الأمان",
        p: [
          "جميع الاتصالات بـ Table & Bell مشفّرة. ويتم الوصول إلى البيانات عبر خادمنا الخاص الذي يتحقق من كل طلب، ولا يرى الموظفون إلا ما يسمح به دورهم.",
          "لا يوجد نظام آمن تماماً. وإذا علمنا بأي اختراق يؤثر على معلوماتك، فسنبلغ المطاعم المتأثرة، وكذلك الأشخاص المتأثرين والجهات المختصة متى اقتضى النظام ذلك.",
        ],
      },
      {
        h: "الأطفال",
        p: ["Table & Bell مخصصة لاستخدام البالغين. ويمكن للأطفال زيارة المطعم مع عائلاتهم، لكن ينبغي أن ينضم إلى قائمة الانتظار شخص بالغ."],
      },
      {
        h: "التغييرات على هذه السياسة",
        p: [
          "إذا أجرينا تغييرات مهمة، فسنحدّث التاريخ في أعلى هذه الصفحة، وسنبلغ مالك الحساب بالبريد الإلكتروني بالنسبة للمطاعم.",
          "هذه السياسة متاحة أيضاً باللغتين العربية والأردية. وفي حال وجود اختلاف بين النسخ، تُعتمد النسخة الإنجليزية.",
        ],
      },
      {
        h: "التواصل",
        p: ['للاستفسارات أو الطلبات المتعلقة بالخصوصية، راسلنا على support@tableandbell.com. وللإبلاغ عن مشكلات أمنية، راسلنا على support@tableandbell.com مع كتابة "Security" في عنوان الرسالة.'],
      },
    ],
  },

  ur: {
    title: "رازداری کی پالیسی",
    intro:
      "یہ پالیسی بتاتی ہے کہ جب مہمان کسی ریسٹورنٹ کی QR ویٹنگ لسٹ یا ٹیبل آرڈرنگ استعمال کرتے ہیں، اور جب ریسٹورنٹ کے مالکان اور عملہ اپنا اکاؤنٹ استعمال کرتے ہیں، تو Table & Bell کون سی معلومات جمع کرتا ہے؛ ہم ان معلومات کو کیسے استعمال اور محفوظ کرتے ہیں؛ اور آپ کے پاس کیا اختیارات ہیں۔",
    sections: [
      {
        h: "ہم کون ہیں اور ہمارا کردار",
        p: [
          "Table & Bell (tableandbell.com) ایک سافٹ ویئر ہے جسے ریسٹورنٹ ڈیجیٹل ویٹنگ لسٹ چلانے، ٹیبل پر آرڈر لینے اور سروس سنبھالنے کے لیے استعمال کرتے ہیں۔",
          "Table & Bell فراہم کرنے والی کمپنی محمود اینڈ سنز ٹیکنالوجیز (پرائیویٹ) لمیٹڈ (Mahmood & Sons Technologies (Private) Limited)، جو پاکستان میں رجسٹرڈ کمپنی ہے (SECP CUIN 0369490، FBR NTN K733022، PSEB رجسٹریشن Z-25-23860/26)، اور جس کا رجسٹرڈ دفتر Double Flat, 2nd Floor, Satti Plaza, Gul Ahmed Block, Phase 4-C (C11-4), Ghauri Town, Islamabad, Pakistan میں ہے۔ اس پالیسی میں \"ہم\" سے مراد یہی کمپنی ہے۔",
          "مہمانوں کی معلومات کے بارے میں، جس ریسٹورنٹ میں آپ جاتے ہیں وہی طے کرتا ہے کہ انہیں کیوں اور کیسے استعمال کیا جائے، اور Table & Bell ان پر ریسٹورنٹ کی جانب سے کام کرتا ہے۔ ریسٹورنٹ کے مالکان اور عملے کے اکاؤنٹس کی معلومات کی ذمہ داری Table & Bell پر ہے۔",
        ],
      },
      {
        h: "مہمانوں سے جمع کی جانے والی معلومات",
        list: [
          "ویٹنگ لسٹ: آپ کا لکھا ہوا نام، افراد کی تعداد، بیٹھنے کی ترجیح، زبان، اور صرف اس صورت میں فون نمبر جب آپ خود دینا چاہیں۔",
          "ٹیبل پر: آپ کا آرڈر، سروس کی درخواستیں (مثلاً پانی یا بل)، آپ کی منتخب کردہ ٹپ اور ادائیگی کا طریقہ، اور آپ کی دی ہوئی کوئی ریٹنگ یا تبصرہ۔",
          "لویلٹی، اگر ریسٹورنٹ یہ پروگرام چلاتا ہے اور آپ شامل ہونا چاہیں: آپ کا موبائل نمبر اور آپ کے جمع کردہ سٹیمپ یا پوائنٹس۔",
          "ٹراویا: گیم کے لیے آپ کا منتخب کردہ فرضی نام۔",
          "تکنیکی معلومات: ایک کوکی جو آپ کے فون پر آپ کا ٹکٹ یا ٹیبل یاد رکھتی ہے، آپ کی منتخب زبان، اور آپ کا IP ایڈریس، جسے ہم صرف مبہم (ہیشڈ) شکل میں استعمال کرتے ہیں تاکہ غلط استعمال، مثلاً قطار میں جعلی انٹریوں، کو روکا جا سکے۔",
        ],
        p: ["ہم مہمانوں سے کبھی کارڈ نمبر یا بینک کی تفصیلات نہیں مانگتے۔ Table & Bell صرف یہ ریکارڈ کرتا ہے کہ آپ نے ادائیگی کا کون سا طریقہ بتایا؛ رقم ریسٹورنٹ کی اپنی کارڈ مشین یا کیش کاؤنٹر وصول کرتا ہے۔"],
      },
      {
        h: "ریسٹورنٹس سے جمع کی جانے والی معلومات",
        list: [
          "مالکان اور عملے کے اکاؤنٹس: نام، ای میل ایڈریس یا موبائل نمبر، عہدہ، اور پاس ورڈ۔ پاس ورڈ ہمارے لاگ ان فراہم کنندہ کے پاس صرف محفوظ، یک طرفہ شکل میں رکھے جاتے ہیں؛ ہم انہیں دیکھ نہیں سکتے۔",
          "ریسٹورنٹ کی تفصیلات: نام، لوگو، مینیو، ٹیبلز، بیٹھنے کے حصے، رابطے کی تفصیلات، اور مالک کی درج کردہ قانونی تفصیلات۔",
          "اہم کاموں کا ایک سرگرمی ریکارڈ (مثلاً کس نے بل ادا شدہ مارک کیا یا قیمت بدلی)، تاکہ مالک دیکھ سکے کہ کس نے کیا کیا۔",
          "بلنگ: پلان، سبسکرپشن کی حیثیت اور انوائسز۔ سبسکرپشن کی کارڈ ادائیگیاں ہمارا پیمنٹ فراہم کنندہ Safepay سنبھالتا ہے؛ ہم کارڈ نمبر نہ وصول کرتے ہیں اور نہ محفوظ کرتے ہیں۔",
        ],
      },
      {
        h: "ہم معلومات کیسے استعمال کرتے ہیں",
        list: [
          "سروس چلانے کے لیے: آپ کو قطار میں شامل کرنا، ٹیبل تیار ہونے پر آپ کو بتانا، آرڈر کچن تک پہنچانا، اور بل تیار کرنا۔",
          "ریسٹورنٹس کو ان کی اپنی سروس کی رپورٹس دینا، جیسے انتظار کا وقت اور مقبول پکوان۔",
          "سروس کو محفوظ رکھنا: پاس ورڈ کے اندازوں، جعلی سائن اپ اور قطار میں بھرمار کو روکنا۔",
          "سپورٹ فراہم کرنا، اکاؤنٹ اور بلنگ کی اہم ای میلز بھیجنا، اور قانونی و ٹیکس کی ذمہ داریاں پوری کرنا۔",
        ],
        p: ["ہم ذاتی معلومات فروخت نہیں کرتے، اور انہیں اشتہارات کے لیے استعمال نہیں کرتے۔"],
      },
      {
        h: "کوکیز",
        p: [
          "ہم صرف وہ کوکیز استعمال کرتے ہیں جو سروس کے کام کرنے کے لیے ضروری ہیں: عملے کا لاگ ان (اس طرح محفوظ کہ صفحے کے اسکرپٹس اسے پڑھ نہیں سکتے)، آپ کی منتخب زبان، اور وہ کوکیز جو اس ڈیوائس پر آپ کا ٹکٹ، ٹیبل یا کچن ڈسپلے یاد رکھتی ہیں۔",
          "ہم مجموعی ویب سائٹ وزٹس اور صفحات کی رفتار Vercel Web Analytics اور Speed Insights سے ناپتے ہیں، جو کوکیز استعمال نہیں کرتیں اور آپ کی شناخت نہیں کرتیں۔",
        ],
      },
      {
        h: "ہم معلومات کس کے ساتھ شیئر کرتے ہیں",
        p: [
          "مہمانوں کی معلومات صرف اسی ریسٹورنٹ کے عملے کو دکھائی جاتی ہیں جہاں آپ جاتے ہیں۔ ہر ریسٹورنٹ کی معلومات دوسرے تمام ریسٹورنٹس سے الگ رکھی جاتی ہیں۔",
          "Table & Bell چلانے کے لیے ہم قابلِ اعتماد سروس فراہم کنندگان استعمال کرتے ہیں: Supabase (ڈیٹا بیس اور لاگ ان)، Vercel (ہوسٹنگ)، Resend (سسٹم ای میلز)، Zoho (کمپنی ای میل) اور Safepay (سبسکرپشن ادائیگیاں)۔ وہ معلومات صرف ہمیں اپنی سروس دینے کے لیے استعمال کر سکتے ہیں اور ان کی حفاظت کے پابند ہیں۔",
          "ہمارے فراہم کنندگان ڈیٹا کو محفوظ اور پیشہ ورانہ طور پر چلائے جانے والے ڈیٹا سینٹرز میں رکھتے ہیں۔ معلومات آپ کے ملک کے علاوہ کسی اور ملک میں محفوظ اور پراسیس ہو سکتی ہیں؛ ہم ایسے فراہم کنندگان منتخب کرتے ہیں جو انہیں اعلیٰ معیار سے محفوظ رکھیں، اور ذاتی معلومات صرف اسی حد تک سرحد پار منتقل کرتے ہیں جتنی آپ پر لاگو ڈیٹا تحفظ کے قوانین اجازت دیں۔ ڈیٹا کہاں محفوظ ہے، اس کی تفصیلات درخواست پر دستیاب ہیں۔",
          "اگر قانون اس کا تقاضا کرے، یا لوگوں کی حفاظت یا سروس کی سیکیورٹی کے لیے ضروری ہو، تو ہم معلومات ظاہر کر سکتے ہیں۔",
        ],
      },
      {
        h: "ہم معلومات کتنی دیر رکھتے ہیں",
        list: [
          "ویٹنگ لسٹ میں مہمانوں کے فون نمبر وزٹ کے 30 دن بعد خود بخود حذف ہو جاتے ہیں۔",
          'ویٹنگ لسٹ میں مہمانوں کے نام وزٹ کے 180 دن بعد خود بخود "مہمان" سے بدل دیے جاتے ہیں۔ گمنام اعداد (مثلاً افراد کی تعداد اور انتظار کا وقت) ریسٹورنٹ کی رپورٹس میں باقی رہتے ہیں۔',
          "لویلٹی ممبرز کا ڈیٹا اس وقت تک رکھا جاتا ہے جب تک ریسٹورنٹ لویلٹی پروگرام چلاتا ہے، یا جب تک مہمان حذف کرنے کی درخواست نہ کرے۔",
          "مالکان اور عملے کے اکاؤنٹ کی معلومات اکاؤنٹ فعال رہنے تک رکھی جاتی ہے اور ریسٹورنٹ کے اکاؤنٹ بند کرنے کے 90 دن کے اندر حذف کر دی جاتی ہے، سوائے انوائسز اور ان ریکارڈز کے جنہیں ٹیکس اور قانونی وجوہات کی بنا پر رکھنا ضروری ہے۔",
          "غلط استعمال روکنے کے لیے استعمال ہونے والے سیکیورٹی ریکارڈز ایک دن سے زیادہ نہیں رکھے جاتے۔",
        ],
      },
      {
        h: "آپ کے حقوق",
        p: [
          "آپ اپنی ذاتی معلومات دیکھنے، درست کروانے یا حذف کروانے کی درخواست کر سکتے ہیں، یا اس کے استعمال پر اعتراض کر سکتے ہیں، آپ پر لاگو ڈیٹا تحفظ کے قوانین کے مطابق، جن میں سعودی عرب کا پرسنل ڈیٹا پروٹیکشن لا (ذاتی ڈیٹا تحفظ کا قانون) اور پاکستان کے قوانین شامل ہیں۔",
          "مہمان براہِ راست ریسٹورنٹ سے درخواست کر سکتے ہیں، یا ہمیں لکھ سکتے ہیں اور ہم درخواست ریسٹورنٹ کو بھیج دیں گے۔ مالکان اور عملہ ہمیں لکھ سکتے ہیں۔ ہم 30 دن کے اندر جواب دیتے ہیں۔",
        ],
      },
      {
        h: "سیکیورٹی",
        p: [
          "Table & Bell سے تمام کنیکشنز انکرپٹڈ ہیں۔ ڈیٹا تک رسائی ہمارے اپنے سرور کے ذریعے ہوتی ہے جو ہر درخواست کی جانچ کرتا ہے، اور عملہ صرف وہی دیکھ سکتا ہے جس کی اس کا عہدہ اجازت دیتا ہے۔",
          "کوئی بھی نظام مکمل طور پر محفوظ نہیں ہوتا۔ اگر ہمیں کسی ایسی خلاف ورزی (بریچ) کا علم ہو جو آپ کی معلومات کو متاثر کرے، تو ہم متاثرہ ریسٹورنٹس کو، اور جہاں قانون تقاضا کرے وہاں متاثرہ افراد اور حکام کو آگاہ کریں گے۔",
        ],
      },
      {
        h: "بچے",
        p: ["Table & Bell بالغوں کے استعمال کے لیے ہے۔ بچے اپنے خاندان کے ساتھ ریسٹورنٹ آ سکتے ہیں، لیکن ویٹنگ لسٹ میں نام کسی بالغ کو درج کرنا چاہیے۔"],
      },
      {
        h: "اس پالیسی میں تبدیلیاں",
        p: [
          "اگر ہم اہم تبدیلیاں کرتے ہیں تو اس صفحے کے اوپر تاریخ تبدیل کریں گے، اور ریسٹورنٹس کی صورت میں اکاؤنٹ کے مالک کو ای میل کے ذریعے آگاہ کریں گے۔",
          "یہ پالیسی عربی اور اردو میں بھی دستیاب ہے۔ اگر مختلف نسخوں میں فرق ہو تو انگریزی نسخہ نافذ ہوگا۔",
        ],
      },
      {
        h: "رابطہ",
        p: ['رازداری سے متعلق سوالات یا درخواستوں کے لیے support@tableandbell.com پر ای میل کریں۔ سیکیورٹی رپورٹس کے لیے support@tableandbell.com پر "Security" موضوع کے ساتھ ای میل کریں۔'],
      },
    ],
  },
};

export const TERMS: Record<Locale, LegalText> = {
  en: {
    title: "Terms of Service",
    intro:
      "These terms explain what Table & Bell provides, what we expect from restaurants and guests who use it, and how plans and billing work. Please read them together with our Privacy Policy.",
    sections: [
      {
        h: "About these terms",
        p: [
          'These terms apply to restaurants that create a Table & Bell account ("you") and to everyone who uses Table & Bell pages, including guests. By creating an account or using the service, you agree to them.',
          "Table & Bell is provided by Mahmood & Sons Technologies (Private) Limited, a company registered in Pakistan (SECP CUIN 0369490, FBR NTN K733022, PSEB registration Z-25-23860/26), with its registered office at Double Flat, 2nd Floor, Satti Plaza, Gul Ahmed Block, Phase 4-C (C11-4), Ghauri Town, Islamabad, Pakistan (\"we\", \"us\"). These terms are an agreement between you and that company.",
          "The person who creates the account confirms they are allowed to accept these terms for the restaurant.",
          "These terms are also available in Arabic and Urdu. If the versions differ, the English version applies.",
        ],
      },
      {
        h: "The service",
        p: [
          "Table & Bell provides a digital waiting list, table ordering, a kitchen screen, staff tools, loyalty, trivia and reports. Features depend on the plan.",
          "Table & Bell does not take payments from guests. It records the payment method a guest chooses; the restaurant collects the money with its own card machine, cash desk or payment account.",
        ],
      },
      {
        h: "Accounts and security",
        list: [
          "Keep passwords private, give each staff member their own login, and choose the right role for each person.",
          "You are responsible for what happens under your restaurant's account. Tell us at once at support@tableandbell.com if you think someone has used it without permission.",
          "We may limit repeated failed logins and suspicious activity to protect accounts.",
        ],
      },
      {
        h: "Restaurant responsibilities",
        list: [
          "Keep menu items, prices, allergen information and opening details accurate. Guests rely on what you publish.",
          "Use guest information only to serve your guests and run your restaurant, and follow the data protection laws that apply to you.",
          "Do not use Table & Bell to send spam or misleading messages, or for anything unlawful.",
        ],
      },
      {
        h: "Acceptable use",
        list: [
          "Do not try to break, overload, or get around the security of the service, or access another restaurant's information.",
          "Do not add fake entries to a waiting list, send false service requests, or misuse another person's ticket or table link.",
          "We may block traffic or suspend access that puts the service or other users at risk.",
        ],
      },
      {
        h: "Plans, trials and billing",
        list: [
          "There is no free plan. Table & Bell has two paid plans, Starter and Pro, with the same features; they differ only in how many staff can log in. Prices are shown on the pricing page.",
          "Every new restaurant gets a 15-day free trial with every feature. No card is needed to start the trial.",
          "If no plan is active when the trial ends, the account stays fully usable for 3 more days and we show a warning. After that the account becomes read-only: you can still view your data, print past receipts, export reports and buy a plan, but guests cannot join the waiting list or order, and staff cannot seat guests, take orders or edit the menu. Buying a plan restores full use straight away. Nothing is deleted because the account is read-only.",
          "Paid plans are billed in advance each month in Pakistani rupees (PKR). Amounts in other currencies are shown only as a guide. Prices may include or exclude taxes as stated on the pricing page or invoice.",
          "You can cancel at any time. Cancellation takes effect at the end of the current paid month, and the account then becomes read-only as described above. Fees already paid are not refunded unless the law requires it.",
          "We will give at least 30 days' notice by email before changing the price of an existing subscription.",
        ],
      },
      {
        h: "Your data",
        p: [
          "Your restaurant's information belongs to you. You allow us to store and process it only to provide and improve the service, as described in our Privacy Policy.",
          "You can ask us for a copy of your restaurant's data, or for deletion when you close your account.",
        ],
      },
      {
        h: "Availability and changes",
        p: [
          "We work to keep Table & Bell available and fast, but we cannot promise it will never be interrupted. Keep a simple backup way to manage your queue, such as calling out names.",
          "We may improve, change or remove features. If a change significantly reduces what a paid plan includes, we will tell you in advance.",
        ],
      },
      {
        h: "Our property",
        p: ["Table & Bell, its software, design and brand belong to us. You may use them only as part of the service. Your own logo, menu and photos remain yours."],
      },
      {
        h: "Ending the service",
        p: ["You can close your account at any time by contacting us. We may suspend or close an account that breaks these terms, after warning you where reasonable."],
      },
      {
        h: "Liability",
        p: [
          "The service is provided as it is. To the extent the law allows, we are not responsible for indirect losses such as lost profit, and our total responsibility for any claim is limited to the fees you paid us in the three months before the claim.",
          "Nothing in these terms limits rights that the law does not allow to be limited.",
        ],
      },
      {
        h: "Governing law",
        p: [
          "Table & Bell is owned and operated by Mahmood & Sons Technologies (Private) Limited in Pakistan. These terms are governed by the laws of Pakistan, and the courts of Pakistan have jurisdiction over any dispute about them.",
          "If you are a consumer, this does not take away any protection you have under the laws of the country where you live.",
        ],
      },
      {
        h: "Changes to these terms",
        p: ["We may update these terms. We will change the date at the top of this page and tell account owners by email about important changes before they take effect."],
      },
      {
        h: "Contact",
        p: ["Questions about these terms: support@tableandbell.com. Billing questions: billing@tableandbell.com."],
      },
    ],
  },

  ar: {
    title: "شروط الخدمة",
    intro:
      "توضح هذه الشروط ما تقدمه Table & Bell، وما نتوقعه من المطاعم والضيوف الذين يستخدمونها، وكيف تعمل الخطط والفوترة. يُرجى قراءتها مع سياسة الخصوصية الخاصة بنا.",
    sections: [
      {
        h: "عن هذه الشروط",
        p: [
          'تسري هذه الشروط على المطاعم التي تنشئ حساباً في Table & Bell ("أنت")، وعلى كل من يستخدم صفحات Table & Bell، بمن فيهم الضيوف. وبإنشائك حساباً أو استخدامك الخدمة، فإنك توافق عليها.',
          "يؤكد الشخص الذي ينشئ الحساب أنه مخوّل بقبول هذه الشروط نيابةً عن المطعم.",
          "هذه الشروط متاحة أيضاً باللغتين العربية والأردية. وفي حال وجود اختلاف بين النسخ، تُعتمد النسخة الإنجليزية.",
        ],
      },
      {
        h: "الخدمة",
        p: [
          "تقدم Table & Bell قائمة انتظار رقمية، والطلب من الطاولة، وشاشة للمطبخ، وأدوات للموظفين، وبرنامج ولاء، ومسابقات، وتقارير. وتختلف المزايا بحسب الخطة.",
          "لا تستلم Table & Bell أي مدفوعات من الضيوف. بل تسجّل طريقة الدفع التي يختارها الضيف؛ ويحصّل المطعم المبلغ عبر جهاز البطاقات أو صندوق النقد أو حساب الدفع الخاص به.",
        ],
      },
      {
        h: "الحسابات والأمان",
        list: [
          "حافظ على سرية كلمات المرور، وامنح كل موظف حساب دخول خاصاً به، واختر الدور المناسب لكل شخص.",
          "أنت مسؤول عن كل ما يحدث ضمن حساب مطعمك. أبلغنا فوراً على support@tableandbell.com إذا اعتقدت أن أحداً استخدمه دون إذن.",
          "يجوز لنا تقييد محاولات تسجيل الدخول الفاشلة المتكررة والنشاط المريب لحماية الحسابات.",
        ],
      },
      {
        h: "مسؤوليات المطعم",
        list: [
          "حافظ على دقة أصناف القائمة والأسعار ومعلومات مسببات الحساسية ومواعيد العمل. فالضيوف يعتمدون على ما تنشره.",
          "استخدم معلومات الضيوف فقط لخدمة ضيوفك وإدارة مطعمك، والتزم بأنظمة حماية البيانات المطبقة عليك.",
          "لا تستخدم Table & Bell لإرسال رسائل مزعجة أو مضللة، أو لأي غرض غير مشروع.",
        ],
      },
      {
        h: "الاستخدام المقبول",
        list: [
          "لا تحاول تعطيل الخدمة أو إغراقها أو التحايل على أمانها، أو الوصول إلى معلومات مطعم آخر.",
          "لا تضف إدخالات وهمية إلى قائمة الانتظار، ولا ترسل طلبات خدمة كاذبة، ولا تسيء استخدام تذكرة شخص آخر أو رابط طاولته.",
          "يجوز لنا حجب أي حركة بيانات أو تعليق أي وصول يعرّض الخدمة أو المستخدمين الآخرين للخطر.",
        ],
      },
      {
        h: "الخطط والفترات التجريبية والفوترة",
        list: [
          "لا توجد خطة مجانية. لدى Table & Bell خطتان مدفوعتان، الأساسية وبرو، بالميزات نفسها، ويختلفان فقط في عدد الموظفين الذين يمكنهم الدخول. الأسعار موضحة في صفحة الأسعار.",
          "يحصل كل مطعم جديد على فترة تجريبية مجانية لمدة 15 يومًا بكل الميزات، دون الحاجة إلى بطاقة دفع.",
          "إذا لم تكن هناك خطة فعالة عند انتهاء الفترة التجريبية، يبقى الحساب قابلاً للاستخدام الكامل 3 أيام إضافية مع تنبيه. بعد ذلك يصبح الحساب للقراءة فقط: يمكنك عرض بياناتك وطباعة الإيصالات السابقة وتصدير التقارير وشراء خطة، لكن لا يمكن للضيوف الانضمام إلى قائمة الانتظار أو الطلب، ولا يمكن للموظفين إجلاس الضيوف أو أخذ الطلبات أو تعديل القائمة. شراء خطة يعيد الاستخدام الكامل فورًا، ولا يُحذف شيء بسبب وضع القراءة فقط.",
          "تُفوتر الخطط المدفوعة مقدماً كل شهر عبر مزوّد خدمة الدفع لدينا. وتظهر الأسعار في صفحة الأسعار، وقد تشمل الضرائب أو لا تشملها وفق ما هو موضح هناك.",
          "يمكنك الإلغاء في أي وقت. ويسري الإلغاء في نهاية الشهر المدفوع الحالي، ثم يصبح الحساب للقراءة فقط كما هو موضح أعلاه. ولا تُسترد الرسوم المدفوعة ما لم يلزم النظام بذلك.",
          "سنرسل إشعاراً بالبريد الإلكتروني قبل 30 يوماً على الأقل من تغيير سعر أي اشتراك قائم.",
        ],
      },
      {
        h: "بياناتك",
        p: [
          "معلومات مطعمك ملك لك. وأنت تأذن لنا بتخزينها ومعالجتها فقط لتقديم الخدمة وتحسينها، كما هو موضح في سياسة الخصوصية.",
          "يمكنك أن تطلب منا نسخة من بيانات مطعمك، أو حذفها عند إغلاق حسابك.",
        ],
      },
      {
        h: "التوفر والتغييرات",
        p: [
          "نعمل على إبقاء Table & Bell متاحة وسريعة، لكننا لا نضمن عدم انقطاعها أبداً. احتفظ بطريقة بديلة بسيطة لإدارة قائمة الانتظار، مثل النداء بالأسماء.",
          "يجوز لنا تحسين المزايا أو تغييرها أو إزالتها. وإذا أدى تغيير ما إلى تقليص ما تشمله خطة مدفوعة بشكل كبير، فسنبلغك مسبقاً.",
        ],
      },
      {
        h: "ملكيتنا",
        p: ["Table & Bell وبرنامجها وتصميمها وعلامتها التجارية ملك لنا. ولا يجوز لك استخدامها إلا ضمن الخدمة. ويظل شعارك وقائمة طعامك وصورك ملكاً لك."],
      },
      {
        h: "إنهاء الخدمة",
        p: ["يمكنك إغلاق حسابك في أي وقت بالتواصل معنا. ويجوز لنا تعليق أو إغلاق أي حساب يخالف هذه الشروط، بعد تنبيهك متى كان ذلك معقولاً."],
      },
      {
        h: "المسؤولية",
        p: [
          'تُقدَّم الخدمة "كما هي". وفي حدود ما يسمح به النظام، لسنا مسؤولين عن الخسائر غير المباشرة مثل الأرباح الفائتة، وتقتصر مسؤوليتنا الإجمالية عن أي مطالبة على الرسوم التي دفعتها لنا خلال الأشهر الثلاثة السابقة للمطالبة.',
          "لا يوجد في هذه الشروط ما يقيّد حقوقاً لا يجيز النظام تقييدها.",
        ],
      },
      {
        h: "القانون الواجب التطبيق",
        p: [
          "تقدّم خدمة Table & Bell شركة محمود آند سنز تكنولوجيز (برايفت) ليمتد (Mahmood & Sons Technologies (Private) Limited)، وهي شركة مسجلة في باكستان (رقم SECP CUIN 0369490، والرقم الضريبي FBR NTN K733022، وتسجيل PSEB رقم Z-25-23860/26)، ومقرها المسجل: Double Flat, 2nd Floor, Satti Plaza, Gul Ahmed Block, Phase 4-C (C11-4), Ghauri Town, Islamabad, Pakistan، وتُدار من باكستان. وتخضع هذه الشروط لقوانين باكستان، وتختص محاكم باكستان بالنظر في أي نزاع يتعلق بها.",
          "إذا كنت مستهلكاً، فإن ذلك لا يسلبك أي حماية تتمتع بها بموجب أنظمة الدولة التي تقيم فيها.",
        ],
      },
      {
        h: "التغييرات على هذه الشروط",
        p: ["يجوز لنا تحديث هذه الشروط. وسنغيّر التاريخ في أعلى هذه الصفحة، ونبلغ مالكي الحسابات بالبريد الإلكتروني بالتغييرات المهمة قبل سريانها."],
      },
      {
        h: "التواصل",
        p: ["للاستفسارات عن هذه الشروط: support@tableandbell.com. وللاستفسارات عن الفوترة: billing@tableandbell.com."],
      },
    ],
  },

  ur: {
    title: "سروس کی شرائط",
    intro:
      "یہ شرائط بتاتی ہیں کہ Table & Bell کیا فراہم کرتا ہے، اسے استعمال کرنے والے ریسٹورنٹس اور مہمانوں سے ہم کیا توقع رکھتے ہیں، اور پلانز اور بلنگ کیسے کام کرتی ہے۔ براہِ کرم انہیں ہماری رازداری کی پالیسی کے ساتھ پڑھیں۔",
    sections: [
      {
        h: "ان شرائط کے بارے میں",
        p: [
          'یہ شرائط ان ریسٹورنٹس پر لاگو ہوتی ہیں جو Table & Bell پر اکاؤنٹ بناتے ہیں ("آپ")، اور ہر اس شخص پر جو Table & Bell کے صفحات استعمال کرتا ہے، بشمول مہمانوں کے۔ اکاؤنٹ بنا کر یا سروس استعمال کر کے آپ ان شرائط سے اتفاق کرتے ہیں۔',
          "اکاؤنٹ بنانے والا شخص تصدیق کرتا ہے کہ وہ ریسٹورنٹ کی جانب سے یہ شرائط قبول کرنے کا مجاز ہے۔",
          "یہ شرائط عربی اور اردو میں بھی دستیاب ہیں۔ اگر مختلف نسخوں میں فرق ہو تو انگریزی نسخہ نافذ ہوگا۔",
        ],
      },
      {
        h: "سروس",
        p: [
          "Table & Bell ڈیجیٹل ویٹنگ لسٹ، ٹیبل آرڈرنگ، کچن اسکرین، عملے کے ٹولز، لویلٹی، ٹراویا اور رپورٹس فراہم کرتا ہے۔ فیچرز پلان پر منحصر ہیں۔",
          "Table & Bell مہمانوں سے ادائیگی وصول نہیں کرتا۔ یہ صرف مہمان کا منتخب کردہ ادائیگی کا طریقہ ریکارڈ کرتا ہے؛ رقم ریسٹورنٹ اپنی کارڈ مشین، کیش کاؤنٹر یا پیمنٹ اکاؤنٹ کے ذریعے وصول کرتا ہے۔",
        ],
      },
      {
        h: "اکاؤنٹس اور سیکیورٹی",
        list: [
          "پاس ورڈ خفیہ رکھیں، عملے کے ہر رکن کو اس کا اپنا لاگ ان دیں، اور ہر شخص کے لیے مناسب عہدہ منتخب کریں۔",
          "آپ کے ریسٹورنٹ کے اکاؤنٹ میں جو کچھ ہوتا ہے اس کی ذمہ داری آپ پر ہے۔ اگر آپ کو لگے کہ کسی نے اجازت کے بغیر اسے استعمال کیا ہے تو فوراً support@tableandbell.com پر ہمیں اطلاع دیں۔",
          "اکاؤنٹس کی حفاظت کے لیے ہم بار بار ناکام لاگ ان اور مشکوک سرگرمی کو محدود کر سکتے ہیں۔",
        ],
      },
      {
        h: "ریسٹورنٹ کی ذمہ داریاں",
        list: [
          "مینیو آئٹمز، قیمتوں، الرجی کی معلومات اور اوقاتِ کار کو درست رکھیں۔ مہمان آپ کی شائع کردہ معلومات پر انحصار کرتے ہیں۔",
          "مہمانوں کی معلومات صرف اپنے مہمانوں کی خدمت اور اپنا ریسٹورنٹ چلانے کے لیے استعمال کریں، اور آپ پر لاگو ڈیٹا تحفظ کے قوانین کی پابندی کریں۔",
          "Table & Bell کو اسپیم یا گمراہ کن پیغامات بھیجنے، یا کسی غیر قانونی کام کے لیے استعمال نہ کریں۔",
        ],
      },
      {
        h: "قابلِ قبول استعمال",
        list: [
          "سروس کو توڑنے، اس پر غیر ضروری بوجھ ڈالنے، یا اس کی سیکیورٹی کو بائی پاس کرنے کی کوشش نہ کریں، اور کسی دوسرے ریسٹورنٹ کی معلومات تک رسائی حاصل نہ کریں۔",
          "ویٹنگ لسٹ میں جعلی انٹریاں نہ ڈالیں، سروس کی جھوٹی درخواستیں نہ بھیجیں، اور کسی دوسرے شخص کے ٹکٹ یا ٹیبل لنک کا غلط استعمال نہ کریں۔",
          "جو ٹریفک یا رسائی سروس یا دوسرے صارفین کو خطرے میں ڈالے، ہم اسے بلاک یا معطل کر سکتے ہیں۔",
        ],
      },
      {
        h: "پلانز، ٹرائل اور بلنگ",
        list: [
          "کوئی مفت پلان نہیں ہے۔ Table & Bell کے دو بامعاوضہ پلان ہیں، اسٹارٹر اور پرو، جن میں ایک جیسے فیچرز ہیں؛ فرق صرف یہ ہے کہ کتنے اسٹاف لاگ اِن کر سکتے ہیں۔ قیمتیں قیمتوں کے صفحے پر دکھائی گئی ہیں۔",
          "ہر نئے ریسٹورنٹ کو تمام فیچرز کے ساتھ 15 دن کا مفت ٹرائل ملتا ہے۔ ٹرائل شروع کرنے کے لیے کارڈ کی ضرورت نہیں۔",
          "اگر ٹرائل ختم ہونے پر کوئی پلان فعال نہ ہو تو اکاؤنٹ مزید 3 دن مکمل طور پر قابلِ استعمال رہتا ہے اور ہم انتباہ دکھاتے ہیں۔ اس کے بعد اکاؤنٹ صرف دیکھنے کے لیے (read-only) ہو جاتا ہے: آپ اپنا ڈیٹا دیکھ سکتے ہیں، پرانی رسیدیں پرنٹ کر سکتے ہیں، رپورٹس ایکسپورٹ کر سکتے ہیں اور پلان خرید سکتے ہیں، لیکن مہمان ویٹنگ لسٹ میں شامل نہیں ہو سکتے یا آرڈر نہیں دے سکتے، اور اسٹاف مہمانوں کو بٹھا نہیں سکتے، آرڈر نہیں لے سکتے یا مینو میں تبدیلی نہیں کر سکتے۔ پلان خریدتے ہی سب کچھ فوراً بحال ہو جاتا ہے۔ read-only ہونے کی وجہ سے کچھ بھی حذف نہیں ہوتا۔",
          "بامعاوضہ پلانز کا بل ہر ماہ پیشگی ہمارے پیمنٹ فراہم کنندہ کے ذریعے بنتا ہے۔ قیمتیں قیمتوں کے صفحے پر دکھائی گئی ہیں اور وہاں بیان کے مطابق ٹیکس سمیت یا ٹیکس کے بغیر ہو سکتی ہیں۔",
          "آپ کسی بھی وقت منسوخ کر سکتے ہیں۔ منسوخی موجودہ ادا شدہ ماہ کے اختتام پر مؤثر ہوتی ہے، اور پھر اکاؤنٹ اوپر بیان کردہ طریقے سے read-only ہو جاتا ہے۔ پہلے سے ادا شدہ فیس واپس نہیں کی جاتی، سوائے اس کے کہ قانون اس کا تقاضا کرے۔",
          "کسی موجودہ سبسکرپشن کی قیمت تبدیل کرنے سے کم از کم 30 دن پہلے ہم ای میل کے ذریعے اطلاع دیں گے۔",
        ],
      },
      {
        h: "آپ کا ڈیٹا",
        p: [
          "آپ کے ریسٹورنٹ کی معلومات آپ کی ملکیت ہیں۔ آپ ہمیں صرف سروس فراہم کرنے اور بہتر بنانے کے لیے انہیں محفوظ اور پراسیس کرنے کی اجازت دیتے ہیں، جیسا کہ ہماری رازداری کی پالیسی میں بیان کیا گیا ہے۔",
          "آپ ہم سے اپنے ریسٹورنٹ کے ڈیٹا کی کاپی مانگ سکتے ہیں، یا اکاؤنٹ بند کرتے وقت اسے حذف کرنے کی درخواست کر سکتے ہیں۔",
        ],
      },
      {
        h: "دستیابی اور تبدیلیاں",
        p: [
          "ہم Table & Bell کو دستیاب اور تیز رکھنے کی کوشش کرتے ہیں، لیکن یہ وعدہ نہیں کر سکتے کہ یہ کبھی منقطع نہیں ہوگی۔ اپنی قطار سنبھالنے کا کوئی سادہ متبادل طریقہ رکھیں، مثلاً نام پکارنا۔",
          "ہم فیچرز کو بہتر، تبدیل یا ختم کر سکتے ہیں۔ اگر کسی تبدیلی سے بامعاوضہ پلان میں شامل سہولتیں نمایاں طور پر کم ہوتی ہیں تو ہم آپ کو پہلے سے بتائیں گے۔",
        ],
      },
      {
        h: "ہماری ملکیت",
        p: ["Table & Bell، اس کا سافٹ ویئر، ڈیزائن اور برانڈ ہماری ملکیت ہیں۔ آپ انہیں صرف سروس کے حصے کے طور پر استعمال کر سکتے ہیں۔ آپ کا اپنا لوگو، مینیو اور تصاویر آپ کی ملکیت رہتی ہیں۔"],
      },
      {
        h: "سروس کا خاتمہ",
        p: ["آپ ہم سے رابطہ کر کے کسی بھی وقت اپنا اکاؤنٹ بند کر سکتے ہیں۔ جو اکاؤنٹ ان شرائط کی خلاف ورزی کرے، ہم اسے معطل یا بند کر سکتے ہیں، جہاں مناسب ہو وہاں پہلے تنبیہ کرنے کے بعد۔"],
      },
      {
        h: "ذمہ داری",
        p: [
          'سروس "جیسی ہے" کی بنیاد پر فراہم کی جاتی ہے۔ جس حد تک قانون اجازت دیتا ہے، ہم بالواسطہ نقصانات، مثلاً منافع کے نقصان، کے ذمہ دار نہیں، اور کسی بھی دعوے میں ہماری کل ذمہ داری اس فیس تک محدود ہے جو آپ نے دعوے سے پہلے کے تین ماہ میں ہمیں ادا کی۔',
          "ان شرائط میں کوئی بات ایسے حقوق کو محدود نہیں کرتی جنہیں قانون محدود کرنے کی اجازت نہیں دیتا۔",
        ],
      },
      {
        h: "نافذ العمل قانون",
        p: [
          "Table & Bell فراہم کرنے والی کمپنی محمود اینڈ سنز ٹیکنالوجیز (پرائیویٹ) لمیٹڈ (Mahmood & Sons Technologies (Private) Limited)، جو پاکستان میں رجسٹرڈ کمپنی ہے (SECP CUIN 0369490، FBR NTN K733022، PSEB رجسٹریشن Z-25-23860/26)، اور جس کا رجسٹرڈ دفتر Double Flat, 2nd Floor, Satti Plaza, Gul Ahmed Block, Phase 4-C (C11-4), Ghauri Town, Islamabad, Pakistan میں ہے، اور اس کا انتظام پاکستان سے ہوتا ہے۔ یہ شرائط پاکستان کے قوانین کے تابع ہیں، اور ان سے متعلق کسی بھی تنازعے پر پاکستان کی عدالتوں کو دائرہ اختیار حاصل ہے۔",
          "اگر آپ صارف ہیں تو یہ شق آپ سے وہ کوئی تحفظ نہیں چھینتی جو آپ کو اپنے ملک کے قوانین کے تحت حاصل ہے۔",
        ],
      },
      {
        h: "ان شرائط میں تبدیلیاں",
        p: ["ہم ان شرائط میں ترمیم کر سکتے ہیں۔ ہم اس صفحے کے اوپر تاریخ تبدیل کریں گے اور اہم تبدیلیوں کے نافذ ہونے سے پہلے اکاؤنٹ مالکان کو ای میل کے ذریعے آگاہ کریں گے۔"],
      },
      {
        h: "رابطہ",
        p: ["ان شرائط سے متعلق سوالات: support@tableandbell.com۔ بلنگ سے متعلق سوالات: billing@tableandbell.com۔"],
      },
    ],
  },
};

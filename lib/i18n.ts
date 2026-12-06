// Arabic version. The app builds every sentence in English (rules, messages,
// answers); this file turns a finished English sentence into Arabic.
//
//   - Fixed text: looked up as it is.
//   - Text with numbers or names: matched against a pattern, e.g.
//     "Credit score {#s} is below {#m}". {#x} matches a number, {$x} an
//     amount, {@x} a day or date, {x} anything.
//     What a pattern captures is translated too (amounts, dates, nicknames).
//   - Several sentences: if the whole text has no pattern, each sentence is
//     translated on its own.
//   - Anything unknown stays in English, so a missing line never breaks a page.
//
// In the Arabic text, {x} puts back what was captured, and {x:noun} writes the
// number with the noun in its right Arabic form (1, 2, 3-10, 11 and up).
// Numbers stay in Western digits, as on Omani bank statements.

export type Lang = "en" | "ar";

type Forms = [one: string, two: string, few: string, many: string];

const NOUNS: Record<string, Forms> = {
  months: ["شهر واحد", "شهران", "{n} أشهر", "{n} شهراً"],
  people: ["شخص واحد", "شخصان", "{n} أشخاص", "{n} شخصاً"],
  days: ["يوم واحد", "يومان", "{n} أيام", "{n} يوماً"],
  times: ["مرة واحدة", "مرتان", "{n} مرات", "{n} مرة"],
  circles: ["جمعية واحدة", "جمعيتان", "{n} جمعيات", "{n} جمعية"],
  characters: ["حرف واحد", "حرفان", "{n} أحرف", "{n} حرفاً"],
  colleagues: ["زميل واحد", "زميلان", "{n} زملاء", "{n} زميلاً"],
  texts: ["رسالة نصية واحدة", "رسالتان نصيتان", "{n} رسائل نصية", "{n} رسالة نصية"],
};

/** "6 months" in Arabic: the number with its noun in the right form. */
export function arCount(n: number, noun: keyof typeof NOUNS): string {
  const forms = NOUNS[noun];
  const form = n === 1 ? forms[0] : n === 2 ? forms[1] : n >= 3 && n <= 10 ? forms[2] : n === 0 ? forms[2] : forms[3];
  return form.replace("{n}", String(n));
}

/** The word alone, beside a big figure (the countdown): "يوم", "أيام" or "يوماً". */
export function arNoun(n: number, noun: "days"): string {
  const word = { days: ["يوم", "أيام", "يوماً"] }[noun];
  return n <= 2 ? word[0] : n <= 10 ? word[1] : word[2];
}

// --- Fixed words and sentences ------------------------------------------------

const WORDS: Record<string, string> = {
  // Brand and chrome
  "Jam'iya": "جمعية",
  "Jam’iya": "جمعية",
  "Jam'iya home": "الصفحة الرئيسية لجمعية",
  "Main": "القائمة الرئيسية",
  "My circles": "جمعياتي",
  "Join": "انضم",
  "Inbox": "الرسائل",
  "Check a payout": "تحقّق من دفعة",
  "Simulated demo data. No real money, accounts or credit checks.": "بيانات تجريبية للعرض. لا أموال أو حسابات أو فحوصات ائتمانية حقيقية.",
  "Loading": "جارٍ التحميل",
  "Loading circle": "جارٍ تحميل الجمعية",
  "You": "أنت",
  "New": "جديد",
  "OK": "حسناً",
  "Next": "التالي",
  "Back": "رجوع",
  "Change": "تغيير",
  "Sign up": "سجّل",
  "Sign up first": "سجّل أولاً",

  // Nicknames (the Omani words members see instead of names)
  "Frankincense": "اللبان",
  "Bakhoor": "البخور",
  "Oud": "العود",
  "Date Palm": "النخلة",
  "Dhow": "الداو",
  "Khanjar": "الخنجر",
  "Falcon": "الصقر",
  "Kahwa": "القهوة",
  "Falaj": "الفلج",
  "Khareef": "الخريف",
  "Jebel Akhdar": "الجبل الأخضر",
  "Damask Rose": "الورد الجبلي",
  "Sea Turtle": "السلحفاة البحرية",
  "Nizwa Fort": "قلعة نزوى",
  "Pearl": "اللؤلؤة",
  "Crescent": "الهلال",
  "Kingfish": "الكنعد",
  "Wahiba Sands": "رمال وهيبة",
  "Desert Camp": "المخيم الصحراوي",
  "Seashell": "المحارة",

  // The ready-made people
  "Maryam Al Lawati": "مريم اللواتي",
  "Faisal Al Harthy": "فيصل الحارثي",
  "Priya Nair": "بريا ناير",
  "Fatma Al Kindi": "فاطمة الكندي",
  "Salim Al Balushi": "سالم البلوشي",
  "Khalid Al Siyabi": "خالد السيابي",
  "Maryam": "مريم",
  "Faisal": "فيصل",
  "Aisha": "عائشة",
  "Priya": "بريا",
  "Fatma": "فاطمة",
  "Salim": "سالم",
  "Khalid": "خالد",
  "Good score": "درجة جيدة",
  "OK score, paid late in the month": "درجة مقبولة، راتبه آخر الشهر",
  "Score too low to join": "درجة أقل من المطلوب للانضمام",
  "none": "لا توجد",

  // Home
  "Save every month. Get it all at once.": "ادّخر كل شهر. واستلم المبلغ كاملاً دفعة واحدة.",
  "A group pays the same amount each month.": "مجموعة تدفع المبلغ نفسه كل شهر.",
  "Each month, one person gets the full amount.": "وفي كل شهر يستلم شخص واحد المبلغ كاملاً.",
  "The bank keeps the money safe.": "والبنك يحفظ المال بأمان.",
  "A group of six, you in gold": "مجموعة من ستة أشخاص، وأنت بالذهبي",
  "4 steps": "4 خطوات",
  "Choose an amount": "اختر المبلغ",
  "We check you": "نتحقق منك",
  "Your credit score and salary.": "درجتك الائتمانية وراتبك.",
  "We find your group": "نجد مجموعتك",
  "People who chose the same.": "أشخاص اختاروا الشيء نفسه.",
  "Everyone gets a turn": "لكلٍّ دوره",

  // My circles
  "Then pick an amount to start a circle.": "ثم اختر مبلغاً لتبدأ جمعية.",
  "Join a circle": "انضم إلى جمعية",
  "Verified salary": "الراتب المُتحقق منه",
  "Payday": "يوم الراتب",
  "Credit score": "الدرجة الائتمانية",
  "None yet": "لا توجد بعد",
  "No circles yet": "لا توجد جمعيات بعد",
  "Choose an amount to start.": "اختر مبلغاً لتبدأ.",
  "Your circles": "جمعياتك",
  "Running": "جارية",
  "Finished: everyone got paid": "انتهت: استلم الجميع",

  // Your record
  "Your record": "سجلّك",
  "Every payout day, in all your circles": "كل أيام الدفعات، في كل جمعياتك",
  "Paid in full": "دُفع كاملاً",
  "We covered you": "غطّينا عنك",
  "Paid back": "سُدّد",
  "Circles finished": "جمعيات مكتملة",
  "Your record starts on your first payout day.": "يبدأ سجلّك في أول يوم دفعة لك.",
  "We covered you 1 time.": "غطّينا عنك مرة واحدة.",
  "You paid it all back.": "وسدّدت كل شيء.",
  "You finished 1 circle.": "أكملت جمعية واحدة.",
  "Paying on time like this can help your credit score.": "الدفع في الموعد هكذا يمكن أن يحسّن درجتك الائتمانية.",
  "You have no credit score yet.": "ليست لديك درجة ائتمانية بعد.",
  "This record shows how you pay, and can help you get one.": "هذا السجل يبيّن طريقة دفعك، ويمكن أن يساعدك في الحصول عليها.",

  // Ask a question
  "Ask a question": "اسأل سؤالاً",
  "About your payout, what you pay, your deposit or your risk score": "عن دفعتك، وما تدفعه، والتأمين، ودرجة المخاطر",
  "Suggested questions": "أسئلة مقترحة",
  "When do I get paid?": "متى أستلم دفعتي؟",
  "What if I am short on payout day?": "ماذا لو كان مبلغي ناقصاً يوم الدفعة؟",
  "When do I get my deposit back?": "متى يعود لي التأمين؟",
  "Why is my risk score this number?": "لماذا درجة المخاطر عندي بهذا الرقم؟",
  "Your question": "سؤالك",
  "Type your question": "اكتب سؤالك",
  "Ask": "اسأل",
  "Finding the answer…": "جارٍ البحث عن الإجابة…",
  "It counts as 1 late payment.": "ويُحسب كدفعة متأخرة واحدة.",
  "You get it back when the circle ends.": "ويعود إليك عند انتهاء الجمعية.",
  "Nothing adds to it.": "لا شيء يرفعها.",
  "There is no fee to join.": "لا توجد رسوم للانضمام.",
  "Members only see nicknames, never names.": "يرى الأعضاء الألقاب فقط، ولا يرون الأسماء أبداً.",
  "Yours is shown at the top of this page.": "لقبك ظاهر أعلى هذه الصفحة.",
  "On each payout day, a computer picks one person who has not been paid yet, at random.":
    "في كل يوم دفعة، يختار الحاسوب عشوائياً شخصاً لم يستلم بعد.",
  "Each payout has a code, so anyone can run it again and get the same result.":
    "لكل دفعة رمز، فيستطيع أي شخص إعادة الاختيار والحصول على النتيجة نفسها.",
  "Your circle is still finding people.": "جمعيتك ما زالت تبحث عن أعضاء.",
  "Payouts start once it is full.": "تبدأ الدفعات عند اكتمالها.",
  "Your circle is finished, so nothing more is taken.": "انتهت جمعيتك، فلن يُخصم شيء بعد الآن.",
  "I can answer questions about your circle: your payout, what you pay, your deposit, your risk score, or what happens if you are short.":
    "أستطيع الإجابة عن أسئلة حول جمعيتك: دفعتك، وما تدفعه، والتأمين، ودرجة المخاطر، أو ما يحدث إذا كان مبلغك ناقصاً.",
  // Risk factor names, lower case as the ready answers list them
  "credit score": "الدرجة الائتمانية",
  "amount vs salary": "المبلغ مقارنة بالراتب",
  "past payments": "الدفعات السابقة",
  "payday": "يوم الراتب",
  "already paid out": "الاستلام السابق",

  // Circle page
  "Circle not found": "لم نجد الجمعية",
  "This circle is gone": "هذه الجمعية لم تعد موجودة",
  "Reset demo removes all circles.": "إعادة ضبط العرض تحذف كل الجمعيات.",
  "Your nickname:": "لقبك:",
  "Then your circle starts.": "ثم تبدأ جمعيتك.",
  "Waiting": "ينتظر",
  "Paid": "تم الاستلام",
  "Just paid": "استلم للتو",
  "Next payout": "الدفعة القادمة",
  "People": "الأعضاء",
  "Nicknames only": "بالألقاب فقط",
  "Searching": "جارٍ البحث",
  "Found": "تم العثور عليه",
  "Payouts": "الدفعات",
  "No.": "رقم",
  "Paid to": "المستلم",
  "Draw code": "رمز السحب",
  "Amount": "المبلغ",
  "You got paid": "استلمت دفعتك",
  "Everyone else was told.": "وأُبلغ الجميع.",
  "Everyone was told.": "وأُبلغ الجميع.",
  "Your payout": "دفعتك",
  "Not yet": "ليس بعد",
  "Deposit": "التأمين",
  "Back to you at the end": "يعود إليك في النهاية",
  "Given back": "أُعيد إليك",
  "Risk score": "درجة المخاطر",
  "Low": "منخفضة",
  "Medium": "متوسطة",
  "High": "مرتفعة",
  "0 to 29 is low, 30 to 59 is medium, 60 and up is high.": "من 0 إلى 29 منخفضة، ومن 30 إلى 59 متوسطة، ومن 60 فأكثر مرتفعة.",
  "How we worked it out": "كيف حسبناها",
  "Amount vs salary": "المبلغ مقارنة بالراتب",
  "Past payments": "الدفعات السابقة",
  "Already paid out": "الاستلام السابق",
  "No credit score yet": "لا توجد درجة ائتمانية بعد",
  "Not paid out yet": "لم تستلم بعد",
  "Total": "المجموع",
  "Counted up to 100": "حُسبت حتى 100",
  "Your reminder": "تذكيرك",
  "We paid it, so the group still got the full amount.": "دفعناه عنك، فاستلمت المجموعة المبلغ كاملاً.",
  "This counts as 1 late payment.": "ويُحسب كدفعة متأخرة واحدة.",
  "Paid back from your bank account.": "سُدّد من حسابك البنكي.",
  "This counts as paid on time.": "ويُحسب كدفعة في موعدها.",
  "We paid": "دفعنا",
  "Taken from your bank account": "يُخصم من حسابك البنكي",
  "Finding people": "البحث عن أعضاء",
  "Finished": "منتهية",

  // Thank you
  "Not finished yet": "لم تنتهِ بعد",
  "This page opens when everyone has been paid": "تفتح هذه الصفحة عندما يستلم الجميع",
  "Keep going: your turn is coming.": "استمر: دورك قادم.",
  "Back to the circle": "العودة إلى الجمعية",
  "Thank you.": "شكراً لك.",
  "Everyone got paid.": "استلم الجميع.",
  "You paid in": "دفعت",
  "You got": "استلمت",
  "Deposit back": "التأمين المُسترد",
  "Back in your bank account": "عاد إلى حسابك البنكي",
  "Start a new circle": "ابدأ جمعية جديدة",
  "See the circle": "عرض الجمعية",
  "See your record": "عرض سجلّك",

  // Inbox
  "All read": "كلها مقروءة",
  "Mark all read": "تعليم الكل كمقروء",
  "No messages yet": "لا توجد رسائل بعد",
  "We will message you when your circle starts, and after every payout.": "سنراسلك عند بدء جمعيتك، وبعد كل دفعة.",
  "View your circle summary": "عرض ملخص جمعيتك",
  "Open circle": "فتح الجمعية",
  "Your circle is full": "اكتملت جمعيتك",
  "Circle finished": "انتهت الجمعية",
  "It was sent to your bank account.": "أُرسل إلى حسابك البنكي.",

  // Demo controls
  "Demo controls": "أدوات العرض",
  "Demo": "تجربة",
  "Simulated date": "التاريخ التجريبي",
  "Join a circle first": "انضم إلى جمعية أولاً",
  "Fast-forward": "تقديم الوقت",
  "to payout": "إلى يوم الدفعة",
  "Short": "نقص",
  "next payout": "في الدفعة القادمة",
  "Reset": "إعادة ضبط",
  "demo": "العرض",
  "Demo reset.": "أُعيد ضبط العرض.",

  // Join
  "Duration": "المدة",
  "Confirm": "التأكيد",
  "Steps": "الخطوات",
  "We need to check your credit score and salary.": "نحتاج إلى التحقق من درجتك الائتمانية وراتبك.",
  "You can't join this one.": "لا يمكنك الانضمام إلى هذه.",
  "See why above.": "انظر السبب أعلاه.",
  "Select how much you want to contribute": "اختر المبلغ الذي تريد دفعه",
  "For how many months?": "لكم شهراً؟",
  "1 person gets paid each month, so 6 months means 6 people.": "يستلم شخص واحد كل شهر، فمدة 6 أشهر تعني 6 أشخاص.",
  "You can join": "يمكنك الانضمام",
  "Check and confirm": "راجع وأكّد",
  "You pay each month": "تدفع كل شهر",
  "Deposit, returned at the end": "التأمين، يعود إليك في النهاية",
  "First payout": "أول دفعة",
  "You can't join": "لا يمكنك الانضمام",
  "Your agreement": "موافقتك",
  "Some tips on your circle page are written by AI (Claude, made by Anthropic). For this, we send Anthropic your first name, credit score, payday, past payments, this circle's amount and what share of your salary it is, and whether we covered you. Never your full name.":
    "بعض النصائح في صفحة جمعيتك يكتبها الذكاء الاصطناعي (Claude من Anthropic). لذلك نرسل إلى Anthropic اسمك الأول، ودرجتك الائتمانية، ويوم راتبك، ودفعاتك السابقة، ومبلغ هذه الجمعية ونسبته من راتبك، وما إذا كنا قد غطّينا عنك. ولا نرسل اسمك الكامل أبداً.",
  "No credit score yet, so we checked your salary instead": "لا توجد درجة ائتمانية بعد، لذلك تحققنا من راتبك بدلاً منها",

  // How it works
  "Every month, a new person gets paid.": "كل شهر، يستلم شخص جديد.",
  "Short one month?": "ينقصك المبلغ في شهر ما؟",
  "Your turn.": "دورك.",
  "Everyone got a turn.": "أخذ الجميع دورهم.",
  "Everyone gets a turn.": "لكلٍّ دوره.",
  "They only see your nickname.": "ولا يرون إلا لقبك.",
  "Every month, a new person.": "كل شهر شخص جديد.",
  "How your circle works": "كيف تعمل جمعيتك",
  "Pause": "إيقاف مؤقت",
  "Play": "تشغيل",

  // Sign up
  "Please write your name": "اكتب اسمك من فضلك",
  "Please write your salary": "اكتب راتبك من فضلك",
  "Write a day from 1 to 30": "اكتب يوماً من 1 إلى 30",
  "What we check": "ما نتحقق منه",
  "Your credit score.": "درجتك الائتمانية.",
  "It must be 500 or more.": "يجب أن تكون 500 أو أكثر.",
  "No score yet?": "ليست لديك درجة بعد؟",
  "We check your salary instead.": "نتحقق من راتبك بدلاً منها.",
  "Your salary.": "راتبك.",
  "What you pay each month can be at most 40% of your monthly salary.": "ما تدفعه كل شهر لا يتجاوز 40% من راتبك الشهري.",
  "Quick start: pick a person": "بداية سريعة: اختر شخصاً",
  "Or create a new profile": "أو أنشئ ملفاً جديداً",
  "Name": "الاسم",
  "Others will not see it": "لن يراه الآخرون",
  "Monthly salary (OMR)": "الراتب الشهري (ر.ع.)",
  "Payday (day of the month)": "يوم الراتب (يوم من الشهر)",
  "Credit score (demo)": "الدرجة الائتمانية (تجريبية)",

  // Not found
  "Page not found": "الصفحة غير موجودة",
  "Nothing here": "لا شيء هنا",
  "Go back to your circles.": "ارجع إلى جمعياتك.",

  // Check a payout
  "Every payout has a code.": "لكل دفعة رمز.",
  "Type one in and we pick again with it.": "اكتبه وسنعيد الاختيار به.",
  "The same code always picks the same person.": "الرمز نفسه يختار الشخص نفسه دائماً.",
  "Check": "تحقّق",
  "No payout has this code yet.": "لا توجد دفعة بهذا الرمز بعد.",
  "Same as the payout record.": "مطابق لسجل الدفعات.",
  "Only the code and this list are used. Nothing else.": "لا نستخدم إلا الرمز وهذه القائمة. لا شيء غيرهما.",
  "Payouts so far": "الدفعات حتى الآن",
  "No payouts yet": "لا توجد دفعات بعد",
  "Use Fast-forward to make the first payout.": "استخدم «تقديم الوقت» لإجراء أول دفعة.",
  "Tap a code to check it": "اضغط على رمز للتحقق منه",
  "Picked": "اختير",
  "Best fit for you": "الأنسب لك",

  // The bank's view
  "Bank": "البنك",
  "view": "عرض",
  "For the pitch": "للعرض التقديمي",
  "The bank's view": "ما يراه البنك",
  "Members never see this page. Every figure comes from the demo on this device.": "لا يرى الأعضاء هذه الصفحة. كل رقم هنا من العرض على هذا الجهاز.",
  "Money": "المال",
  "Deposits held": "التأمينات المحفوظة",
  "Cover fees earned": "رسوم التغطية المكتسبة",
  "Still to be paid back": "ما زال ينتظر السداد",
  "Collected": "المبالغ المحصّلة",
  "Paid out": "المبالغ المدفوعة",
  "Circles": "الجمعيات",
  "People in running circles": "الأعضاء في الجمعيات الجارية",
  "Circles at risk": "جمعيات معرّضة للخطر",
  "No circle is at risk right now.": "لا توجد جمعية معرّضة للخطر الآن.",
  "At risk": "معرّضة للخطر",
  "Building a credit record": "بناء سجل ائتماني",
  "People with no credit score, and how they pay": "أشخاص بلا درجة ائتمانية، وطريقة دفعهم",
  "Nobody without a credit score yet": "لا يوجد أحد بلا درجة ائتمانية بعد",
  "Sign up as Priya or Khalid to see one.": "سجّل باسم بريا أو خالد لترى ذلك.",
  "Nickname": "اللقب",
  "Circle": "الجمعية",
  "We covered": "غطّينا",
  "How the bank gains": "ما يكسبه البنك",
  "Deposits: the bank holds them for as long as each circle runs.": "التأمينات: يحتفظ بها البنك طوال مدة كل جمعية.",
  "Payment records: people with no credit score build one, and the bank can offer them more.": "سجلات الدفع: من ليست لديه درجة ائتمانية يبني سجلاً، ويستطيع البنك أن يقدّم له المزيد.",
  "Back to the app": "العودة إلى التطبيق",
  "It is the smallest amount.": "هذا أصغر مبلغ.",
  "See it as a message": "شاهدها كرسالة",
  "Preview only. Nothing is sent in this demo.": "معاينة فقط. لا يُرسل شيء في هذا العرض.",
  "Text message": "رسالة نصية",
  WhatsApp: "واتساب",
  "No length limit": "بلا حد للطول",
  "Aisha Al Rawahi": "عائشة الرواحي",
  "Employer pilot: matched with colleagues": "تجربة جهة العمل: مع زملائها فقط",
  "Waha Trading": "الواحة للتجارة",
  "Where you work (optional)": "جهة عملك (اختياري)",
  "Employer pilot: we match you only with colleagues paid on your payday.": "تجربة جهة العمل: نجمعك فقط مع زملاء يتقاضون رواتبهم في يوم راتبك.",
  "Employer pilot": "تجربة جهة العمل",
};

// --- Sentences with numbers, amounts, dates or names ---------------------------
// Order matters: the first pattern that fits wins, so the specific ones come
// before the ones that start with an open capture.

const PATTERNS: [string, string][] = [
  ["{#c} characters, 1 text message", "{c:characters}، رسالة نصية واحدة"],
  ["{#c} characters, {#m} text messages", "{c:characters}، {m:texts}"],
  // Titles and short lines
  ["{$a} a month for {#n} months", "{a} شهرياً لمدة {n:months}"],
  ["{#n} months", "{n:months}"],
  ["Finding people: {#a} of {#b}", "البحث عن أعضاء: {a} من {b}"],
  ["Payout {#a} of {#b} in {#d} days", "الدفعة {a} من {b} بعد {d:days}"],
  ["Payout {#a} of {#b} tomorrow", "الدفعة {a} من {b} غداً"],
  ["Payout {#a} of {#b} today", "الدفعة {a} من {b} اليوم"],
  ["Payout {#a} of {#b}", "الدفعة {a} من {b}"],
  ["Payout {#a}", "الدفعة {a}"],
  ["Paid (payout {#a})", "استلم (الدفعة {a})"],
  ["Month {#a} of {#b}", "الشهر {a} من {b}"],
  ["Your nickname: {x}", "لقبك: {x}"],
  ["Signed in as {x}.", "مسجّل باسم {x}."],
  ["{#n} unread", "{n} غير مقروءة"],
  ["{#n} new", "{n} جديدة"],
  ["Draw code {x}", "رمز السحب {x}"],
  ["Jump to the {@d}", "انتقل إلى يوم {d}"],
  ["Fee ({p})", "الرسوم ({p})"],
  ["Deposit {$a}", "التأمين {a}"],
  ["For example {x}", "مثلاً {x}"],

  // Home
  ["{$a} to {b} a month.", "من {a} إلى {b} شهرياً."],
  ["On the {@d} of each month, one person gets paid.", "يوم {d} من كل شهر، يستلم شخص واحد."],

  // Record
  ["You paid in full {#a} of {#b} times.", "دفعت المبلغ كاملاً في {a} من أصل {b:times}."],
  ["We covered you {#n} times.", "غطّينا عنك {n:times}."],
  ["You paid back {#a}, {#b} still to come.", "سدّدت {a}، وبقي {b}."],
  ["You finished {#n} circles.", "أكملت {n:circles}."],

  // Circle page
  ["Your payout: {$a}.", "دفعتك: {a}."],
  ["Your payout: {$a}", "دفعتك: {a}"],
  ["{#a} of {#b} seats filled", "المقاعد الممتلئة: {a} من {b}"],
  ["{#n} more to find.", "بقي {n:people}."],
  ["{#a} of {#b} people paid", "استلم {a} من {b}"],
  ["{#a} of {#b} payouts done", "الدفعات المنجزة: {a} من {b}"],
  ["None yet. First one: {@d}", "لا شيء بعد. أول دفعة: {d}"],
  ["Picking 1 of {#n} people", "نختار واحداً من {n:people}"],
  ["Your next payday is the {@d}.", "يوم راتبك القادم: {d}."],
  ["You were {$a} short of {b}.", "كان ينقصك {a} من {b}."],
  ["Sent on payday, the {@d}", "يُرسل في يوم الراتب، يوم {d}"],
  ["Sent on the {@d}, 2 days before", "يُرسل يوم {d}، قبلها بيومين"],
  ["All {#n} people got paid", "استلم جميع الأعضاء، وعددهم {n}"],
  ["Thank you, {x}.", "شكراً لك يا {x}."],
  ["You and {#n} others finished your circle.", "أكملت جمعيتك مع {n} من الأعضاء الآخرين."],

  // Risk: the sentence, the factors and their rules
  ["Your risk score is {#s} out of 100, which is low.", "درجة المخاطر لديك {s} من 100، وهي منخفضة."],
  ["Your risk score is {#s} out of 100, which is medium.", "درجة المخاطر لديك {s} من 100، وهي متوسطة."],
  ["Your risk score is {#s} out of 100, which is high.", "درجة المخاطر لديك {s} من 100، وهي مرتفعة."],
  ["The biggest reasons: {a}, {b}.", "أهم الأسباب: {a}، {b}."],
  ["The biggest reasons: {a}.", "أهم الأسباب: {a}."],
  ["Credit score {#s} ({#g} or more)", "الدرجة الائتمانية {s} ({g} أو أكثر)"],
  ["Credit score {#s} (under {#g})", "الدرجة الائتمانية {s} (أقل من {g})"],
  ["Credit score {#s} is below {#m}", "الدرجة الائتمانية {s} أقل من {m}"],
  ["Credit score {#s} is {#m} or more", "الدرجة الائتمانية {s}، أي {m} أو أكثر"],
  ["{#a} on time, {#b} late, {#c} missed (counted up to {#d})", "{a} في الموعد، {b} متأخرة، {c} فائتة (حُسبت حتى {d})"],
  ["{#a} on time, {#b} late, {#c} missed", "{a} في الموعد، {b} متأخرة، {c} فائتة"],
  ["Salary comes on the {@d}, after the {@e}", "يصل الراتب يوم {d}، بعد يوم {e}"],
  ["Salary comes on the {@d}, before the {@e}", "يصل الراتب يوم {d}، قبل يوم {e}"],
  ["Already got paid, and the other points add up to {#b} (over {#t})", "استلمت دفعتك، ومجموع النقاط الأخرى {b} (أكثر من {t})"],
  ["Already got paid; the other points add up to {#b} (not over {#t})", "استلمت دفعتك، ومجموع النقاط الأخرى {b} (ليس أكثر من {t})"],
  ["+{#a} if your credit score is under {#b}, +{#c} if you have no score yet", "+{a} إذا كانت درجتك الائتمانية أقل من {b}، و+{c} إذا لم تكن لديك درجة بعد"],
  ["+{#a} if the monthly amount is over {b} of your salary, +{#c} if over {d}", "+{a} إذا زاد المبلغ الشهري عن {b} من راتبك، و+{c} إذا زاد عن {d}"],
  ["+{#a} for each late payment, +{#b} for each missed one (up to {#c})", "+{a} لكل دفعة متأخرة، و+{b} لكل دفعة فائتة (حتى {c})"],
  ["+{#a} if your salary comes after the {@d}", "+{a} إذا وصل راتبك بعد يوم {d}"],
  ["+{#a} if you were already paid and your other points are over {#b}", "+{a} إذا كنت قد استلمت ونقاطك الأخرى أكثر من {b}"],

  // Entry check
  ["{$a} a month ({p} of your salary)", "{a} شهرياً ({p} من راتبك)"],
  ["You already pay {$a} a month.", "تدفع حالياً {a} شهرياً."],
  ["Your limit is {c}", "حدّك هو {c}"],
  ["Over your limit of {c}", "يتجاوز حدّك البالغ {c}"],
  ["Within your limit of {c}, with the {$a} you already pay", "ضمن حدّك البالغ {c}، مع {a} التي تدفعها حالياً"],
  ["Within your limit of {c}", "ضمن حدّك البالغ {c}"],

  // Join
  ["You pay it on the {@d}.", "تدفعه يوم {d}."],
  [
    "I agree to contribute {$a} on the {@d} of each month for {#n} months, and if I cannot pay in full, Jam'iya may cover the shortfall and recover it, plus a {p} fee, from my account.",
    "أوافق على دفع {a} يوم {d} من كل شهر لمدة {n:months}، وإذا لم أستطع الدفع كاملاً، يجوز لجمعية تغطية النقص واسترداده من حسابي مع رسوم {p}.",
  ],
  [
    "I authorise Jam'iya to take a one-time refundable deposit of {$a} when the circle starts, and to hold it until the circle ends.",
    "أفوّض جمعية بأخذ تأمين قابل للاسترداد لمرة واحدة بقيمة {a} عند بدء الجمعية، والاحتفاظ به حتى انتهائها.",
  ],

  // How it works
  ["We find {#n} people who chose the same.", "نجد {n:people} اختاروا الشيء نفسه."],
  ["We find {#n} colleagues who chose the same.", "نجد {n:colleagues} اختاروا الشيء نفسه."],
  ["We find {#n} people.", "نجد {n:people}."],
  ["We find {#n} colleagues.", "نجد {n:colleagues}."],
  ["We pay for you, for a {p} fee.", "ندفع عنك مقابل رسوم {p}."],
  ["On the {@d}, everyone pays {$a}.", "يوم {d}، يدفع الجميع {a}."],
  ["On the {@d} of each month everyone pays {$a}, and 1 person gets {b}.", "يوم {d} من كل شهر يدفع الجميع {a}، ويستلم شخص واحد {b}."],
  ["If you are short one month, we pay for you, for a {p} fee.", "إذا نقصك المبلغ في شهر ما، ندفع عنك مقابل رسوم {p}."],
  ["Everyone gets a turn, and your {$a} deposit comes back at the end.", "لكلٍّ دوره، ويعود تأمينك البالغ {a} في النهاية."],
  ["You get {$a}.", "تستلم {a}."],
  ["1 person gets {$a}.", "يستلم شخص واحد {a}."],
  ["Your {$a} deposit comes back.", "ويعود تأمينك البالغ {a}."],

  // Sign up
  ["Write a salary from 1 to {a}", "اكتب راتباً من 1 إلى {a}"],
  ["Salary {$a}, score {s}", "الراتب {a}، الدرجة {s}"],
  ["Lower salary, limit {$a} a month", "راتب أقل، حدّه {a} شهرياً"],
  ["No credit score, paid on the {@d}", "بلا درجة ائتمانية، راتبه يوم {d}"],
  ["Good: {#s}", "جيدة: {s}"],
  ["OK: {#s}", "مقبولة: {s}"],
  ["Too low: {#s}", "أقل من المطلوب: {s}"],

  // Messages (Inbox and the demo panel)
  ["We found all {#n} people.", "وجدنا الأعضاء جميعاً، وعددهم {n}."],
  ["We took your {$a} deposit from your bank account.", "أخذنا تأمينك البالغ {a} من حسابك البنكي."],
  ["First payout of {$a}: the {@d}.", "أول دفعة بقيمة {a}: يوم {d}."],
  ["You were {$a} short, so we paid it for you.", "كان ينقصك {a}، فدفعناه عنك."],
  ["You got paid {$a} for {m}.", "استلمت {a} عن {m}."],
  ["Keep paying {$a} each month until the end.", "استمر في دفع {a} كل شهر حتى النهاية."],
  ["You could be next: the {@d}.", "قد تكون التالي: يوم {d}."],
  ["Next payout: the {@d}.", "الدفعة القادمة: يوم {d}."],
  ["Your {$a} deposit is back in your bank account.", "عاد تأمينك البالغ {a} إلى حسابك البنكي."],

  // Ready answers and reminders
  ["We covered {$a} for you.", "غطّينا عنك {a}."],
  ["If you are short on the {@d}, we pay the rest so the group still gets paid.", "إذا كان مبلغك ناقصاً يوم {d}، ندفع الباقي حتى تستلم المجموعة كاملاً."],
  ["We take it back on your payday, the {@d}, with a {p} fee.", "ونستردّه في يوم راتبك، يوم {d}، مع رسوم {p}."],
  ["You got your deposit of {$a} back when the circle ended.", "استرددت تأمينك البالغ {a} عند انتهاء الجمعية."],
  ["Your deposit of {$a} is taken when the circle starts.", "يُؤخذ تأمينك البالغ {a} عند بدء الجمعية."],
  ["The bank holds your deposit of {$a}.", "يحتفظ البنك بتأمينك البالغ {a}."],
  ["You get it back after the last payout, on the {@d}.", "ويعود إليك بعد آخر دفعة، يوم {d}."],
  ["The only fee is {p} of any amount we cover for you.", "الرسوم الوحيدة هي {p} من أي مبلغ نغطّيه عنك."],
  ["Yours is {x}.", "لقبك هو {x}."],
  ["You got your payout of {$a} on the {@d}.", "استلمت دفعتك البالغة {a} يوم {d}."],
  ["Everyone in this circle got {$a}.", "استلم كل أعضاء هذه الجمعية {a}."],
  ["The next payout is on the {@d}.", "الدفعة القادمة يوم {d}."],
  ["One of the {#n} people still waiting, you included, gets {$a}, picked at random.", "واحد من {n:people} ما زالوا ينتظرون، وأنت منهم، يستلم {a}، ويُختار عشوائياً."],
  ["We take {$a} from your bank account on the {@d} of each month.", "نخصم {a} من حسابك البنكي يوم {d} من كل شهر."],
  ["Your salary comes on the {@d}, after that, so please keep the money aside.", "راتبك يصل يوم {d}، أي بعد ذلك، فاحتفظ بالمبلغ جانباً من فضلك."],
  ["Your salary comes on the {@d}, before that.", "راتبك يصل يوم {d}، أي قبل ذلك."],
  ["Hi {x}, today {$a} comes out of your bank account to pay back what we covered, so you don't need to do anything.", "مرحباً {x}، اليوم يُخصم {a} من حسابك البنكي لسداد ما غطّيناه عنك، فلا تحتاج إلى فعل أي شيء."],
  ["Hi {x}, please keep {$a} in your bank account for the {@d}, since your salary comes on the {p}.", "مرحباً {x}، احتفظ من فضلك بمبلغ {a} في حسابك البنكي ليوم {d}، لأن راتبك يصل يوم {p}."],
  ["Hi {x}, it's salary day, so please keep {$a} for the {@d}.", "مرحباً {x}، اليوم يوم الراتب، فاحتفظ من فضلك بمبلغ {a} ليوم {d}."],
  ["You asked: {x}", "سألت: {x}"],

  // Check a payout
  ["Draw codes are 8 letters and numbers, like {x}.", "رمز السحب 8 حروف وأرقام، مثل {x}."],
  ["{#n} people were waiting, in the order they joined:", "كان {n:people} ينتظرون، بترتيب انضمامهم:"],
  ["The code gives the number {#r}.", "الرمز يعطي الرقم {r}."],
  ["{#r} × {#n} = {#x}, so person number {#k} gets paid.", "{r} × {n} = {x}، إذن يستلم الشخص رقم {k}."],
  ["That is {x}.", "وهو «{x}»."],
  ["This does not match the payout record ({x}).", "لا يطابق سجل الدفعات («{x}»)."],

  // The bank's view
  ["{p} of {$a} covered", "{p} من {a} تمت تغطيتها"],
  ["Cover fees: {p} of every amount we cover, paid back on payday.", "رسوم التغطية: {p} من كل مبلغ نغطّيه، تُسدَّد في يوم الراتب."],
  ["{x} has {$a} to pay back on the {@d}", "على «{x}» سداد {a} يوم {d}"],
  ["{x} has been paid and has a high risk score ({#s})", "استلم «{x}» دفعته ودرجة المخاطر لديه مرتفعة ({s})"],

  // Best fit (Join)
  ["Best fit for you: {$a} a month", "الأنسب لك: {a} شهرياً"],
  ["With the {$x} you already pay, you would pay {$a} a month, {p} of your salary.", "مع {x} التي تدفعها حالياً، ستدفع {a} شهرياً، أي {p} من راتبك."],
  ["We suggest keeping it to {p} or less, so your risk score stays lower.", "ننصح بألا يتجاوز ذلك {p}، لتبقى درجة المخاطر لديك أقل."],
  ["Anything over {p} adds to your risk score.", "أي نسبة فوق {p} ترفع درجة المخاطر لديك."],
  ["It leaves you {$a} under your limit.", "ويبقى لك {a} دون حدّك."],

  // Last: patterns that start with an open capture
  ["Now the {@d}.", "اليوم: {d}."],
  ["Employer pilot: only colleagues at {x}, all paid on the {@d}.", "تجربة جهة العمل: زملاء من {x} فقط، وكلهم يتقاضون رواتبهم يوم {d}."],
  ["Only colleagues at {x}, all paid on the {@d}.", "زملاء من {x} فقط، وكلهم يتقاضون رواتبهم يوم {d}."],
  ["On the {@d}.", "يوم {d}."],
  ["On the {@d}", "يوم {d}"],
  ["{$a} is {p} of your salary", "{a} تساوي {p} من راتبك"],
  ["{$a} is {p} of your salary.", "{a} تساوي {p} من راتبك."],
  ["{$a} came out of your bank account on payday, including the {$f} fee.", "خُصم {a} من حسابك البنكي في يوم الراتب، شاملاً رسوم {f}."],
  ["{$a} comes out of your bank account on the {@d}.", "يُخصم {a} من حسابك البنكي يوم {d}."],
  ["{$a} comes out of your bank account on the {@d}, including the {$f} fee.", "يُخصم {a} من حسابك البنكي يوم {d}، شاملاً رسوم {f}."],
  ["{$a} goes to your bank account.", "يذهب {a} إلى حسابك البنكي."],
  ["{x} got paid {$a} for {m}.", "استلم «{x}» {a} عن {m}."],
  ["{x} got paid", "استلم «{x}»"],
  ["{x} got {$a}.", "استلم «{x}» {a}."], // older saved messages
  ["{x} gets {$a}.", "يستلم «{x}» {a}."],
  ["{$a} on the {@d}", "{a} يوم {d}"],
  ["{label} +{#n}", "{label} +{n}"],
];

// --- Pieces inside a sentence ---------------------------------------------------

const TOKENS: [RegExp, (m: RegExpExecArray) => string][] = [
  [/^OMR (\d[\d,]*(?:\.\d+)?)$/, (m) => `${m[1]} ر.ع.`],
  [/^(\d+)(?:st|nd|rd|th) of Month (\d+)$/, (m) => `${m[1]} من الشهر ${m[2]}`],
  [/^(\d+)(?:st|nd|rd|th)$/, (m) => m[1]],
  [/^Month (\d+)$/, (m) => `الشهر ${m[1]}`],
  [/^[+-]?[\d,.]+%?$/, (m) => m[0]],
];

// --- The translator -------------------------------------------------------------

// {#x} a number, {$x} an amount, {@x} a day or date, {x} anything.
const NUMBER = "[+-]?\\d[\\d,]*(?:\\.\\d+)?";
const SLOTS: Record<string, string> = {
  "#": `(${NUMBER})`,
  $: `(OMR ${NUMBER})`,
  "@": "(\\d+(?:st|nd|rd|th)(?: of Month \\d+)?)",
};

type Compiled = { re: RegExp; names: string[]; ar: string };

function escape(text: string): string {
  return text.replace(/[.*+?^$()|[\]\\]/g, "\\$&");
}

function compile([en, ar]: [string, string]): Compiled {
  const names: string[] = [];
  // Split into literal text and slots, so only the literal text is escaped.
  const source = en
    .split(/(\{[#$@]?\w+\})/)
    .map((part) => {
      const slot = /^\{([#$@]?)(\w+)\}$/.exec(part);
      if (!slot) return escape(part);
      names.push(slot[2]);
      // An open slot never crosses into the next sentence.
      return SLOTS[slot[1]] ?? "((?:(?![.?!] ).)+?)";
    })
    .join("");
  return { re: new RegExp(`^${source}$`), names, ar };
}

const COMPILED = PATTERNS.map(compile);

function fill(ar: string, values: Record<string, string>): string {
  return ar.replace(/\{(\w+)(?::(\w+))?\}/g, (_, name: string, noun?: string) => {
    const raw = values[name] ?? "";
    if (noun && noun in NOUNS) return arCount(Number(raw.replace(/,/g, "")), noun as keyof typeof NOUNS);
    return arabicOf(raw);
  });
}

/** Sentences: split after . ? or ! followed by a space. "OMR 0.6" stays whole. */
function sentences(text: string): string[] {
  return text.split(/(?<=[.?!])\s+(?=\S)/);
}

/** English to Arabic. Unknown text comes back unchanged. */
export function toArabic(text: string): string {
  return tidy(arabicOf(text));
}

function arabicOf(text: string): string {
  if (!text) return text;
  const word = WORDS[text];
  if (word !== undefined) return word;
  for (const p of COMPILED) {
    const m = p.re.exec(text);
    if (!m) continue;
    const values: Record<string, string> = {};
    p.names.forEach((name, i) => (values[name] = m[i + 1]));
    return fill(p.ar, values);
  }
  for (const [re, make] of TOKENS) {
    const m = re.exec(text);
    if (m) return make(m);
  }
  const parts = sentences(text);
  if (parts.length > 1) return parts.map(arabicOf).join(" ");
  return text;
}

/** "ر.ع." already ends with a full stop: drop the sentence's own. */
function tidy(text: string): string {
  return text.replace(/ر\.ع\.\./g, "ر.ع.");
}

/**
 * The text for one language. `en` may hold {name} or {#name} slots, filled from
 * `params` first; the finished English sentence is then translated.
 */
export function translate(lang: Lang, en: string, params?: Record<string, string | number>): string {
  const filled = params ? en.replace(/\{[#$@]?(\w+)\}/g, (slot, name: string) => (name in params ? String(params[name]) : slot)) : en;
  return lang === "ar" ? toArabic(filled) : filled;
}

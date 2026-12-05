/**
 * Knowledge base for the "Digital Arrest" scam.
 *
 * Every digital arrest scam follows the same script. Each stage lists the phrases
 * scammers use, why it is a red flag, and what a real authority would do instead.
 * Patterns are matched case-insensitively against what the caller says.
 */

/** @typedef {{ id: number, key: string, title: string, short: string, patterns: string[], flag: string, reality: string, weight: number }} Stage */

/** @type {Stage[]} */
export const STAGES = [
  {
    id: 1,
    key: "pretext",
    title: "The pretext",
    short: "A problem in your name",
    weight: 12,
    patterns: [
      "parcel", "package", "courier", "fedex", "dhl", "blue ?dart", "customs",
      "drugs?", "mdma", "narcotics?", "illegal items?", "fake passports?",
      "aadhaa?r (?:card |number )?(?:is |was )?(?:linked|used|misused)", "sim (?:card )?(?:is |was )?(?:used|registered|linked)",
      "your (?:phone )?number will be (?:blocked|disconnected|suspended)", "trai", "your bank account (?:is|was) used",
    ],
    flag: "They claim a parcel, SIM card, Aadhaar or bank account in your name is linked to a crime.",
    reality: "Real agencies do not call you about seized parcels or 'misused' Aadhaar. They send written notices.",
  },
  {
    id: 2,
    key: "transfer",
    title: "The transfer",
    short: "Passed to 'police'",
    weight: 14,
    patterns: [
      "connect(?:ing)? you to", "transfer(?:ring)? (?:the |your )?call", "forward(?:ing)? (?:the |your )?call",
      "press (?:1|one|9|nine)", "crime branch", "cyber ?(?:crime )?cell", "police station", "speak to the officer",
    ],
    flag: "Your call is being 'transferred' to police or another agency.",
    reality: "Real courier or telecom companies never forward your call to the police.",
  },
  {
    id: 3,
    key: "authority",
    title: "Fake authority",
    short: "Fake officer, CBI, video call",
    weight: 18,
    patterns: [
      "cbi", "ncb", "\\bed\\b", "enforcement directorate", "income tax", "rbi", "reserve bank",
      "mumbai police", "delhi police", "inspector", "dcp", "ips officer", "officer",
      "supreme court", "judge", "case (?:number|id|file)", "fir", "skype", "video call", "whatsapp video",
      "id card", "uniform",
    ],
    flag: "Someone claims to be an officer (police, CBI, ED, RBI, a judge) and may switch to a video call.",
    reality: "Real officers do not investigate you over Skype or WhatsApp video, and courts do not hold hearings on video calls with you at home.",
  },
  {
    id: 4,
    key: "threat",
    title: "Fear and arrest threat",
    short: "Threats of arrest",
    weight: 22,
    patterns: [
      "digital(?:ly)? arrest(?:ed)?", "under arrest", "arrest warrant", "warrant", "you will be arrested",
      "non[- ]?bailable", "money laundering", "hawala", "terror(?:ism|ist)? funding", "human trafficking",
      "jail", "prison", "legal action", "freeze (?:your )?(?:bank )?accounts?", "criminal case", "your name is in",
    ],
    flag: "They threaten arrest, jail or a serious crime like money laundering.",
    reality: "There is no such thing as a 'digital arrest' in Indian law. Police cannot arrest anyone over a phone or video call.",
  },
  {
    id: 5,
    key: "isolation",
    title: "Isolation and secrecy",
    short: "Keep it secret, stay on call",
    weight: 24,
    patterns: [
      "do ?n[o']?t (?:tell|inform) (?:anyone|anybody|your family|your (?:son|daughter|husband|wife|children))",
      "keep (?:this|it) (?:a )?secret", "confidential", "national secret", "official secrets act",
      "do ?n[o']?t (?:disconnect|hang up|cut the call|end the call)", "stay on (?:the )?(?:call|line|camera|video)",
      "keep (?:your )?(?:camera|video) on", "stay in (?:the|your) room", "lock the door", "under surveillance",
      "we are watching", "do ?n[o']?t leave",
    ],
    flag: "They tell you to stay on the call or camera, stay alone, and tell no one.",
    reality: "Real investigations never require you to stay on camera or hide it from your family. Secrecy is the scammer's tool.",
  },
  {
    id: 6,
    key: "money",
    title: "The money demand",
    short: "Pay to 'clear your name'",
    weight: 30,
    patterns: [
      "transfer (?:the |your )?(?:money|amount|funds|savings)", "safe account", "secure account", "rbi account",
      "verification (?:account|amount|process)", "security deposit", "refundable", "will be returned",
      "clear your name", "settle (?:the|this) case", "bail (?:amount|money)", "fine", "penalty",
      "upi", "rtgs", "neft", "gift cards?", "crypto", "fixed deposits?", "break (?:your )?fd", "otp",
      "share (?:your )?screen", "anydesk", "teamviewer", "bank details", "account number",
    ],
    flag: "They ask you to transfer money, share an OTP or screen, or move savings to a 'safe' account.",
    reality: "No police, court, CBI or RBI ever asks you to transfer money to 'verify' it or keep it safe. This is always theft.",
  },
];

/** Pressure tactics that can appear at any stage. */
export const PRESSURE = [
  "immediately", "right now", "urgent(?:ly)?", "within (?:\\d+|one|two|ten|thirty) (?:minutes?|hours?)",
  "last chance", "no time", "hurry", "before (?:it'?s )?too late", "otherwise", "or else",
];

/** Yes/no quick check, phrased for users who are scared and rushed. */
export const QUESTIONS = [
  { id: "q1", stage: 1, text: "Did they say a parcel, SIM card, Aadhaar or bank account in your name is linked to a crime?" },
  { id: "q2", stage: 3, text: "Did someone say they are police, CBI, ED, RBI or a judge, or ask for a video call?" },
  { id: "q3", stage: 4, text: "Did they say you are under arrest, or that you will be arrested?" },
  { id: "q4", stage: 5, text: "Did they tell you to stay on the call or camera, or not to tell your family?" },
  { id: "q5", stage: 6, text: "Did they ask for money, an OTP, bank details, or to share your screen?" },
];

/** Official help channels (India). Only official sources are ever suggested. */
export const HELP = {
  helpline: { label: "Call 1930", href: "tel:1930", note: "National Cyber Crime Helpline (free, 24x7)" },
  portal: { label: "Report at cybercrime.gov.in", href: "https://cybercrime.gov.in", note: "Official Government of India reporting portal" },
  emergency: { label: "Call 112", href: "tel:112", note: "Emergency services, if you feel unsafe" },
  chakshu: { label: "Report the number (Chakshu)", href: "https://sancharsaathi.gov.in", note: "Sanchar Saathi: report fraud calls and messages" },
};

/** Words to end the call safely. Short, calm, no personal details. */
export const EXIT_SCRIPT =
  "I will not continue this call. If there is a case against me, I will visit my local police station in person. Goodbye.";

/** Real police vs. scammer: side-by-side facts. */
export const REALITY_CHECK = [
  { real: "Send a written notice or summons to your address.", scam: "Call you out of the blue, or on WhatsApp." },
  { real: "Ask you to come to the police station in person.", scam: "Keep you on a video call for hours (\"digital arrest\")." },
  { real: "Let you talk to your family and a lawyer.", scam: "Tell you to keep it secret and stay alone in a room." },
  { real: "Never ask you to transfer money to prove you are innocent.", scam: "Ask you to move money to a 'safe' or 'RBI' account." },
  { real: "Never ask for your OTP, PIN or to share your screen.", scam: "Ask for OTPs, bank details or remote-access apps." },
];

/** Sample scam call for practice mode (fictional). */
export const PRACTICE_CALL = [
  { stage: 1, line: "Hello, this is FedEx. A parcel in your name with illegal drugs was stopped at Mumbai customs." },
  { stage: 2, line: "This is serious. I am connecting you to the Mumbai crime branch now. Please hold." },
  { stage: 3, line: "I am Inspector Sharma from the CBI. Please join a video call on Skype so I can show my ID card." },
  { stage: 4, line: "Your Aadhaar is linked to a money laundering case. There is an arrest warrant. You are under digital arrest." },
  { stage: 5, line: "Do not disconnect and do not tell your family. This is a confidential national matter. Stay on camera." },
  { stage: 6, line: "To clear your name, transfer your savings to this RBI safe account for verification. It will be returned." },
];

/**
 * The recorded version of PRACTICE_CALL (AI-generated voice, fictional script).
 * The file starts with a phone ring (0 to ringEnd seconds); cues[i] is the second at which PRACTICE_CALL[i] starts.
 */
export const PRACTICE_CALL_AUDIO = { src: "audio/scam-call.mp3", ringEnd: 4.4, cues: [4.4, 11.37, 17.49, 25.19, 32.07, 39.43], duration: 47.1 };

/**
 * Other "hook" scams from the challenge brief. The detector reports the best-matching type.
 * Digital arrest (above) is the flagship with the full step tracker; these share the same engine.
 * @type {{ key: string, name: string, icon: string, patterns: string[], flags: string[], advice: string[] }[]}
 */
export const SCAM_TYPES = [
  {
    key: "kyc",
    name: "KYC / bank account scam",
    icon: "🏦",
    patterns: [
      "kyc", "pan (?:card )?(?:update|link)", "account (?:will be |is )?(?:blocked|suspended|frozen|closed)",
      "update (?:your )?(?:kyc|details|pan|aadhaa?r)", "card (?:is |will be )?blocked", "reward points", "credit card limit",
      "otp", "cvv", "pin", "net ?banking", "click (?:on )?(?:this|the) link", "apk", "install (?:this|the) app",
    ],
    flags: [
      "Banks never ask for your OTP, PIN, CVV or password, by call, SMS or WhatsApp.",
      "Banks never send links or app files (APK) to 'update KYC'.",
    ],
    advice: [
      "Do not click the link or install any app.",
      "Call your bank using the number on the back of your card.",
      "If you shared an OTP or PIN, call your bank and 1930 immediately to block your account.",
    ],
  },
  {
    key: "courier",
    name: "Courier / parcel scam",
    icon: "📦",
    patterns: [
      "parcel", "package", "courier", "delivery (?:failed|pending|on hold)", "address (?:is )?incomplete",
      "re-?schedule (?:the )?delivery", "customs (?:duty|fee|charge)", "india post", "small (?:fee|charge) of",
    ],
    flags: [
      "Delivery companies do not ask for fees through random links or calls.",
      "A 'parcel with illegal items' call is how digital arrest scams usually begin.",
    ],
    advice: [
      "Check the tracking number only on the courier company's official website or app.",
      "Never pay a 'customs fee' through a link someone sent you.",
    ],
  },
  {
    key: "job",
    name: "Job / investment scam",
    icon: "💼",
    patterns: [
      "work from home", "part[- ]?time job", "earn (?:rs\\.? ?|₹ ?)?\\d+", "per day", "daily income", "like (?:and )?subscribe",
      "rate (?:hotels|products)", "task", "telegram", "registration fee", "joining fee", "guaranteed returns?",
      "double your money", "trading (?:tips|group)", "stock tips", "high returns?", "invest(?:ment)? (?:plan|scheme)", "crypto",
    ],
    flags: [
      "Real employers never ask you to pay a fee to get a job.",
      "No real investment guarantees high or 'double' returns.",
      "Small payouts first, then bigger 'deposits': this is how task scams trap people.",
    ],
    advice: [
      "Do not pay any registration, joining or 'task' deposit.",
      "Check the company on its official website, not through a Telegram or WhatsApp group.",
    ],
  },
  {
    key: "voice",
    name: "Cloned voice of a relative",
    icon: "🎙️",
    patterns: [
      "(?:mom|mum|mother|dad|father|papa|mummy|grandma|grandpa|beta|son|daughter|uncle|aunty?)[,! ]+(?:it'?s me|help|please)",
      "i(?:'m| am) in trouble", "accident", "arrested", "hospital", "need money (?:urgently|now|fast)",
      "send (?:money|it) (?:now|fast|quickly)", "new number", "my phone (?:is )?(?:broken|lost)", "don'?t tell (?:mom|dad|anyone)",
    ],
    flags: [
      "AI can copy a voice from a few seconds of video. A familiar voice is not proof.",
      "An urgent money request plus 'don't tell anyone' is a classic sign.",
    ],
    advice: [
      "Hang up and call the person back on the number you already have saved.",
      "Ask a question only the real person would know, or use a family safe word.",
    ],
  },
  {
    key: "website",
    name: "Fake website / ad",
    icon: "🌐",
    patterns: [
      "bit\\.ly", "tinyurl", "click (?:here|the link|this link)", "limited (?:time )?offer", "\\d{2,3}% off",
      "lottery", "you(?:'ve| have) won", "prize", "lucky draw", "claim (?:your )?(?:reward|prize|refund)",
      "electricity (?:bill|connection) (?:will be )?(?:cut|disconnected)", "refund",
    ],
    flags: [
      "Shortened or unfamiliar links can lead to fake copies of real websites.",
      "You cannot win a lottery or prize you never entered.",
    ],
    advice: [
      "Type the official website address yourself instead of clicking links.",
      "Never enter card details or OTPs on a site you reached from a message.",
    ],
  },
];

/**
 * Example messages (fictional) shown when a user taps a scam card, so they can see
 * what each scam sounds like and how Scam Shield flags it.
 * @type {Record<string, string>}
 */
export const SAMPLES = {
  "digital-arrest": "This is Inspector Sharma from CBI. Your Aadhaar is linked to a money laundering case and there is an arrest warrant. You are under digital arrest. Do not tell your family. Transfer your savings to the RBI safe account immediately to clear your name.",
  kyc: "Dear customer, your SBI account will be blocked today as your KYC is not updated. Click this link and enter your OTP to update KYC immediately or your account will be suspended.",
  courier: "Your parcel could not be delivered due to an incomplete address. Pay a small redelivery fee of Rs 25 using this link within 24 hours or the package will be returned.",
  job: "Congratulations! You are selected for a part-time work from home job. Earn 5000 daily by liking YouTube videos. Pay a registration fee first and join our Telegram task group. Guaranteed returns.",
  voice: "Mummy it's me, I'm in trouble, I had an accident and the police have caught me. Please don't tell papa. Send money urgently on this new number, my phone is broken.",
  website: "Huge sale! iPhone at 90% off only today. Limited stock, hurry. Pay in advance by UPI only on this website, no cash on delivery. Offer ends in 10 minutes.",
};

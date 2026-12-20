/**
 * Rule tables for BriefReady.
 *
 * Every word list and pattern the engine uses lives in this one file, so the
 * vocabulary can be read, changed and versioned on its own. The tables describe
 * kinds of wording (page names, features, dates, negators). Nothing here may
 * key off a business name, a whole sentence or a test fixture.
 *
 * Change RULES_VERSION whenever a table below changes what the engine extracts.
 */
export const RULES_VERSION = "2026-12-20.1";

/* ---------------------------------------------------------------- helpers */

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** "get in touch" becomes get\s+in\s+touch, so line breaks and double spaces match. */
function flexible(phrase: string): string {
  return phrase
    .trim()
    .split(/\s+/)
    .map(escapeRegExp)
    .join("\\s+");
}

/** Longest phrase first, so "about us" wins over "about" at the same position. */
function alternatives(phrases: readonly string[]): string {
  return [...phrases]
    .sort((a, b) => b.length - a.length)
    .map(flexible)
    .join("|");
}

/** Runs a global pattern over text without depending on earlier use of it. */
export function matchAll(pattern: RegExp, text: string): RegExpExecArray[] {
  return [...text.matchAll(pattern)];
}

/** Builds `\b(?:a|b)\b` so each phrase needs whole words around it. */
function words(phrases: readonly string[]): RegExp {
  return new RegExp(`\\b(?:${phrases.join("|")})\\b`, "gi");
}

/** Apostrophes may arrive straight or curly depending on where text was typed. */
const APOSTROPHE = "['’]";

/* ------------------------------------------------------ website request */

const WEBSITE_NOUNS = [
  "websites",
  "website",
  "web sites",
  "web site",
  "sites",
  "site",
  "landing pages",
  "landing page",
  "web pages",
  "web page",
  "webpage",
  "web app",
  "online store",
  "blog",
] as const;

export const WEBSITE_NOUN_RE = new RegExp(
  `\\b(${alternatives(WEBSITE_NOUNS)})\\b`,
  "gi",
);

/** A website noun on its own is weak. One of these actions makes it a request. */
export const REQUEST_VERB_RE =
  /\b(?:build|create|make|design|develop|set\s?up|launch|start|need(?:s|ed)?|want(?:s|ed)?|looking\s+for|looking\s+to\s+(?:get|create|build|have|make)|get|help\s+me\s+(?:with|build|create|make)|code|rebuild|redo|revamp|refresh)\b/gi;

/** Words after "for" that end the description of who the website is for. */
export const SUBJECT_STOP_RE =
  /\s+(?:that|which|to|so|with|where|including|plus|featuring|and|or|but|if|when|as|on|at|by|before|using|based)\b|[,.;:!?]/i;

/** Possessives and articles that are dropped from "my bakery" to get "bakery". */
const SUBJECT_LEAD_RE =
  /^(?:(?:my|our|your|their|his|her|its|the|a|an|this|that|these|those)\s+)+/i;
const SUBJECT_PRONOUN_RE =
  /^(?:me|us|you|him|her|them|myself|ourselves|everybody|everyone)$/i;

/** Returns the subject without a leading possessive, or null for a pronoun. */
export function cleanSubject(phrase: string): string | null {
  const cleaned = phrase.trim().replace(SUBJECT_LEAD_RE, "").trim();
  if (cleaned.length === 0 || SUBJECT_PRONOUN_RE.test(cleaned)) return null;
  return cleaned;
}

/* -------------------------------------------------------------- bullets */

/** A line that begins with a bullet marker rather than running prose. */
export const BULLET_RE =
  /^[ \t]*(?:[-*•·▪◦]|[>]{1,2}|\d{1,2}[.)]|[(]\d{1,2}[)]|[a-zA-Z][.)])\s+/u;

/** A line that is only a label, announcing that page names follow. */
export const PAGE_LABEL_RE =
  /^[ \t]*(?:pages|page\s+list|site\s+map|sitemap|sections|site\s+structure|main\s+pages|menu)\s*:?\s*$/i;

/* ---------------------------------------------------------------- pages */

/**
 * Named pages. `canonical` is the name used in the brief and checklist; the
 * aliases are the ways people write them. Longest aliases match first.
 */
export const PAGE_NAMES: readonly {
  readonly canonical: string;
  readonly aliases: readonly string[];
}[] = [
  { canonical: "Home", aliases: ["home", "homepage"] },
  { canonical: "About", aliases: ["about", "about us", "about me", "our story", "who we are"] },
  {
    canonical: "Contact",
    aliases: ["contact", "contact us", "contact me", "get in touch", "reach us", "enquiries", "enquiry", "inquiries", "inquiry"],
  },
  { canonical: "Services", aliases: ["services", "service", "what we do"] },
  { canonical: "Products", aliases: ["products", "our products", "product"] },
  { canonical: "Pricing", aliases: ["pricing", "prices", "price list", "plans", "packages", "rates", "fees"] },
  { canonical: "Menu", aliases: ["menu"] },
  { canonical: "Gallery", aliases: ["gallery", "photo gallery"] },
  { canonical: "Blog", aliases: ["blog", "news", "articles", "posts"] },
  { canonical: "Portfolio", aliases: ["portfolio", "our work", "work", "projects", "case studies"] },
  { canonical: "Testimonials", aliases: ["testimonials", "reviews"] },
  { canonical: "FAQ", aliases: ["faqs", "faq", "frequently asked questions"] },
  { canonical: "Team", aliases: ["team", "our team", "staff", "meet the team"] },
  { canonical: "Events", aliases: ["upcoming events", "events"] },
  { canonical: "Shop", aliases: ["online store", "shop", "store"] },
  {
    canonical: "Booking",
    aliases: ["appointments", "appointment", "reservations", "reservation", "book now", "booking", "book"],
  },
  { canonical: "Careers", aliases: ["careers", "jobs", "vacancies", "join us"] },
  { canonical: "Location", aliases: ["location", "locations", "find us", "where we are"] },
  { canonical: "Hours", aliases: ["opening hours", "opening times", "hours"] },
  { canonical: "Privacy", aliases: ["privacy policy", "privacy"] },
  { canonical: "Terms", aliases: ["terms and conditions", "terms of service", "terms"] },
  { canonical: "Login", aliases: ["my account", "log in", "login", "sign in", "account"] },
  { canonical: "Sign up", aliases: ["registration", "register", "sign-up", "signup", "sign up"] },
  { canonical: "Cart", aliases: ["shopping cart", "checkout", "basket", "cart"] },
  { canonical: "Search", aliases: ["search"] },
  { canonical: "Resources", aliases: ["useful links", "resources", "downloads", "links"] },
  { canonical: "Media", aliases: ["media", "press"] },
];

const PAGE_ALIASES = PAGE_NAMES.flatMap((page) => page.aliases);

/** Matches one page name at a time. */
export const PAGE_NAME_RE = new RegExp(
  `\\b(${alternatives(PAGE_ALIASES)})\\b`,
  "gi",
);

/** Resolves the text that matched to the canonical page name. */
export function canonicalPageName(matched: string): string {
  const key = matched.trim().replace(/\s+/g, " ").toLowerCase();
  const page = PAGE_NAMES.find((candidate) =>
    candidate.aliases.some((alias) => alias === key),
  );
  return page?.canonical ?? matched.trim();
}

/** What may sit between two page names in one list: ", ", " and ", " page, ". */
export const PAGE_SEPARATOR_RE =
  /^[ \t]*(?:pages?|sections?|screens?)?[ \t]*(?:,|and|&|\+|or)[ \t]*$/i;

/** The noun that confirms a list of names are pages: "… Contact pages". */
export const PAGE_NOUN_FOLLOW_RE = /^\s*(?:pages?|sections?|screens?)\b/i;

/**
 * A bare list of capitalised names is only read as pages when it ends cleanly,
 * so "the Contact and Booking forms" is not mistaken for a page list.
 */
export const PAGE_LIST_END_RE =
  /^\s*(?:$|[.,;:!?)]|\s+(?:and\s+an?|plus|with|so|to|that|please|as\s+well|for|instead|only|rather)\b)/i;

/** "Two pages:", "3 sections:", "five-page" */
export const PAGE_COUNT_RE =
  /\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d+)[ \t]*[-–]?[ \t]*(?:pages?|sections?|screens?)\b(?:[ \t]*:[ \t]*)?/gi;

const COUNT_VALUES: Readonly<Record<string, number>> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8,
  nine: 9, ten: 10, eleven: 11, twelve: 12,
};

/** "Two" and "2" both give 2. */
export function countValue(word: string): number | null {
  const key = word.toLowerCase();
  if (/^\d+$/.test(key)) return Number(key);
  return COUNT_VALUES[key] ?? null;
}

/**
 * Pages whose content is specific enough to name when asking who provides it.
 * General pages such as Home or Contact are covered by "website text".
 */
export const DETAIL_PAGES: readonly string[] = [
  "Menu", "Services", "Products", "Pricing", "Team", "Events", "Shop",
];

/* -------------------------------------------------------------- features */

export type FeatureRule = {
  readonly key: string;
  readonly name: string;
  readonly pattern: RegExp;
  /** "form" when the request must still say what it collects and where it sends data. */
  readonly details?: "form";
  /** Text just before a match that shows the word is not the feature: "site map". */
  readonly notAfter?: RegExp;
};

/**
 * Common requested features, most specific first. When two patterns overlap,
 * the earlier rule keeps the match: "online booking form" is a booking form.
 * A keyword alone is weak evidence, so several patterns ask for a neighbour.
 */
export const FEATURE_RULES: readonly FeatureRule[] = [
  {
    key: "contact_form",
    name: "contact form",
    details: "form",
    pattern:
      /\bcontact\s+forms?\b|\b(?:enquir|inquir)(?:y|ies)\s+forms?\b|\bmessage\s+forms?\b|\bget\s+in\s+touch\s+forms?\b/gi,
  },
  {
    key: "booking_form",
    name: "booking form",
    details: "form",
    pattern:
      /\b(?:booking|appointment|reservation|reserve|consultation|consult|session|table|room)\s+forms?\b|\bbook(?:ing)?\s+forms?\b/gi,
  },
  {
    key: "quote_form",
    name: "quote form",
    details: "form",
    pattern:
      /\b(?:quote|estimate|proposal|price|callback|call\s+back|request)\s+forms?\b|\brequest\s+(?:a\s+)?(?:quote|estimate|callback|call\s+back)\b|\bquote\s+requests?\b|\bestimate\s+requests?\b/gi,
  },
  {
    key: "signup_form",
    name: "sign-up form",
    details: "form",
    pattern:
      /\b(?:sign[- ]?up|signup|registration|subscribe|subscription|member(?:ship)?)\s+forms?\b|\bevent\s+registration\b/gi,
  },
  {
    key: "feedback_form",
    name: "feedback form",
    details: "form",
    pattern:
      /\bfeedback\s+forms?\b|\bquestionnaires?\b|\bsurveys?\b|\bpolls?\b|\bquizzes?\b|\bfeedback\s+widget\b|\bfeedback\s+box\b/gi,
  },
  {
    key: "newsletter",
    name: "newsletter sign-up",
    pattern:
      /\bnewsletter(?:\s+(?:sign[- ]?up|signup|subscription|subscribe|form|box|section))?\b|\bemail\s+(?:sign[- ]?up|signup|subscription|subscribe|capture)\b|\bsubscribe\s+(?:form|button|box|link)\b|\bmailing\s+list\b/gi,
  },
  {
    key: "online_booking",
    name: "online booking",
    pattern:
      /\bbook(?:ings?)?\s+online\b|\bonline\s+book(?:ing)?s?\b|\bappointment\s+(?:booking|scheduler|scheduling|system|requests?)\b|\bbooking\s+(?:system|engine|calendar|capability)\b|\bbook\s+(?:a\s+)?(?:table|tables|room|rooms|slot|slots|session|sessions|appointment|appointments|desk|tickets?|court|courts|class|classes|course|seat|seats)\b|\btable\s+bookings?\b|\broom\s+bookings?\b|\b(?:make|manage|handle)\s+appointments?\b|\baccept\s+bookings?\b|\btake\s+bookings?\b/gi,
  },
  {
    key: "online_ordering",
    name: "online ordering",
    pattern:
      /\bonline\s+ordering\b|\borders?\s+(?:online|ahead)\b|\bfood\s+ordering\b|\bclick\s*(?:&|and)\s*collect\b|\btable\s+ordering\b|\btakeaway\s+ordering\b|\border\s+system\b/gi,
  },
  {
    key: "shop",
    name: "online shop",
    pattern:
      /\bonline\s+(?:shop|store)s?\b|\be[- ]?commerce\b|\be[- ]?shop\b|\bshopping\s+cart\b|\bcarts?\b|\bcheckout\b|\bsell\s+(?:online|products|my\s+\w+)\b|\bwoocommerce\b|\bshopify\b|\bproduct\s+catalogue\b|\bproducts?\s+for\s+sale\b|\bproduct\s+listings?\b|\bcatalogue\s+mode\b/gi,
  },
  {
    key: "payments",
    name: "online payments",
    notAfter: /\b(?:monthly|advance|upfront|down|initial|final|balance|half|full|your|my|our|their|each|per)\s+$/i,
    pattern:
      /\bonline\s+payments?\b|\bpayments?\s+(?:gateway|processing|processor|system|integration|options?|methods?|functionality|facility)\b|\b(?:accept|take|receive|add|enable|support|include)\s+payments?\b|\b(?:card|credit\s+card|debit\s+card|paypal|stripe|razorpay|paytm|upi|google\s+pay|apple\s+pay)\b|\bdigital\s+wallet\b|\bsubscription\s+(?:payments?|billing|sign[- ]?up)\b|\brecurring\s+payments?\b|\bpay\s+online\b|\bpayments\b(?!\s+(?:terms?|schedule|for|to|of|details|instructions|link)\b)/gi,
  },
  {
    key: "gallery",
    name: "gallery",
    pattern:
      /\b(?:photo\s+|image\s+)?gallery\b|\bphoto\s+(?:album|grid|showcase|slideshow)\b|\bimage\s+(?:grid|carousel)\b|\bportfolio\s+grid\b|\bphoto\s+wall\b/gi,
  },
  {
    key: "blog",
    name: "blog",
    pattern: /\bblogs?\b|\bnews\s+(?:section|posts?|feed|updates?)\b|\barticles?\s+section\b/gi,
  },
  {
    key: "login",
    name: "login and accounts",
    pattern:
      /\b(?:log\s?in|sign[- ]?in)\b(?![- ]?page)|\buser\s+accounts?\b|\bmembers?\s+(?:area|login|accounts?|section|portal|dashboard)\b|\bprofile\s+pages?\b|\bmember\s+directory\b|\buser\s+registration\b/gi,
  },
  {
    key: "live_chat",
    name: "live chat",
    pattern:
      /\blive\s?chat\b|\bchat\s?bot\b|\bchat\s+(?:widget|function|feature|box|window)\b|\bwhatsapp\s+chat\b|\bmessaging\s+(?:feature|function|system)\b|\benquiry\s+bot\b|\bAI\s+chat\s+bot\b/gi,
  },
  {
    key: "map",
    name: "map",
    notAfter: /\b(?:site|mind|heat|route|road|floor|concept)\s+$/i,
    pattern:
      /\b(?:google\s+|embedded\s+|interactive\s+|location\s+)?maps?\b(?!\s+(?:out|to|key|view)\b)|\bmap\s+(?:embed|widget|section)\b|\bdirections\s+widget\b/gi,
  },
  {
    key: "phone_link",
    name: "phone link",
    pattern:
      /\b(?:phone|telephone|tel|call)\s+(?:link|button|number\s+link|number\s+button)\b|\bclick[- ]to[- ]call\b|\btap[- ]to[- ]call\b/gi,
  },
  {
    key: "whatsapp_link",
    name: "WhatsApp link",
    pattern: /\bwhatsapp\s+(?:link|button|icon)\b|\bwa\.me\s+links?\b|\bwhatsapp\s+us\s+buttons?\b/gi,
  },
  {
    key: "social_links",
    name: "social media links",
    pattern:
      /\bsocial\s+media\s+(?:links?|icons?|buttons?|feeds?|integration)\b|\bsocial\s+(?:links?|icons?|buttons?|feed)\b|\binstagram\s+(?:link|feed|icon|button|gallery)\b|\bfacebook\s+(?:link|icon|button|feed)\b|\bshare\s+buttons?\b|\bsocial\s+feed\b/gi,
  },
  {
    key: "testimonials",
    name: "testimonials",
    pattern:
      /\btestimonials?\b(?!\s+pages?\b)|\b(?:client|customer|google|trustpilot)\s+reviews?\b|\breviews?\s+(?:widget|slider|carousel|section|feed|integration)\b|\bratings?\s+(?:widget|stars)\b|\breview\s+(?:feed|integration)\b/gi,
  },
  {
    key: "search",
    name: "search",
    pattern:
      /\bsearch\s+(?:bar|box|feature|function|functionality)\b|\bsite\s+search\b|\bsearch\s+engine\b|\bfilterable\s+search\b|\bkeyword\s+search\b/gi,
  },
  {
    key: "slider",
    name: "image slider",
    pattern:
      /\bsliders?\b|\bcarousels?\b|\bslideshows?\b|\bimage\s+(?:slider|carousel|rotator)\b|\bhero\s+(?:slider|carousel|slideshow|video)\b|\bvideo\s+background\b|\bparallax\b/gi,
  },
  {
    key: "video",
    name: "video",
    pattern:
      /\byoutube\s+(?:embed|embeds|video|videos|channel|feed)\b|\bvimeo\b|\bvideo\s+(?:embed|embeds|player|background|gallery|section|banner|backgrounds)\b|\bembedded\s+videos?\b|\bvideos?\s+(?:section|gallery)\b|\bplaylist\b|\byoutube\s+channel\b/gi,
  },
  {
    key: "events",
    name: "events listing",
    pattern:
      /\bevents?\s+(?:calendar|listing|list|feed|section|management|registration|tickets?|page)\b|\bevent\s+(?:registration|tickets?|booking)\b|\bcalendar\b|\bbookable\s+events?\b|\bclass\s+schedule\b|\bbook\s+(?:a\s+)?class(?:es)?\b|\bcourse\s+booking\b/gi,
  },
  {
    key: "multilingual",
    name: "language switcher",
    pattern:
      /\blanguage\s+(?:switcher|selector|dropdown|toggle)\b|\bmultilingual\b|\bmulti[- ]?language\b|\btranslation\s+(?:toggle|switcher|widget)\b/gi,
  },
  {
    key: "admin",
    name: "admin panel",
    pattern:
      /\badmin\s+(?:panel|dashboard|area|section|login|page|access)\b|\bcontent\s+management\s+system\b|\bcms\b|\bdashboard\b|\bback[- ]?end\b|\beditable\s+content\b|\bedit\s+(?:the\s+|my\s+|our\s+)?(?:content|text|site|website|pages?)\b|\bmanage\s+(?:the\s+|my\s+|our\s+)?(?:content|pages?|bookings?|menus?)\b|\bupdate\s+(?:the\s+|my\s+|our\s+)?(?:content|text|menu|prices?|photos?)\s+(?:myself|ourselves|easily)\b/gi,
  },
  {
    key: "analytics",
    name: "analytics",
    pattern:
      /\b(?:google\s+)?analytics\b|\btracking\s+(?:code|pixel|script)\b|\bmeta\s+pixel\b|\bfacebook\s+pixel\b|\btag\s+manager\b|\bhotjar\b|\bsearch\s+console\b|\bconversion\s+tracking\b|\bheat\s?map\b/gi,
  },
  {
    key: "seo",
    name: "SEO setup",
    pattern:
      /\bseo\b|\bsearch\s+engine\s+optimi[sz]ation\b|\bmeta\s+(?:tags|descriptions|titles)\b|\brank\s+(?:on|in)\s+google\b|\bon-page\s+seo\b/gi,
  },
  {
    key: "donation",
    name: "donation",
    pattern:
      /\bdonations?\b|\bdonate\s+(?:button|now|link)\b|\bfundraising\s+(?:page|feature|section)\b/gi,
  },
  {
    key: "downloads",
    name: "downloads",
    pattern:
      /\b(?:pdf|file|brochure|menu|price)\s+downloads?\b|\bdownloadable\s+(?:pdf|files?|guide|brochure|content|menu)\b|\bdownloads?\s+(?:section|area|link|button)\b|\bdownload\s+(?:the\s+)?(?:pdf|brochure|menu|price\s+list|guide|files?)\b|\bbrochure\s+downloads?\b/gi,
  },
  {
    key: "calculator",
    name: "calculator",
    pattern:
      /\b(?:price|cost|quote|estimate|loan|rate|fee|delivery|bmi|savings|repayment)\s+calculators?\b|\bcalculators?\b|\bquote\s+(?:tool|builder)\b|\bprice\s+estimator\b/gi,
  },
  {
    key: "forum",
    name: "forum",
    pattern:
      /\bforums?\b|\bdiscussion\s+board\b|\bcommunity\s+board\b|\bcomments?\s+section\b|\bcomment\s+(?:system|feature|function)\b/gi,
  },
  {
    key: "form",
    name: "form",
    details: "form",
    notAfter: /\b(?:any|some|no|what|which|in|of|this|that|these|those|same)\s+$/i,
    /** Last resort: a form of any other kind, such as "an application form". */
    pattern: /\b([a-z]+)\s+forms?\b|\bforms?\b/gi,
  },
];

/** Words before a generic "form" that show it is not a feature: "in any form". */
export const FORM_FALSE_LEAD_RE =
  /\b(?:any|some|no|what|which|in|of|this|that|these|those|same|application\s+process)\s+$/i;

/* ------------------------------------------------- client-supplied assets */

/** "I will provide the logo", "I'll send the photos", "we can give you the text". */
export const CLIENT_PROVIDES_RE = new RegExp(
  `\\b(i|we)(?:${APOSTROPHE}(?:ll|d|m)\\s+|\\s+)(?:(?:already|also|just|will|can|could|would|may|might)\\s+)*(?:(?:will|${APOSTROPHE}ll)\\s+be\\s+able\\s+to\\s+|happy\\s+to\\s+|able\\s+to\\s+|be\\s+able\\s+to\\s+)?(?:provide|supply|send|give|share|upload|prepare|handle|write|create|make|get|arrange|pass\\s+on|take\\s+care\\s+of|sort\\s+out)\\b\\s*(?:you\\s+with\\s+|you\\s+|over\\s+|us\\s+|me\\s+)?([^,.;!?]*)`,
  "gi",
);

/** "I have the logo ready", "we've got all the photos". */
export const CLIENT_HAS_RE =
  /\b(i|we)\s+(?:already\s+|also\s+)?(?:have|'ve\s+got|’ve\s+got|got|own)\s+([^,.;!?]*)/gi;

/** Objects of "I have …" that are not content the client is supplying. */
export const HAS_FALSE_LEAD_RE =
  /^\s*(?:no|not|a\s+(?:question|few\s+questions|couple\s+of\s+questions|idea|suggestion|request|deadline|budget|design|draft|friend)|an\s+(?:idea|question|existing|old|domain)|to\s|some\s+(?:ideas?|questions?|thoughts|updates?|changes?|feedback)|another|many|several|lots|plenty|enough|two|three|nothing|everything\s+ready|it)\b/i;

/** "I will not provide the logo", "I don't have photos": who supplies it stays open. */
export const CLIENT_LACKS_RE = new RegExp(
  `\\b(?:i|we)\\s+(?:will\\s+not\\s+(?:be\\s+able\\s+to\\s+)?|won${APOSTROPHE}t\\s+(?:be\\s+able\\s+to\\s+)?|can(?:not|${APOSTROPHE}t)|could\\s+not|do\\s+not\\s+have|don${APOSTROPHE}t\\s+have|have\\s+no|do\\s+not\\s+(?:have|own)|don${APOSTROPHE}t\\s+own)\\s*(?:no\\s+|any\\s+)?(?:have\\s+|provide\\s+|supply\\s+|send\\s+)?([^,.;!?]*)`,
  "gi",
);

export type AssetKey = "logo" | "text" | "photos" | "videos" | "menu" | "branding";

export type AssetTerm = {
  readonly key: AssetKey;
  /** Name used in the brief. */
  readonly label: string;
  readonly pattern: RegExp;
};

export const ASSET_TERMS: readonly AssetTerm[] = [
  { key: "logo", label: "Logo", pattern: /\blogos?\b/gi },
  {
    key: "text",
    label: "Text",
    pattern:
      /\btext|copy|content|wording|write[- ]?ups?|writing|words|descriptions?|captions?|headings?|bio|info(?:rmation)?\b|\ball\s+the\s+(?:words|text|copy)\b/gi,
  },
  {
    key: "photos",
    label: "Photographs",
    pattern: /\bphotos?|photographs?|images?|pictures?|pics|graphics\b|\bproduct\s+shots\b/gi,
  },
  { key: "videos", label: "Videos", pattern: /\bvideos?\b/gi },
  { key: "menu", label: "Menu details", pattern: /\bmenus?\b/gi },
  {
    key: "branding",
    label: "Branding",
    pattern: /\bbrand(?:ing|\s+assets|\s+guidelines)?\b/gi,
  },
];

/** "all", "everything", "all of it": the client covers every kind of content. */
export const ALL_CONTENT_RE =
  /\ball\b|\beverything\b|\bevery\s+single\s+(?:word|photo|image)|the\s+lot\b|\bit\s+all\b|\ball\s+of\s+(?:it|them|the\s+(?:above|content))\b|\bwhole\s+lot\b/gi;

/** Content that still needs an owner, in the order it is listed. */
export const CONTENT_NEEDS: readonly { readonly short: string; readonly long: string }[] = [
  { short: "text", long: "website text" },
  { short: "photos", long: "photographs" },
];

/* -------------------------------------------------------- scope signals */

/** Negating words. Contractions such as "don't" and "won't" end in n't. */
export const NEGATOR_RE =
  /\b\w+n['’]t\b|\b(?:no|not|never|without|neither|nor|none|nothing|cannot)\b/gi;

/** Negating words that do not rule anything out: "not sure", "not only". */
export const NEGATION_MASK_RE =
  /\bnot\s+(?:only|sure|certain|decided|fussed|bothered|really\s+sure|to\s+mention|necessarily|exactly|really)\b|\bno\s+(?:idea|clue|worries|problem|way\s+to\s+know)\b|\bwithout\s+(?:a\s+doubt|question|fail)\b/gi;

/** A subject pronoun directly before a negator: "I don't …". */
export const PRONOUN_BEFORE_RE = /\b(?:i|we|you|it|they)\s+$/i;

/**
 * After a mention, wording that rules the mention out: "a blog is not needed".
 * Only the passive form counts: "a form that doesn't need a database" says
 * nothing about whether the form is wanted.
 */
export const POST_NEGATION_RE =
  /^\s*(?:(?:that|which)\s+)?(?:(?:is|are|was|were|will\s+be|would\s+be|'s|’s|'re|’re|sounds|seems)\s+)?(?:(?:not|never)\s+(?:needed|required|necessary|wanted|included|expected|allowed|possible|essential|part\s+of\s+(?:the|this)|on\s+the\s+(?:list|table)|in\s+(?:the|this)\s+(?:scope|project|plan|build|site|design)|going\s+to\s+happen|happening)|(?:is|are|was|were|'s|’s|'re|’re)n['’]t\s+(?:needed|required|necessary|wanted|included|expected|allowed|essential|possible))\b/i;

/** Possibility words that make a request an option rather than a commitment. */
export const UNCERTAIN_RE = words([
    "maybe", "perhaps", "possibly", "potentially", "optionally", "optional",
    "ideally", "eventually", "at\\s+some\\s+point", "in\\s+the\\s+future",
    "down\\s+the\\s+road", "someday", "sometime", "later(?:\\s+on)?",
    `we${APOSTROPHE}ll\\s+see`, `i${APOSTROPHE}m\\s+not\\s+sure`, "not\\s+sure",
    "not\\s+certain", "thinking\\s+about", "considering", "toying\\s+with",
    "would\\s+be\\s+nice", "nice\\s+to\\s+have", "not\\s+essential",
    "low\\s+priority", "if\\s+you\\s+think", "not\\s+decided",
    "up\\s+in\\s+the\\s+air", "tbd", "to\\s+be\\s+decided",
    "we\\s+can\\s+(?:decide|discuss|talk|revisit)",
    "might\\s+(?:add|want|need|include|do)",
    "phase\\s+2", "version\\s+2", "v2", "second\\s+phase",
    "future\\s+(?:phase|version|update|addition)", "not\\s+for\\s+now",
    `if\\s+(?:it${APOSTROPHE}s|its)\\s+(?:easy|cheap|quick|possible)`,
    "if\\s+(?:i|we)\\s+(?:want|decide|choose)", "depending\\s+on", "and\\s+see",
    "would\\s+(?:also\\s+)?like\\s+to\\s+eventually",
]);

/** "it could have a blog" is an option; "could you add a form" is a request. */
export const SUBJECT_COULD_RE =
  /\b(?:it|the\s+site|the\s+website|this|that|we)\s+(?:could|might|may|would)\b/gi;

/** A clause that opens with one of these states a condition on what follows. */
export const CONDITION_LEAD_RE =
  /^[ \t]*(?:if|unless|when(?:ever)?|as\s+long\s+as|provided|providing|assuming|in\s+case|once)\b/i;

/** A condition written after the thing it governs: "add a blog if time permits". */
export const CONDITION_TRAIL_RE =
  /\b(?:if|unless|as\s+long\s+as|provided|providing|assuming|in\s+case|when|once)\b[^,;]*$/i;

/** Leading words that make a trailing "if" an option rather than a hard condition. */
export const SOFT_CONDITION_RE =
  /\b(?:if\s+(?:possible|you\s+(?:can|could)|it(?:'s|’s)\s+(?:easy|quick|cheap|ok(?:ay)?|fine)|that(?:'s|’s)\s+(?:ok(?:ay)?|fine|possible)|needed)|when(?:ever)?\s+(?:you\s+(?:can|have\s+time)|possible|convenient))\b/i;

/** A choice between options, in the wording right around a feature mention. */
export const ALTERNATIVE_AFTER_RE = /^[ \t]*(?:,[ \t]*)?(?:or|\/|\+)[ \t]*/i;
export const ALTERNATIVE_BEFORE_RE = /(?:\b(?:either|or)[ \t]+|\/)[ \t]*$/i;
/** The text between two offered options: " or ", "/", ", or ". */
export const ALTERNATIVE_BETWEEN_RE = /^[ \t]*(?:,[ \t]*)?(?:or|\/|\+)[ \t]*$/i;

/* ---------------------------------------------------------- vague design */

const VAGUE_TERMS = [
  "simple", "clean", "modern", "minimal", "minimalist", "minimalistic", "sleek",
  "professional", "elegant", "stylish", "fresh", "nice", "cool", "beautiful",
  "pretty", "classy", "premium", "high-end", "high end", "eye-catching",
  "striking", "vibrant", "colorful", "colourful", "playful", "fun",
  "user-friendly", "user friendly", "corporate", "unique", "creative",
  "artistic", "contemporary", "chic", "sophisticated", "timeless", "warm",
  "trendy", "futuristic", "fancy", "amazing", "awesome", "stunning", "cute",
  "luxury", "luxurious", "uncluttered", "neat", "polished", "bold", "quirky",
  "friendly", "inviting", "homely", "homey", "calm", "soft",
  "edgy", "hip", "young", "dynamic", "impactful", "wow", "good-looking",
] as const;

const VAGUE_SOURCE = alternatives(VAGUE_TERMS);
/** One vague term or several joined together: "simple and clean". */
const VAGUE_RUN = `((?:${VAGUE_SOURCE})(?:\\s*(?:,|and|or|but|&)\\s*(?:${VAGUE_SOURCE}))*)`;

/** Design words that put a vague adjective in visual context: "modern website". */
const DESIGN_NOUNS = [
  "website", "web site", "site", "design", "look", "layout", "style",
  "styling", "page", "pages", "theme", "feel", "vibe", "ui", "interface",
  "aesthetic", "landing page", "homepage", "blog", "portfolio", "branding",
  "logo", "colours", "colors", "fonts", "typography", "navigation",
] as const;

/** "modern website", "a clean, calm layout" */
export const VAGUE_BEFORE_NOUN_RE = new RegExp(
  `\\b${VAGUE_RUN}(?:\\s+[\\w,-]+){0,2}?\\s+(?:${alternatives(DESIGN_NOUNS)})\\b`,
  "gi",
);

/** "make it modern", "should look clean and simple" */
export const STYLE_REQUEST_RE = new RegExp(
  `\\b(?:make\\s+it|keep\\s+it|make\\s+(?:the\\s+)?\\w+|keep\\s+(?:the\\s+)?\\w+|should\\s+(?:look|be|feel)|must\\s+(?:look|be|feel)|needs?\\s+to\\s+(?:look|be|feel)|has\\s+to\\s+(?:look|be|feel)|looking\\s+for|go(?:ing)?\\s+for|aim(?:ing)?\\s+for|design|style|want(?:s|ed)?|need(?:s|ed)?|prefer|like|idea\\s+is)\\b[^.,;!?]{0,30}?\\b${VAGUE_RUN}\\b`,
  "gi",
);

/** "easy to use" is about usability, not looks, so it is not flagged as style. */
export const USABILITY_FOLLOW_RE =
  /^\s+(?:to\s+(?:use|read|navigate|update|edit|manage|maintain|fill|understand)|enough|for\s+(?:everyone|users|customers|visitors|old|young)\b)/i;

/* --------------------------------------------------------------- timing */

const MONTH_SOURCE =
  "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
/** Month names in order, used only to explain an ambiguous numeric date. */
export const MONTH_NAMES: readonly string[] = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const MONTH_CAP =
  "Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?";
const WEEKDAYS =
  "mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:rs(?:day)?)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?";

/** Timing wordings that give no calendar date. */
export const RELATIVE_TIMING_RE = words([
    "as\\s+soon\\s+as\\s+possible",
    "asap",
    "sooner?",
    "soon",
    "quickly",
    "urgent(?:ly)?",
    "immediately",
    "right\\s+away",
    "straight\\s+away",
    "today",
    "tonight",
    "tomorrow",
    `(?:next|this|coming|by\\s+the\\s+end\\s+of|end\\s+of|early|mid|late)\\s+(?:week|month|year|fortnight|(?:${WEEKDAYS}))`,
    "in\\s+(?:a\\s+)?(?:few|couple|two|three|four|five|six)\\s+(?:days?|weeks?|months?)",
    "within\\s+(?:a\\s+|\\d+\\s+)?(?:the\\s+)?(?:day|week|month|fortnight|two\\s+weeks)",
    "by\\s+(?:the\\s+)?weekend",
    "end\\s+of\\s+(?:the\\s+)?(?:week|month|year)",
    "\\beom\\b",
    "shortly",
    "eventually",
    "whenever",
    "no\\s+rush",
    "anytime",
    "at\\s+some\\s+point",
    "in\\s+(?:the\\s+)?coming\\s+(?:days|weeks|months)",
    `(?:by|before|until|till|on)\\s+(?:${WEEKDAYS})`,
    "it\\s+quick",
    "\\d+\\s+(?:days?|weeks?|months?)(?!\\s+(?:free|trial|old|long|ago|back|each|per|total|valid))",
    "(?:a|one|two|three)\\s+(?:days?|weeks?|months?)(?!\\s+(?:free|trial|old|long|project|contract|work|course|internship|notice|rent|lease|job|ago|back|each|per|total|valid|duration))",
    "in\\s+good\\s+time",
    "before\\s+(?:the\\s+)?(?:launch|opening|event|wedding|festive\\s+season|christmas|diwali|exam|election)",
    "(?:before|by|for)\\s+(?:christmas|diwali|eid|easter|new\\s+year)",
]);

/** Wording that shows the client is in a hurry. Raises the timing question. */
export const URGENCY_RE =
  /\b(?:asap|as\s+soon\s+as\s+possible|urgent(?:ly)?|immediately|right\s+away|today|tonight|tomorrow|quickly|soon(?:er)?)\b/gi;

/** "20 May 2027", "20th May, 2027" */
export const DATE_DAY_MONTH_YEAR_RE = new RegExp(
  `\\b(?<day>\\d{1,2})(?:st|nd|rd|th)?\\s+(?<month>${MONTH_SOURCE})\\.?,?\\s+(?<year>\\d{4})\\b`,
  "gi",
);
/** "May 20, 2027", "May 20th 2027" */
export const DATE_MONTH_DAY_YEAR_RE = new RegExp(
  `\\b(?<month>${MONTH_SOURCE})\\.?\\s+(?<day>\\d{1,2})(?:st|nd|rd|th)?\\s*,?\\s+(?<year>\\d{4})\\b`,
  "gi",
);
/** "the 20th of May 2027" */
export const DATE_DAY_OF_MONTH_RE = new RegExp(
  `\\b(?:the\\s+)?(?<day>\\d{1,2})(?:st|nd|rd|th)?\\s+of\\s+(?<month>${MONTH_SOURCE})\\.?,?\\s+(?<year>\\d{4})\\b`,
  "gi",
);
/** Numeric with a year: "04/05/2027". Slash, dot or hyphen. */
export const DATE_NUMERIC_FULL_RE =
  /\b(?<a>\d{1,2})[/.\-](?<b>\d{1,2})[/.\-](?<year>\d{2,4})\b/g;
/** Numeric day and month only: "by 04/05". Needs a timing word before it. */
export const DATE_NUMERIC_SHORT_RE =
  /\b(?:by|before|until|till|on|from|around|the)\s+(?<a>\d{1,2})\/(?<b>\d{1,2})\b(?!\s*(?:am|pm|a\.m|p\.m|hours?|hrs|pages|items|people|units))/gi;
/** "20 May" with no year. */
export const DATE_DAY_MONTH_RE = new RegExp(
  `\\b(?<day>\\d{1,2})(?:st|nd|rd|th)?\\s+(?<month>${MONTH_SOURCE})\\b(?!\\s*,?\\s+\\d{4})`,
  "gi",
);
/** "May 20" with no year. */
export const DATE_MONTH_DAY_RE = new RegExp(
  `\\b(?<month>${MONTH_SOURCE})\\s+(?<day>\\d{1,2})(?:st|nd|rd|th)?\\b(?!\\s*,?\\s+\\d{4})`,
  "gi",
);
/** A month with a year but no day: "by May 2027". */
export const DATE_MONTH_YEAR_RE = new RegExp(
  `\\b(?<month>${MONTH_SOURCE})\\s+(?<year>\\d{4})\\b`,
  "gi",
);
/** A month on its own: after a timing word in any case, or with a capital letter. */
export const DATE_MONTH_ONLY_RE = new RegExp(
  `\\b(?:by|before|until|till|in|around|early|mid|late|end\\s+of)\\s+(?<month>${MONTH_SOURCE})\\b|\\b(?<capital>${MONTH_CAP})\\b`,
  "g",
);

/* ----------------------------------------------------------- acceptance */

/** "done when I approve the mobile layout", "The site is complete once I sign off" */
export const ACCEPTANCE_DONE_WHEN_RE =
  /\b(?:done|finished|complete(?:d)?|ready|signed\s?off|approved|accepted|good\s+to\s+go)\s+(?:when|once|if|after)\s+(?<condition>[^.;!?]+)/gi;

/** "When I approve the mobile layout, the site is done." */
export const ACCEPTANCE_WHEN_FIRST_RE =
  /\b(?:when|once|after)\s+(?<condition>[^,.;!?]+?)[,;]\s*(?:it|the\s+(?:site|website|project|work|job|page|pages)|everything|that)(?:'s|’s|\s+is|\s+will\s+be|\s+would\s+be|\s+can\s+be|\s+counts\s+as)?\s*(?:only\s+)?(?:done|finished|complete|ready|signed\s?off|approved|accepted|good\s+to\s+go)\b/gi;

/** "it is done when …", "the site will be complete once …" */
export const ACCEPTANCE_IS_DONE_WHEN_RE =
  /\b(?:it|the\s+(?:site|website|project|work|job|page|pages)|everything)\s+(?:is|will\s+be|would\s+be|counts\s+as)\s+(?:only\s+|not\s+)?(?:done|finished|complete|ready|signed\s?off|approved|accepted)\s+(?:when|once|if|after)\s+(?<condition>[^.;!?]+)/gi;

/** "Definition of done: …", "acceptance criteria: …", "done means …" */
export const ACCEPTANCE_EXPLICIT_RE =
  /\b(?:definition\s+of\s+done|acceptance\s+criteria|done\s+means|finished\s+means|complete\s+means|sign[- ]?off\s+criteria|handover\s+criteria|success\s+criteria)\s*:?\s*(?<condition>[^.;!?]+)/gi;

/* ---------------------------------------------- hosting, budget (conditional) */

/** Mentioned only when the request raises them. */
export const HOSTING_TOPIC_RE =
  /\b(?:hosting|host(?:ed|ing)?|domain(?:\s+names?)?|deploy(?:ment|ed|ing)?|go\s+live|go-live|server|dns|netlify|vercel|github\s+pages)\b/gi;
export const CLIENT_HAS_HOSTING_RE =
  /\b(?:i|we)\s+(?:already\s+)?(?:have|'ve|’ve|own)\b[^.;!?]{0,30}?\b(?:hosting|domains?|server)\b/gi;
export const BUILDER_HOSTS_RE =
  /\b(?:you\s+(?:will\s+|can\s+|to\s+|handle\s+|manage\s+|take\s+care\s+of\s+)?(?:host|deploy|set\s+up\s+(?:the\s+)?hosting|handle\s+(?:the\s+)?hosting|deployment)|host\s+it|deploy\s+(?:it|the\s+site|the\s+website|everything)|including\s+(?:hosting|deployment)|(?:with|plus|and)\s+(?:the\s+)?(?:hosting|deployment|deploying)|set\s+up\s+(?:the\s+)?hosting|hosting\s+(?:setup|set\s?up)\s+(?:too|as\s+well|included)|launch\s+it\s+(?:online|live))\b/gi;

const MONEY =
  "(?:\\b(?:rs\\.?|inr|usd|aud|gbp|dollars?|rupees?|lakhs?)|[₹$€£])\\s*\\d[\\d,.]*[kK]?\\b|\\b\\d[\\d,.]*\\s*(?:rs\\.?|rupees?|dollars?|lakhs?|usd|inr|[£€$])\\b|\\b\\d[\\d,.]*\\s*k\\b";
/** "budget", "how much will it cost", "your rates" */
export const BUDGET_TOPIC_RE =
  /\b(?:budget|how\s+much|what\s+(?:do|will|would|should)\s+you\s+charge|your\s+rates?|your\s+fees?|the\s+cost|costs?|affordable|cheap(?:est)?|price\s+range|what\s+you\s+charge|payment\s+terms)\b/gi;
/** An actual amount: "₹20,000", "$500", "5k". */
export const BUDGET_AMOUNT_RE = new RegExp(`(?:${MONEY})`, "gi");

/* ---------------------------------------------------- clause boundaries */

const CLAUSE_OPENERS =
  "i|we|you|it|they|he|she|this|that|these|those|there|my|our|your|please|also|just|only|instead|then|rather|maybe|perhaps|possibly|no|not|never|without|neither|nor|none|nothing|is|are|was|were|am|will|would|can|could|shall|should|may|might|must|has|have|had|does|do|did|need|needs|needed|want|wants|wanted|prefer|prefers|require|requires|include|includes|add|adds|make|makes|create|creates|build|builds|keep|keeps|remove|avoid|skip|forget|drop|stick|start|finish|launch|provide|send|write|upload|integrate|connect|allow|enable|try|design|develop|'d|'ll|'re|'s|’d|’ll|’re|’s|ideally|probably|hopefully|definitely|absolutely|except|apart|aside|otherwise|else|even|still|again|but";

/**
 * Whether the text after a comma or "and" begins a new clause. Up to three
 * words may come before the opener, so "and a contact form is fine" counts
 * while "and Contact pages" does not.
 */
export const NEW_CLAUSE_START_RE = new RegExp(
  `^[ \\t]*(?:[^\\s,;:]+[ \\t]+){0,3}?(?:${CLAUSE_OPENERS})(?=[\\s,.:;!?'\’)]|$)`,
  "i",
);

/** Candidate clause separators inside a sentence. */
export const CLAUSE_SEPARATOR_RE =
  /[;:]|,|\b(?:and|but|yet|or|however|although|though|except|whereas)\b/gi;

/** Separators that always start a new clause, whatever follows. */
export const STRONG_SEPARATOR_RE =
  /[;:]|\b(?:but|yet|however|although|though|except|whereas)\b/i;

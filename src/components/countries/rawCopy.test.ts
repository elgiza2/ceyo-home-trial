import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { STALE_PRICING } from "./shared";

/** Raw generated country data must stay clean of unproven claims in every
 *  language — the serve-time sanitizer is a safety net, not the only line
 *  of defence. Honest wording: a cloud workspace per conversation/task,
 *  voice inside the app, apps connected with the user's approval (some with
 *  their own key). No dedicated computer per bot, no 1,000+ apps, no
 *  built-in crypto wallet, no real phone/video calls, no cancelled 3-day
 *  trial, no public token numbers.
 *  Keep these patterns in sync with UNPROVEN in scripts/clean-country-copy.py,
 *  which is the cleaner that produces data satisfying this guard. */

const APPS_1000 = new RegExp(
  [
    "1[.,\\s']?000\\s*\\+",
    "(?:over|more than|más de|mais de|plus de|oltre|über|meer dan|enam kui|viac ako|viac než|více než|peste|preko|više od|ponad|přes|daugiau nei|vairāk nekā|yfir|över|mer enn|yli|több mint|понад|більше|свыше|более чем|более|повеќе од|več kot|hơn|lebih dari|lebih|zaidi ya|mbi|më shumë se|أكثر من|بیش از|ավելի քան|πάνω από|virš)\\s*1[.,\\s']?000",
    "1000\\+",
    "۱۰۰۰|১,০০০|१,०००|១,០០០",
    "1[.,]000개 이상|1,000以上|超过\\s*1,000|超過\\s*1,000|1,000\\s*款|กว่า\\s*1,000|hơn\\s*1[.,]000",
    "1,000කට වැඩි|1,000 سے زائد|1,000 से अधिक|zaidi ya programu 1,000|in ka badan 1,000",
    "1000-dən çox|1000 dan ortiq|1\\.000'den fazla",
    "thousands of (?:apps|tools|integrations)|ribuan aplikasi|上千|более тысячи|آلاف التطبيقات",
  ].join("|"),
  "i",
);

const CLOUD_COMPUTER = new RegExp(
  [
    "cloud computer|cloudcomputer|ordinateur cloud|computadora en la nube|computador na nuvem|computador em nuvem",
    "cloud-rechner|cloud-computer|حاسوب سحابي|حواسيب سحابية|облачный компьютер|облачном компьютере|облачных компьютерах",
    "komputer awan|kompyuta ya wingu|kompjuter\\w* (?:i izoluar )?në cloud|pilvearvuti|mākoņdator|debesies kompiuter",
    "računalnik v oblaku|cloudový počítač|pilvitietokone|molndator|skycomputer|skydatamaskin|felhő-számítógép",
    "cloud υπολογιστ|bulut bilgisayar|bulutli kompyuter|bulud kompüteri|үүлэн компьютер|云端电脑|雲端電腦",
    "클라우드 컴퓨터|クラウドPC|máy tính đám mây|คอมพิวเตอร์คลาวด์|क्लाउड कंप्यूटर|ক্লাউড কম্পিউটার|کلاؤڈ کمپیوٹر",
    "کامپیوتر ابری|رایانه ابری|ኮምፒውተር|კომპიუტერ|համակարգիչ|комп'ютер|компютър|компјутер|komputer w chmurze",
    "skýtölv|komputer cloud|ordenador cloud|computer cloud|machine virtuelle|para cada bot|per bot",
    "កុំព្យូទ័រពពក|កុំព្យូទ័រលើពពក|ម៉ាស៊ីនមេពពក|sandbox",
    "(?:dedicated|isolated|private|persistent|virtual|sandboxed)\\s+(?:cloud\\s+)?(?:computer|machine|server|environment|container)s?\\b",
    "(?:each|every)\\s+(?:ceyo\\s+)?(?:bot|agent)s?\\s+(?:runs|operates|works|has|gets)\\b[^.]{0,40}\\b(?:computer|machine|server)\\b",
  ].join("|"),
  "i",
);

const WALLET = new RegExp(
  [
    "built-in[^.]{0,30}wallet|integrated[^.]{0,30}wallet|crypto wallet|cryptographic wallet|native wallet",
    "portefeuille crypto|billetera (?:cripto|nativa|de criptomonedas)|carteira (?:cripto|de criptomoedas)",
    "محفظة (?:كريبتو|تشفير|عملات|رقمية|مدمجة)|المحفظة (?:المدمجة|المشفرة)|المحافظ المالية|محافظ العملات",
    "کیف پول|加密钱包|加密貨幣錢包|암호화폐 지갑|πορτοφολ|portofel crypto|novčanik|denarnic|peňažen|pinigin",
    "dompet kripto|kripto hamyon|pul kisəsi|դրամապանակ|საფულ|กระเป๋าเงินคริปโต|ví crypto|والیٹ|वालेट|ওয়ালেট",
    "кошел|гаманец|крипто портфейл|крипто паричник|krypto-lommebok|innebygd\\w* krypto|wallet crypto|cripto wallet",
  ].join("|"),
  "i",
);

const CALLS = new RegExp(
  [
    "phone[\\s-]calls?|video[\\s-]calls?|voice[\\s-]calls?|call agents?|phone agents?|voice agents?",
    "outbound calls?|inbound calls?|videollamadas|llamadas (?:de voz|telefónicas)|appels (?:vocaux|vidéo|téléphoniques)",
    "مكالمات (?:صوتية|هاتفية|مرئية)|إجراء المكالمات|وكيل المكالمات|chamadas de voz|chiamate vocali|Anrufe",
    "звонк|дзвінк|φωνητικές κλήσεις|hívás|glasovni pozivi|video pozivi|apeluri vocale|hovory|zvani|klici",
    "语音通话|視訊通話|音声通話|ビデオ通話|음성 통화|영상 통화|वॉइस कॉल|वीडियो कॉल|ভয়েস কল|وائس کال",
    "تماس‌های (?:تلفنی|صوتی|تصویری)|äänipuhelu|videopuhelu|röstsamtal|stemme-agenter|opkald|thirrje|zəng",
    "panggilan (?:suara|video)|զանգ|տեսազանգ|cuộc gọi|การโทร|ဖုန်းခေါ်|දුරකථන ඇමතුම|ហៅទូរស័ព្ទ|ភ្នាក់ងារសំឡេង",
  ].join("|"),
  "i",
);

/** Legitimate mentions that must survive: tenders, earnings calls as an
 *  information source, Syrian governorates, portfolio analysis, and words
 *  that merely contain a wallet stem. */
const KEEP =
  /appels d'offres|earnings calls|المحافظات|portfolio|portfelja|portfelio|portfólio|analyse de portefeuille|maksab|maksaa|izmēģinājum/i;

const STALE_EXTRA = new RegExp(
  [
    "driedaag|trodnevn|dreitäg|тр[её]хдневн|триденн|тридневен|tridnevn|trojdňov|třídenn|trzydniow",
    "háromnapos|kolmipäiv|tredagars|tredages|tredagers|kolmepäev|trīs dienu|trijų dienų|τριήμερ|trei zile",
    "եռօրյա|სამდღიან|üç günlük|uch kunlik|гурван өдөр|ሶስት ቀን|siku tatu|siku 3|3 siku|saddex maalmood",
    "tiga hari|ba ngày|สามวัน|បីថ្ងៃ|៣\\s*ថ្ងៃ|ສາມມື້|သုံးရက်|දින තුන|तीन दिन|تین دن|سه روز|ثلاثة أيام|三天",
    "tres días|três dias|trois jours|tre giorni|üç gün|prueba gratuita de tres|essai gratuit de trois",
    "ቶከን|ໂທເຄັນ|ටෝකන|တိုကင်|ថូខឹន|១,០០០,០០០",
    "\\b1(?:[.,])000\\.(?=[A-ZÀ-Þ])|(?:do|sa|hasta|até|maximaal|kích hoạt)\\s+1[.,]000(?=\\.)",
    "card (?:is |will be )?charged|charged (?:only )?(?:when|after|once)|antes de que termine la prueba|before the trial ends",
  ].join("|"),
  "i",
);

const CATEGORIES: Array<[string, RegExp]> = [
  ["1000-apps", APPS_1000],
  ["cloud-computer", CLOUD_COMPUTER],
  ["wallet", WALLET],
  ["phone-video-call", CALLS],
  ["stale-pricing", STALE_EXTRA],
];

function strings(value: unknown, path: string, out: Array<[string, string]>): void {
  if (typeof value === "string") out.push([path, value]);
  else if (Array.isArray(value)) value.forEach((v, i) => strings(v, `${path}[${i}]`, out));
  else if (value && typeof value === "object")
    for (const [k, v] of Object.entries(value)) strings(v, path ? `${path}.${k}` : k, out);
}

describe("raw country data copy", () => {
  it("contains no stale trial/token wording in any language", () => {
    const dir = join(process.cwd(), "src/components/countries/data");
    const stale: string[] = [];
    for (const file of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
      const data = JSON.parse(readFileSync(join(dir, file), "utf8"));
      const { code, lang, dir: _dir, flag, images, landmarks, ...copy } = data;
      void code;
      void lang;
      void _dir;
      void flag;
      void images;
      void landmarks;
      if (STALE_PRICING.test(JSON.stringify(copy))) stale.push(file);
    }
    expect(stale).toEqual([]);
  });

  it("contains no unproven claims (dedicated computer, 1,000+ apps, wallet, phone/video calls) in any language", () => {
    const dir = join(process.cwd(), "src/components/countries/data");
    const offenders: string[] = [];
    for (const file of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
      const data = JSON.parse(readFileSync(join(dir, file), "utf8"));
      const { code, lang, dir: _dir, flag, images, landmarks, name, nameEn, nameAr, city, ...copy } = data;
      void code;
      void lang;
      void _dir;
      void flag;
      void images;
      void landmarks;
      void name;
      void nameEn;
      void nameAr;
      void city;
      const fields: Array<[string, string]> = [];
      strings(copy, "", fields);
      for (const [path, text] of fields) {
        for (const [category, pattern] of CATEGORIES) {
          if (pattern.test(text) && !KEEP.test(text)) {
            offenders.push(`${file} ${path} [${category}] ${text.slice(0, 120)}`);
          }
        }
      }
    }
    expect(offenders).toEqual([]);
  });
});

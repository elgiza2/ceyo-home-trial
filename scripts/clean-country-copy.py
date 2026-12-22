#!/usr/bin/env python3
"""Scrub unproven claims from the raw generated country data.

The generated src/components/countries/data/*.json files contained claims
Ceyo cannot back: a separate/dedicated cloud computer per bot, "1,000+ apps",
a built-in crypto wallet, and real phone/video calls — plus the cancelled
3-day trial and public token wording. The honest phrasing is: a cloud
workspace for each conversation/task, voice inside the app, and app
connections with the user's approval (some with the user's own key).
Prices/limits are untouched ($20/$60/$120, Egypt EGP 350/1,050/2,100,
7-day Plus trial with no card; Free=Plus=Pro daily allowance, only Ultra
raises it — no copy here may imply otherwise).

How: phrase-level substitutions preserve the legitimate sentence around a
claim (cloud computer -> cloud workspace, 1,000+ apps -> the apps you
connect); a sentence whose core function is a wallet/phone/video claim is
replaced by an honest sentence in the page language; short fields
(highlights/titles/questions) get an honest short phrase. Legitimate
mentions survive: your own computer/phone being off, tenders
(appels d'offres), Crypto Valley, tracking crypto markets, scheduling.
Idempotent — re-running changes nothing. Identity/asset fields
(code/lang/dir/flag/images/landmarks/name/city) are never rewritten. The
script fails if any claim pattern survives, mirroring rawCopy.test.ts.
"""
import json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parents[1]
DATA = ROOT / "src/components/countries/data"
SKIP = {"code", "lang", "dir", "flag", "images", "landmarks", "name", "nameEn", "nameAr", "city"}

# Honest copy per language: free / workspace highlight / apps highlight /
# voice sentence / voice short / market sentence / market short / apps
# sentence / workspace question. Fallback is English.
T = {
"en": ("Free to start, no card.", "Cloud workspace for each conversation and task", "App connections with your approval", "Talk to your bots by voice inside the app and get scheduled reports and summaries.", "Voice inside the app", "Track markets and on-chain activity with scheduled research and reports.", "Scheduled market tracking and reports", "Connect apps with your approval — some with your own key.", "How does the cloud workspace work?"),
"ar": ("ابدأ مجانًا من غير بطاقة.", "مساحة عمل سحابية لكل محادثة ومهمة", "ربط تطبيقات بموافقتك", "تحدث مع بوتاتك بالصوت داخل التطبيق واحصل على تقارير وملخصات مجدولة.", "صوت داخل التطبيق", "تتبع الأسواق والنشاط على الشبكة بتقارير وبحث مجدول.", "تتبع الأسواق وتقارير مجدولة", "اربط التطبيقات بموافقتك — وبعضها بمفتاحك الخاص.", "كيف تعمل مساحة العمل السحابية؟"),
"fr": ("Commencez gratuitement, sans carte.", "Espace de travail cloud pour chaque conversation et tâche", "Connexion d'applications avec votre accord", "Parlez à vos bots par la voix dans l'application et recevez rapports et résumés programmés.", "Voix dans l'application", "Suivez les marchés et l'activité on-chain avec des recherches et rapports programmés.", "Suivi de marché et rapports programmés", "Connectez des applications avec votre accord — certaines avec votre propre clé.", "Comment fonctionne l'espace de travail cloud ?"),
"es": ("Empieza gratis, sin tarjeta.", "Espacio de trabajo en la nube para cada conversación y tarea", "Conexión de apps con tu aprobación", "Habla con tus bots por voz dentro de la app y recibe informes y resúmenes programados.", "Voz dentro de la app", "Sigue mercados y actividad on-chain con investigación e informes programados.", "Seguimiento de mercados e informes programados", "Conecta apps con tu aprobación; algunas, con tu propia clave.", "¿Cómo funciona el espacio de trabajo en la nube?"),
"pt": ("Comece grátis, sem cartão.", "Espaço de trabalho na nuvem para cada conversa e tarefa", "Ligação de aplicações com a sua aprovação", "Fale com os seus bots por voz dentro da aplicação e receba relatórios e resumos programados.", "Voz dentro da aplicação", "Acompanhe mercados e atividade on-chain com pesquisa e relatórios programados.", "Acompanhamento de mercados e relatórios programados", "Ligue aplicações com a sua aprovação — algumas com a sua própria chave.", "Como funciona o espaço de trabalho na nuvem?"),
"de": ("Kostenlos starten, ohne Karte.", "Cloud-Arbeitsbereich für jede Unterhaltung und Aufgabe", "App-Verbindungen mit Ihrer Zustimmung", "Sprechen Sie per Sprache in der App mit Ihren Bots und erhalten Sie geplante Berichte und Zusammenfassungen.", "Sprache in der App", "Verfolgen Sie Märkte und On-Chain-Aktivitäten mit geplanter Recherche und Berichten.", "Geplantes Markt-Tracking und Berichte", "Verbinden Sie Apps mit Ihrer Zustimmung — manche mit Ihrem eigenen Schlüssel.", "Wie funktioniert der Cloud-Arbeitsbereich?"),
"nl": ("Gratis starten, zonder kaart.", "Cloudwerkruimte voor elk gesprek en elke taak", "App-koppelingen met jouw toestemming", "Praat met je bots via spraak in de app en ontvang geplande rapporten en samenvattingen.", "Spraak in de app", "Volg markten en on-chain activiteit met gepland onderzoek en rapporten.", "Gepland marktvolgen en rapporten", "Koppel apps met jouw toestemming — sommige met je eigen sleutel.", "Hoe werkt de cloudwerkruimte?"),
"it": ("Inizia gratis, senza carta.", "Spazio di lavoro cloud per ogni conversazione e attività", "Collegamento di app con la tua approvazione", "Parla con i tuoi bot a voce dentro l'app e ricevi rapporti e riepiloghi programmati.", "Voce dentro l'app", "Segui mercati e attività on-chain con ricerche e rapporti programmati.", "Monitoraggio dei mercati e rapporti programmati", "Collega le app con la tua approvazione — alcune con la tua chiave.", "Come funziona lo spazio di lavoro cloud?"),
"ru": ("Начните бесплатно, без карты.", "Облачное рабочее пространство для каждой беседы и задачи", "Подключение приложений с вашего разрешения", "Общайтесь с ботами голосом внутри приложения и получайте запланированные отчёты и сводки.", "Голос внутри приложения", "Отслеживайте рынки и ончейн-активность с запланированными исследованиями и отчётами.", "Запланированный мониторинг рынков и отчёты", "Подключайте приложения с вашего разрешения — некоторые со своим ключом.", "Как работает облачное рабочее пространство?"),
"tr": ("Ücretsiz başlayın, kart gerekmez.", "Her sohbet ve görev için bulut çalışma alanı", "Onayınızla uygulama bağlantıları", "Botlarınızla uygulama içinde sesli konuşun; planlı raporlar ve özetler alın.", "Uygulama içinde ses", "Piyasaları ve zincir üstü etkinliği planlı araştırma ve raporlarla izleyin.", "Planlı piyasa takibi ve raporlar", "Uygulamaları onayınızla bağlayın — bazıları kendi anahtarınızla.", "Bulut çalışma alanı nasıl çalışır?"),
"fa": ("رایگان و بدون کارت شروع کنید.", "فضای کاری ابری برای هر گفت‌وگو و وظیفه", "اتصال برنامه‌ها با تأیید شما", "در داخل برنامه با ربات‌هایتان صوتی صحبت کنید و گزارش‌ها و خلاصه‌های زمان‌بندی‌شده بگیرید.", "صدا در داخل برنامه", "بازارها و فعالیت آن‌چین را با پژوهش و گزارش‌های زمان‌بندی‌شده دنبال کنید.", "پیگیری بازار و گزارش‌های زمان‌بندی‌شده", "برنامه‌ها را با تأیید خودتان وصل کنید — بعضی با کلید خودتان.", "فضای کاری ابری چطور کار می‌کند؟"),
"hi": ("मुफ़्त शुरू करें, कार्ड की ज़रूरत नहीं।", "हर बातचीत और कार्य के लिए क्लाउड वर्कस्पेस", "आपकी स्वीकृति से ऐप कनेक्शन", "ऐप के अंदर आवाज़ से अपने बॉट्स से बात करें और शेड्यूल्ड रिपोर्ट व सारांश पाएँ।", "ऐप के अंदर आवाज़", "शेड्यूल्ड रिसर्च और रिपोर्ट से बाज़ार और ऑन-चेन गतिविधि ट्रैक करें।", "शेड्यूल्ड मार्केट ट्रैकिंग और रिपोर्ट", "अपनी स्वीकृति से ऐप जोड़ें — कुछ अपनी कुंजी से।", "क्लाउड वर्कस्पेस कैसे काम करता है?"),
"zh": ("免费开始，无需银行卡。", "为每次对话和任务提供的云端工作区", "经您批准连接应用", "在应用内用语音与您的机器人交谈，并接收定时报告和摘要。", "应用内语音", "通过定时研究和报告跟踪市场与链上活动。", "定时市场跟踪与报告", "经您批准连接应用——有些使用您自己的密钥。", "云端工作区如何运作？"),
"ja": ("無料で始める。カード不要。", "会話とタスクごとのクラウドワークスペース", "あなたの承認によるアプリ連携", "アプリ内の音声でボットと話し、スケジュールされたレポートと要約を受け取れます。", "アプリ内音声", "スケジュールされた調査とレポートで市場とオンチェーン活動を追跡します。", "スケジュールされた市場追跡とレポート", "あなたの承認でアプリを連携——一部はご自身のキーで。", "クラウドワークスペースはどう動きますか？"),
"ko": ("무료로 시작하기, 카드 불필요.", "대화와 작업마다 제공되는 클라우드 워크스페이스", "승인 후 앱 연결", "앱 안에서 음성으로 봇과 대화하고 예약된 보고서와 요약을 받으세요.", "앱 안 음성", "예약된 리서치와 보고서로 시장과 온체인 활동을 추적하세요.", "예약된 시장 추적과 보고서", "승인 후 앱을 연결하세요 — 일부는 본인 키로.", "클라우드 워크스페이스는 어떻게 작동하나요?"),
"sw": ("Anza bure, bila kadi.", "Eneo la kazi la wingu kwa kila mazungumzo na kazi", "Kuunganisha programu kwa idhini yako", "Zungumza na boti zako kwa sauti ndani ya programu na upate ripoti na muhtasari uliopangwa.", "Sauti ndani ya programu", "Fuatilia masoko na shughuli za on-chain kwa utafiti na ripoti zilizopangwa.", "Ufuatiliaji wa soko na ripoti zilizopangwa", "Unganisha programu kwa idhini yako — baadhi kwa ufunguo wako mwenyewe.", "Eneo la kazi la wingu hufanyaje kazi?"),
"so": ("Ku bilow bilaash, kaar la'aan.", "Goob shaqo oo daruur ah wada-hadal iyo hawl kasta", "Isku-xirka barnaamijyada oggolaanshahaaga", "Kula hadal bot-yadaada cod gudaha abka oo hel warbixinno iyo soo-koobid jadwalaysan.", "Cod gudaha abka", "La soco suuqyada iyo dhaqdhaqaaqa on-chain cilmi-baaris iyo warbixin jadwalaysan.", "La-socodka suuqa iyo warbixin jadwalaysan", "Ku xir barnaamijyada oggolaanshahaaga — qaar furahaaga gaarka ah.", "Sidee u shaqaysaa goobta shaqada daruurta?"),
"sq": ("Fillo falas, pa kartë.", "Hapësirë pune në cloud për çdo bisedë dhe detyrë", "Lidhje aplikacionesh me miratimin tuaj", "Flisni me botët tuaj me zë brenda aplikacionit dhe merrni raporte e përmbledhje të planifikuara.", "Zë brenda aplikacionit", "Ndiqni tregjet dhe aktivitetin on-chain me kërkime e raporte të planifikuara.", "Ndjekje tregu dhe raporte të planifikuara", "Lidhni aplikacione me miratimin tuaj — disa me çelësin tuaj.", "Si funksionon hapësira e punës në cloud?"),
"ms": ("Mula percuma, tanpa kad.", "Ruang kerja awan untuk setiap perbualan dan tugas", "Sambungan aplikasi dengan kelulusan anda", "Berbual dengan bot anda melalui suara di dalam aplikasi dan terima laporan serta ringkasan berjadual.", "Suara di dalam aplikasi", "Jejaki pasaran dan aktiviti on-chain dengan penyelidikan dan laporan berjadual.", "Penjejakan pasaran dan laporan berjadual", "Sambungkan aplikasi dengan kelulusan anda — sesetengahnya dengan kunci anda sendiri.", "Bagaimanakah ruang kerja awan berfungsi?"),
"id": ("Mulai gratis, tanpa kartu.", "Ruang kerja cloud untuk setiap percakapan dan tugas", "Koneksi aplikasi dengan persetujuan Anda", "Bicara dengan bot Anda lewat suara di dalam aplikasi dan terima laporan serta ringkasan terjadwal.", "Suara di dalam aplikasi", "Pantau pasar dan aktivitas on-chain dengan riset dan laporan terjadwal.", "Pemantauan pasar dan laporan terjadwal", "Hubungkan aplikasi dengan persetujuan Anda — sebagian dengan kunci Anda sendiri.", "Bagaimana ruang kerja cloud bekerja?"),
"el": ("Ξεκινήστε δωρεάν, χωρίς κάρτα.", "Χώρος εργασίας cloud για κάθε συνομιλία και εργασία", "Σύνδεση εφαρμογών με την έγκρισή σας", "Μιλήστε με τα bots σας φωνητικά μέσα στην εφαρμογή και λάβετε προγραμματισμένες αναφορές και περιλήψεις.", "Φωνή μέσα στην εφαρμογή", "Παρακολουθήστε αγορές και on-chain δραστηριότητα με προγραμματισμένη έρευνα και αναφορές.", "Προγραμματισμένη παρακολούθηση αγοράς και αναφορές", "Συνδέστε εφαρμογές με την έγκρισή σας — κάποιες με το δικό σας κλειδί.", "Πώς λειτουργεί ο χώρος εργασίας cloud;"),
"ro": ("Începe gratuit, fără card.", "Spațiu de lucru cloud pentru fiecare conversație și sarcină", "Conectarea aplicațiilor cu aprobarea ta", "Vorbește cu boții tăi vocal în aplicație și primește rapoarte și rezumate programate.", "Voce în aplicație", "Urmărește piețele și activitatea on-chain cu cercetări și rapoarte programate.", "Urmărirea pieței și rapoarte programate", "Conectează aplicații cu aprobarea ta — unele cu cheia ta proprie.", "Cum funcționează spațiul de lucru cloud?"),
"sr": ("Počni besplatno, bez kartice.", "Cloud radni prostor za svaki razgovor i zadatak", "Povezivanje aplikacija uz vaše odobrenje", "Razgovarajte sa svojim botovima glasom unutar aplikacije i primajte zakazane izveštaje i sažetke.", "Glas unutar aplikacije", "Pratite tržišta i on-chain aktivnost zakazanim istraživanjima i izveštajima.", "Zakazano praćenje tržišta i izveštaji", "Povežite aplikacije uz vaše odobrenje — neke svojim ključem.", "Kako radi cloud radni prostor?"),
"bs": ("Počni besplatno, bez kartice.", "Cloud radni prostor za svaki razgovor i zadatak", "Povezivanje aplikacija uz vaše odobrenje", "Razgovarajte sa svojim botovima glasom unutar aplikacije i primajte zakazane izvještaje i sažetke.", "Glas unutar aplikacije", "Pratite tržišta i on-chain aktivnost zakazanim istraživanjima i izvještajima.", "Zakazano praćenje tržišta i izvještaji", "Povežite aplikacije uz vaše odobrenje — neke svojim ključem.", "Kako radi cloud radni prostor?"),
"hr": ("Započni besplatno, bez kartice.", "Cloud radni prostor za svaki razgovor i zadatak", "Povezivanje aplikacija uz vaše odobrenje", "Razgovarajte sa svojim botovima glasom unutar aplikacije i primajte zakazana izvješća i sažetke.", "Glas unutar aplikacije", "Pratite tržišta i on-chain aktivnost zakazanim istraživanjima i izvješćima.", "Zakazano praćenje tržišta i izvješća", "Povežite aplikacije uz vaše odobrenje — neke svojim ključem.", "Kako radi cloud radni prostor?"),
"ca": ("Comença gratis, sense targeta.", "Espai de treball al núvol per a cada conversa i tasca", "Connexió d'aplicacions amb la teva aprovació", "Parla amb els teus bots per veu dins l'aplicació i rep informes i resums programats.", "Veu dins l'aplicació", "Segueix mercats i activitat on-chain amb recerca i informes programats.", "Seguiment de mercats i informes programats", "Connecta aplicacions amb la teva aprovació — algunes amb la teva clau.", "Com funciona l'espai de treball al núvol?"),
"hy": ("Սկսել անվճար, առանց քարտի։", "Ամպային աշխատանքային տարածք յուրաքանչյուր զրույցի և առաջադրանքի համար", "Հավելվածների միացում ձեր հաստատմամբ", "Խոսեք ձեր բոտերի հետ ձայնով հավելվածի ներսում և ստացեք պլանավորված հաշվետվություններ ու ամփոփումներ։", "Ձայն հավելվածի ներսում", "Հետևեք շուկաներին և on-chain ակտիվությանը պլանավորված հետազոտությամբ և հաշվետվություններով։", "Պլանավորված շուկայի հետևում և հաշվետվություններ", "Միացրեք հավելվածներ ձեր հաստատմամբ՝ որոշները ձեր սեփական բանալիով։", "Ինչպե՞ս է աշխատում ամպային աշխատանքային տարածքը։"),
"az": ("Pulsuz başlayın, kart lazım deyil.", "Hər söhbət və tapşırıq üçün bulud iş sahəsi", "Təsdiqinizlə tətbiq bağlantıları", "Botlarınızla tətbiq daxilində səslə danışın, planlaşdırılmış hesabat və xülasələr alın.", "Tətbiq daxilində səs", "Bazarları və on-chain fəaliyyəti planlaşdırılmış araşdırma və hesabatlarla izləyin.", "Planlaşdırılmış bazar izləmə və hesabatlar", "Tətbiqləri təsdiqinizlə qoşun — bəzilərini öz açarınızla.", "Bulud iş sahəsi necə işləyir?"),
"bn": ("বিনামূল্যে শুরু করুন, কার্ড লাগবে না।", "প্রতিটি কথোপকথন ও কাজের জন্য ক্লাউড ওয়ার্কস্পেস", "আপনার অনুমোদনে অ্যাপ সংযোগ", "অ্যাপের ভিতরে ভয়েসে আপনার বটদের সঙ্গে কথা বলুন এবং নির্ধারিত রিপোর্ট ও সারাংশ পান।", "অ্যাপের ভিতরে ভয়েস", "নির্ধারিত গবেষণা ও রিপোর্ট দিয়ে বাজার ও অন-চেইন কার্যকলাপ ট্র্যাক করুন।", "নির্ধারিত বাজার ট্র্যাকিং ও রিপোর্ট", "আপনার অনুমোদনে অ্যাপ সংযুক্ত করুন — কিছু নিজের কী দিয়ে।", "ক্লাউড ওয়ার্কস্পেস কীভাবে কাজ করে?"),
"bg": ("Започнете безплатно, без карта.", "Облачно работно пространство за всеки разговор и задача", "Свързване на приложения с вашето одобрение", "Говорете с ботовете си гласово в приложението и получавайте планирани отчети и резюмета.", "Глас в приложението", "Следете пазари и on-chain активност с планирани проучвания и отчети.", "Планирано следене на пазара и отчети", "Свързвайте приложения с вашето одобрение — някои със собствен ключ.", "Как работи облачното работно пространство?"),
"cs": ("Začít zdarma, bez karty.", "Cloudový pracovní prostor pro každou konverzaci a úkol", "Připojení aplikací s vaším souhlasem", "Mluvte se svými boty hlasem v aplikaci a dostávejte naplánované zprávy a shrnutí.", "Hlas v aplikaci", "Sledujte trhy a on-chain aktivitu naplánovaným výzkumem a zprávami.", "Naplánované sledování trhu a zprávy", "Připojte aplikace s vaším souhlasem — některé vlastním klíčem.", "Jak funguje cloudový pracovní prostor?"),
"sk": ("Začať zadarmo, bez karty.", "Cloudový pracovný priestor pre každú konverzáciu a úlohu", "Pripojenie aplikácií s vaším súhlasom", "Hovorte so svojimi botmi hlasom v aplikácii a dostávajte naplánované správy a zhrnutia.", "Hlas v aplikácii", "Sledujte trhy a on-chain aktivitu naplánovaným výskumom a správami.", "Naplánované sledovanie trhu a správy", "Pripojte aplikácie s vaším súhlasom — niektoré vlastným kľúčom.", "Ako funguje cloudový pracovný priestor?"),
"da": ("Start gratis, intet kort.", "Cloud-arbejdsområde til hver samtale og opgave", "App-forbindelser med din godkendelse", "Tal med dine bots med stemme i appen og få planlagte rapporter og resuméer.", "Stemme i appen", "Følg markeder og on-chain aktivitet med planlagt research og rapporter.", "Planlagt markedsovervågning og rapporter", "Forbind apps med din godkendelse — nogle med din egen nøgle.", "Hvordan virker cloud-arbejdsområdet?"),
"et": ("Alusta tasuta, kaarti pole vaja.", "Pilve tööruum iga vestluse ja ülesande jaoks", "Rakenduste ühendamine teie nõusolekul", "Rääkige oma botidega häälega rakenduses ja saage ajastatud aruandeid ja kokkuvõtteid.", "Hääl rakenduses", "Jälgige turge ja on-chain tegevust ajastatud uuringute ja aruannetega.", "Ajastatud turujälgimine ja aruanded", "Ühendage rakendused teie nõusolekul — mõned oma võtmega.", "Kuidas pilve tööruum töötab?"),
"am": ("በነጻ ይጀምሩ፣ ካርድ አያስፈልግም።", "ለእያንዳንዱ ውይይት እና ተግባር የክላውድ የስራ ቦታ", "በፍቃድዎ የመተግበሪያ ግንኙነቶች", "በመተግበሪያው ውስጥ በድምጽ ከቦቶችዎ ጋር ይነጋገሩ እና የተዘጋጁ ሪፖርቶችንና ማጠቃለያዎችን ይቀበሉ።", "በመተግበሪያው ውስጥ ድምጽ", "ገበያዎችን እና የon-chain እንቅስቃሴን በተዘጋጀ ምርምርና ሪፖርቶች ይከታተሉ።", "የተዘጋጀ የገበያ ክትትልና ሪፖርቶች", "መተግበሪያዎችን በፍቃድዎ ያገናኙ — አንዳንዶቹ በራስዎ ቁልፍ።", "የክላውድ የስራ ቦታ እንዴት ይሰራል?"),
"fi": ("Aloita ilmaiseksi, ei korttia.", "Pilvitilatyötila jokaiselle keskustelulle ja tehtävälle", "Sovellusyhteydet hyväksynnälläsi", "Puhu boteillesi äänellä sovelluksessa ja saa ajastettuja raportteja ja yhteenvetoja.", "Ääni sovelluksessa", "Seuraa markkinoita ja on-chain-toimintaa ajastetulla tutkimuksella ja raporteilla.", "Ajastettu markkinaseuranta ja raportit", "Yhdistä sovellukset hyväksynnälläsi — jotkin omalla avaimellasi.", "Miten pilvityötila toimii?"),
"ka": ("დაიწყე უფასოდ, ბარათის გარეშე.", "ღრუბლოვანი სამუშაო სივრცე ყოველი საუბრისა და ამოცანისთვის", "აპლიკაციების დაკავშირება თქვენი თანხმობით", "ესაუბრეთ თქვენს ბოტებს ხმით აპლიკაციაში და მიიღეთ დაგეგმილი ანგარიშები და შეჯამებები.", "ხმა აპლიკაციაში", "თვალყური ადევნეთ ბაზრებსა და on-chain აქტივობას დაგეგმილი კვლევითა და ანგარიშებით.", "დაგეგმილი ბაზრის მონიტორინგი და ანგარიშები", "დააკავშირეთ აპლიკაციები თქვენი თანხმობით — ზოგი თქვენი გასაღებით.", "როგორ მუშაობს ღრუბლოვანი სამუშაო სივრცე?"),
"hu": ("Kezdés ingyen, kártya nélkül.", "Felhő-munkaterület minden beszélgetéshez és feladathoz", "Alkalmazáskapcsolatok a jóváhagyásoddal", "Beszélj a botjaiddal hanggal az alkalmazásban, és kapj ütemezett jelentéseket és összefoglalókat.", "Hang az alkalmazásban", "Kövesd a piacokat és az on-chain aktivitást ütemezett kutatással és jelentésekkel.", "Ütemezett piackövetés és jelentések", "Kapcsolj alkalmazásokat a jóváhagyásoddal — néhányat a saját kulcsoddal.", "Hogyan működik a felhő-munkaterület?"),
"is": ("Byrja ókeypis, ekkert kort.", "Skýjavinnusvæði fyrir hvert samtal og verkefni", "App-tengingar með þínu samþykki", "Talaðu við botana þína með rödd í appinu og fáðu áætlaðar skýrslur og samantektir.", "Rödd í appinu", "Fylgstu með mörkuðum og on-chain virkni með áætluðum rannsóknum og skýrslum.", "Áætluð markaðsvöktun og skýrslur", "Tengdu öpp með þínu samþykki — sum með þínum eigin lykli.", "Hvernig virkar skýjavinnusvæðið?"),
"km": ("ចាប់ផ្តើមដោយឥតគិតថ្លៃ មិនចាំបាច់មានកាត។", "កន្លែងធ្វើការលើពពកសម្រាប់ការសន្ទនា និងភារកិច្ចនីមួយៗ", "ការភ្ជាប់កម្មវិធីដោយការអនុញ្ញាតរបស់អ្នក", "និយាយជាមួយ bot របស់អ្នកដោយសំឡេងនៅក្នុងកម្មវិធី និងទទួលរបាយការណ៍ និងសេចក្តីសង្ខេបតាមកាលវិភាគ។", "សំឡេងនៅក្នុងកម្មវិធី", "តាមដានទីផ្សារ និងសកម្មភាព on-chain ដោយការស្រាវជ្រាវ និងរបាយការណ៍តាមកាលវិភាគ។", "ការតាមដានទីផ្សារ និងរបាយការណ៍តាមកាលវិភាគ", "ភ្ជាប់កម្មវិធីដោយការអនុញ្ញាតរបស់អ្នក — ខ្លះដោយសោផ្ទាល់ខ្លួនរបស់អ្នក។", "កន្លែងធ្វើការលើពពកដំណើរការយ៉ាងដូចម្តេច?"),
"lo": ("ເລີ່ມຟຣີ ບໍ່ຕ້ອງມີບັດ.", "ພື້ນທີ່ເຮັດວຽກຄລາວສຳລັບທຸກການສົນທະນາ ແລະ ວຽກ", "ການເຊື່ອມຕໍ່ແອັບດ້ວຍການອະນຸຍາດຂອງທ່ານ", "ລົມກັບບອດຂອງທ່ານດ້ວຍສຽງພາຍໃນແອັບ ແລະ ຮັບລາຍງານ ແລະ ສະຫຼຸບຕາມຕາຕະລາງ.", "ສຽງພາຍໃນແອັບ", "ຕິດຕາມຕະຫຼາດ ແລະ ກິດຈະກຳ on-chain ດ້ວຍການຄົ້ນຄວ້າ ແລະ ລາຍງານຕາມຕາຕະລາງ.", "ການຕິດຕາມຕະຫຼາດ ແລະ ລາຍງານຕາມຕາຕະລາງ", "ເຊື່ອມຕໍ່ແອັບດ້ວຍການອະນຸຍາດຂອງທ່ານ — ບາງອັນດ້ວຍກະແຈຂອງທ່ານເອງ.", "ພື້ນທີ່ເຮັດວຽກຄລາວເຮັດວຽກແນວໃດ?"),
"si": ("නොමිලේ ආරම්භ කරන්න, කාඩ්පතක් අවශ්‍ය නැත.", "සෑම සංවාදයක් සහ කාර්යයක් සඳහාම වලාකුළු වැඩබිමක්", "ඔබේ අනුමැතියෙන් යෙදුම් සම්බන්ධතා", "යෙදුම තුළ හඬින් ඔබේ බොට් සමඟ කතා කර නියමිත වාර්තා සහ සාරාංශ ලබා ගන්න.", "යෙදුම තුළ හඬ", "නියමිත පර්යේෂණ සහ වාර්තා සමඟ වෙළඳපොළ සහ on-chain ක්‍රියාකාරකම් නිරීක්ෂණය කරන්න.", "නියමිත වෙළඳපොළ නිරීක්ෂණය සහ වාර්තා", "ඔබේ අනුමැතියෙන් යෙදුම් සම්බන්ධ කරන්න — සමහරක් ඔබේම යතුරෙන්.", "වලාකුළු වැඩබිම ක්‍රියා කරන්නේ කෙසේද?"),
"lt": ("Pradėti nemokamai, kortelės nereikia.", "Debesies darbo erdvė kiekvienam pokalbiui ir užduočiai", "Programų jungimas su jūsų patvirtinimu", "Kalbėkitės su savo botais balsu programoje ir gaukite suplanuotas ataskaitas bei santraukas.", "Balsas programoje", "Stebėkite rinkas ir on-chain veiklą suplanuotais tyrimais ir ataskaitomis.", "Suplanuotas rinkos stebėjimas ir ataskaitos", "Junkite programas su jūsų patvirtinimu — kai kurias savo raktu.", "Kaip veikia debesies darbo erdvė?"),
"lv": ("Sākt bez maksas, karte nav vajadzīga.", "Mākoņa darba telpa katrai sarunai un uzdevumam", "Lietotņu savienojumi ar jūsu apstiprinājumu", "Runājiet ar saviem botiem balsī lietotnē un saņemiet ieplānotus pārskatus un kopsavilkumus.", "Balss lietotnē", "Sekojiet tirgiem un on-chain aktivitātei ar ieplānotiem pētījumiem un pārskatiem.", "Ieplānota tirgus uzraudzība un pārskati", "Savienojiet lietotnes ar jūsu apstiprinājumu — dažas ar savu atslēgu.", "Kā darbojas mākoņa darba telpa?"),
"mk": ("Започни бесплатно, без картичка.", "Cloud работен простор за секој разговор и задача", "Поврзување апликации со ваше одобрение", "Разговарајте со вашите ботови гласовно во апликацијата и добивајте закажани извештаи и резимеа.", "Глас во апликацијата", "Следете пазари и on-chain активност со закажани истражувања и извештаи.", "Закажано следење на пазар и извештаи", "Поврзете апликации со ваше одобрение — некои со ваш клуч.", "Како работи cloud работниот простор?"),
"my": ("အခမဲ့စတင်ပါ၊ ကတ်မလိုပါ။", "စကားဝိုင်းနှင့် လုပ်ငန်းတိုင်းအတွက် cloud အလုပ်နေရာ", "သင့်ခွင့်ပြုချက်ဖြင့် အက်ပ်ချိတ်ဆက်မှုများ", "အက်ပ်အတွင်း အသံဖြင့် သင့် bot များနှင့် စကားပြောပြီး အချိန်ဇယားသတ်မှတ်ထားသော အစီရင်ခံစာများနှင့် အနှစ်ချုပ်များ ရယူပါ။", "အက်ပ်အတွင်း အသံ", "အချိန်ဇယားသတ်မှတ်ထားသော သုတေသနနှင့် အစီရင်ခံစာများဖြင့် စျေးကွက်များနှင့် on-chain လှုပ်ရှားမှုကို စောင့်ကြည့်ပါ။", "အချိန်ဇယားသတ်မှတ် စျေးကွက်စောင့်ကြည့်မှုနှင့် အစီရင်ခံစာများ", "သင့်ခွင့်ပြုချက်ဖြင့် အက်ပ်များကို ချိတ်ဆက်ပါ — အချို့ကို သင့်ကိုယ်ပိုင်သော့ဖြင့်။", "cloud အလုပ်နေရာ ဘယ်လိုအလုပ်လုပ်သလဲ?"),
"mn": ("Үнэгүй эхлэх, карт хэрэггүй.", "Яриа, даалгавар бүрд зориулсан үүлэн ажлын орон зай", "Таны зөвшөөрлөөр апп холбох", "Апп дотор дуугаар ботуудтайгаа ярьж, төлөвлөсөн тайлан, хураангуй аваарай.", "Апп доторх дуу", "Зах зээл, on-chain идэвхийг төлөвлөсөн судалгаа, тайлангаар хянаарай.", "Төлөвлөсөн зах зээлийн хяналт, тайлан", "Аппуудыг таны зөвшөөрлөөр холбоно — заримыг өөрийн түлхүүрээр.", "Үүлэн ажлын орон зай хэрхэн ажилладаг вэ?"),
"no": ("Start gratis, intet kort.", "Skyarbeidsområde for hver samtale og oppgave", "App-tilkoblinger med din godkjenning", "Snakk med botene dine med stemme i appen og få planlagte rapporter og sammendrag.", "Stemme i appen", "Følg markeder og on-chain-aktivitet med planlagt research og rapporter.", "Planlagt markedsovervåking og rapporter", "Koble til apper med din godkjenning — noen med din egen nøkkel.", "Hvordan fungerer skyarbeidsområdet?"),
"ne": ("निःशुल्क सुरु गर्नुहोस्, कार्ड चाहिँदैन।", "प्रत्येक कुराकानी र कार्यका लागि क्लाउड कार्यक्षेत्र", "तपाईंको स्वीकृतिमा एप जडान", "एपभित्र आवाजले आफ्ना बटसँग कुरा गर्नुहोस् र तालिकाबद्ध रिपोर्ट र सारांश पाउनुहोस्।", "एपभित्र आवाज", "तालिकाबद्ध अनुसन्धान र रिपोर्टले बजार र on-chain गतिविधि ट्र्याक गर्नुहोस्।", "तालिकाबद्ध बजार ट्र्याकिङ र रिपोर्ट", "आफ्नो स्वीकृतिमा एप जोड्नुहोस् — केही आफ्नै कुञ्जीले।", "क्लाउड कार्यक्षेत्र कसरी काम गर्छ?"),
"ur": ("مفت شروع کریں، کارڈ کی ضرورت نہیں۔", "ہر گفتگو اور کام کے لیے کلاؤڈ ورک اسپیس", "آپ کی منظوری سے ایپ کنکشن", "ایپ کے اندر آواز سے اپنے بوٹس سے بات کریں اور شیڈول رپورٹس اور خلاصے حاصل کریں۔", "ایپ کے اندر آواز", "شیڈول تحقیق اور رپورٹس سے مارکیٹ اور آن چین سرگرمی ٹریک کریں۔", "شیڈول مارکیٹ ٹریکنگ اور رپورٹس", "اپنی منظوری سے ایپس جوڑیں — کچھ اپنی کلید سے۔", "کلاؤڈ ورک اسپیس کیسے کام کرتا ہے؟"),
"pl": ("Zacznij za darmo, bez karty.", "Przestrzeń robocza w chmurze dla każdej rozmowy i zadania", "Połączenia aplikacji za Twoją zgodą", "Rozmawiaj z botami głosem w aplikacji i otrzymuj zaplanowane raporty i podsumowania.", "Głos w aplikacji", "Śledź rynki i aktywność on-chain zaplanowanymi badaniami i raportami.", "Zaplanowane śledzenie rynku i raporty", "Łącz aplikacje za Twoją zgodą — niektóre własnym kluczem.", "Jak działa przestrzeń robocza w chmurze?"),
"sv": ("Börja gratis, inget kort.", "Molnarbetsyta för varje samtal och uppgift", "Appanslutningar med ditt godkännande", "Prata med dina botar med röst i appen och få schemalagda rapporter och sammanfattningar.", "Röst i appen", "Följ marknader och on-chain-aktivitet med schemalagd research och rapporter.", "Schemalagd marknadsbevakning och rapporter", "Anslut appar med ditt godkännande — vissa med din egen nyckel.", "Hur fungerar molnarbetsytan?"),
"sl": ("Začni brezplačno, brez kartice.", "Oblačni delovni prostor za vsak pogovor in nalogo", "Povezovanje aplikacij z vašo odobritvijo", "Pogovarjajte se s svojimi boti glasovno v aplikaciji in prejemajte načrtovana poročila in povzetke.", "Glas v aplikaciji", "Spremljajte trge in on-chain aktivnost z načrtovanimi raziskavami in poročili.", "Načrtovano spremljanje trga in poročila", "Povežite aplikacije z vašo odobritvijo — nekatere z lastnim ključem.", "Kako deluje oblačni delovni prostor?"),
"th": ("เริ่มใช้ฟรี ไม่ต้องใช้บัตร", "พื้นที่ทำงานบนคลาวด์สำหรับทุกบทสนทนาและงาน", "เชื่อมต่อแอปด้วยการอนุมัติของคุณ", "คุยกับบอทของคุณด้วยเสียงภายในแอป และรับรายงานและสรุปตามกำหนดเวลา", "เสียงภายในแอป", "ติดตามตลาดและกิจกรรม on-chain ด้วยการวิจัยและรายงานตามกำหนดเวลา", "การติดตามตลาดและรายงานตามกำหนดเวลา", "เชื่อมต่อแอปด้วยการอนุมัติของคุณ — บางแอปใช้คีย์ของคุณเอง", "พื้นที่ทำงานบนคลาวด์ทำงานอย่างไร?"),
"uk": ("Почати безкоштовно, без картки.", "Хмарний робочий простір для кожної розмови та завдання", "Підключення застосунків з вашого дозволу", "Спілкуйтеся з ботами голосом у застосунку та отримуйте заплановані звіти й підсумки.", "Голос у застосунку", "Відстежуйте ринки та ончейн-активність запланованими дослідженнями та звітами.", "Запланований моніторинг ринків і звіти", "Підключайте застосунки з вашого дозволу — деякі зі своїм ключем.", "Як працює хмарний робочий простір?"),
"uz": ("Bepul boshlang, karta kerak emas.", "Har bir suhbat va vazifa uchun bulut ish maydoni", "Tasdig'ingiz bilan ilova ulanishlari", "Botlaringiz bilan ilova ichida ovoz bilan gaplashing va rejalashtirilgan hisobot va xulosalar oling.", "Ilova ichida ovoz", "Bozorlar va on-chain faollikni rejalashtirilgan tadqiqot va hisobotlar bilan kuzating.", "Rejalashtirilgan bozor kuzatuvi va hisobotlar", "Ilovalarni tasdig'ingiz bilan ulang — ba'zilarini o'z kalitingiz bilan.", "Bulut ish maydoni qanday ishlaydi?"),
"vi": ("Bắt đầu miễn phí, không cần thẻ.", "Không gian làm việc đám mây cho mỗi cuộc trò chuyện và nhiệm vụ", "Kết nối ứng dụng với sự chấp thuận của bạn", "Trò chuyện bằng giọng nói với bot ngay trong ứng dụng và nhận báo cáo, tóm tắt theo lịch.", "Giọng nói trong ứng dụng", "Theo dõi thị trường và hoạt động on-chain bằng nghiên cứu và báo cáo theo lịch.", "Theo dõi thị trường và báo cáo theo lịch", "Kết nối ứng dụng với sự chấp thuận của bạn — một số bằng khóa của chính bạn.", "Không gian làm việc đám mây hoạt động thế nào?"),
}
FREE = {k: v[0] for k, v in T.items()}
def tpl(lang, i):
    return T.get(lang, T["en"])[i]

# --- Stale pricing: cancelled 3-day trial / token wording / card-on-trial ---
_DAY = (r"day|dies|ditë|ditore|ditës|dias|días|jours|tage|tägig|giorni|дн|dni|zile|dage|dagar|dagen|gün|hari|araw|ngày|"
        r"วัน|दिन|天|日間|일|أيام|ايام|روز|ימים|dana|denní|dny|dní|päeva|dienas|dienų|ημ[έε]ρ|päiv|daags|dnevn|денн|дзён|"
        r"dager|daga|napos|nap|diena|maalmood|օրյա|օր|დღ|kun|kunun|dita|ditësh|ቀን|ມື້|දින|दिने|өдөр|өдрийн|دن|"
        r"siku|ថ្ងៃ|ရက်|দিন|दिनको|ଦିନ")
STALE = re.compile(
    r"[3٣۳३৩]\s*[-–]?\s*(?:" + _DAY + r")"
    r"|three[- ]day|٣\s*(?:أيام|ايام)|tres días|três dias|trois jours|tre giorni|üç gün|"
    r"trodnevn|driedaag|dreitäg|тр[её]хдневн|триденн|тридневен|tridnevn|trojdňov|třídenn|trzydniow|"
    r"háromnapos|kolmipäiv|tredagars|tredages|tredagers|kolmepäev|trīs dienu|trijų dienų|τριήμερ|"
    r"trei zile|եռօրյա|სამდღიან|üç günlük|uch kunlik|гурван өдөр|ሶስት ቀን|siku tatu|saddex maalmood|"
    r"tiga hari|ba ngày|สามวัน|បីថ្ងៃ|ສາມມື້|သုံးရက်|දින තුන|तीन दिन|تین دن|سه روز|ثلاثة أيام|三天|"
    r"tokens?|tók\w*|jetons?|токен|توكن|توکن|词元|トークン|토큰|टोकन|টোকেন|ٹوکن|โทเคน|թոքեն|ტოკენ|žeton|"
    r"tocyn|tákn|tokenë|tokeni|tokenu|tokena|tokenov|tokenů|tokenit|tokenų|tokenia|tokenów|tokenuri|"
    r"ቶከን|ໂທເຄັນ|ටෝකන|တိုကင်|ថូខឹន|៣\s*ថ្ងៃ|១,០០០,០០០|"
    r"\b1[.,\s]000[.,\s]000\b|\b1(?:[.,]|<dot>)000\.(?=[A-ZÀ-Þ])|(?:do|sa|hasta|até|maximaal|kích hoạt)\s+1(?:[.,]|<dot>)000(?=\.)|"
    r"Plus\s*,\s*Pro\s*,?\s*(?:and|e|y|et|und|i|și|و)?\s*Ultra|"
    r"card (?:is |will be )?charged|charged (?:only )?(?:when|after|once)|Karte wird .*belastet|χρεώνεται|"
    r"belastet, wenn|belastet, sofern|terhelés csak a próbaidőszak|bankkártyádat a regisztrációkor rögzítjük|"
    r"ካርታዎ የሚከፈለው|ຜູກບັດ|ຕັດເງິນ|කාඩ්පතෙන් මුදල් අය|liên kết thẻ để kích hoạt|"
    r"antes de que termine la prueba|before the trial ends|"
    r"trial ends|prueba gratuita de tres|essai gratuit de trois|"
    r"(?:siku|hari|ngày|días|dias|jours|giorni|tage|dagen|dager|dagar|päeva|dienas|dienų|dana|dni|zile|nap|gün|дней|дні|дни)\s*3\b|3\s*siku\b",
    re.I,
)
SENTENCE = re.compile(r"[^.!?。։।።။]+[.!?。։।።။]?\s*")

def clean_stale(text: str, lang: str) -> str:
    if not STALE.search(text):
        return text
    free = FREE.get(lang, FREE["en"])
    protected = re.sub(r"(\d)\.(\d)", r"\1<dot>\2", text)
    already_free = free in text or "Free to start, no card" in text
    parts = SENTENCE.findall(protected)
    if len(parts) == 1 and STALE.search(parts[0]):
        m = STALE.search(parts[0])
        head = parts[0][:m.start()].rstrip(" ,;:—-")
        trial = list(re.finditer(r"trial|prueba|essai|تجربة|ทดลอง|សាកល្បង|ሙከራ|परीक्षण|পরীক্ষা|آزمائش|آزمایشی|туршилт|საცდელი|փորձ|ሙከራ|ທົດລອງ|අත්හදා|परीक्षण|probni|proef|prób|próba|koe|trial", head, re.I))
        if trial and trial[-1].start() > 20:
            head = head[:trial[-1].start()].rstrip(" ,;:—-")
        if len(head) > 40:
            return (head + ". " + free).replace("<dot>", ".") if not already_free else (head + ".").replace("<dot>", ".")
    out, inserted = [], False
    for part in parts:
        if STALE.search(part):
            if not inserted and not already_free:
                out.append(free + " ")
                inserted = True
            continue
        out.append(part)
    cleaned = re.sub(r"\s{2,}", " ", "".join(out)).strip().replace("<dot>", ".")
    return cleaned or free

# --- Phrase substitutions: (pattern, replacement), applied in order ---
def _cap(repl, m):
    s = m.group(0)
    if s[:1].isupper() and repl[:1].islower():
        return repl[:1].upper() + repl[1:]
    return repl

PHRASES = [
 (r"համակարգիչ\w*", "աշխատանքային տարածք"),
 (r"облачният компютър|облачен компютър|облачния компютър", "облачно работно пространство"),
 (r"компјутер во облак|cloud компјутер", "cloud работен простор"),
 (r"хмарн\w+ комп'ютер\w*", "хмарний робочий простір"),
 (r"\bcomputer cloud (?:isolato|dedicato|dedicati|personale|autonomo)\b", "spazio di lavoro cloud"),
 (r"\bcomputer cloud\b(?=\s+(?:ed|e|che|per|con)\b)", "spazio di lavoro cloud"),
 (r"\bcomputer cloud\b(?=\s*(?:24/7$|24/7\.|$))", "spazio di lavoro cloud"),
 (r"\bcomputer cloud (?:izolat|securizat)\b", "spațiu de lucru cloud"),
 (r"\bcomputer cloud\b(?=\s*24/7,)", "spațiu de lucru cloud"),
 (r"propriul său computer cloud\b", "propriul său spațiu de lucru cloud"),
 (r"proprio computer cloud\b", "proprio spazio di lavoro cloud"),
 (r"កុំព្យូទ័រលើពពក|កុំព្យូទ័រពពក", "កន្លែងធ្វើការលើពពក"),
 (r"ម៉ាស៊ីនមេពពក", "កន្លែងធ្វើការលើពពក"),
 (r"កម្មវិធីជាង ១,០០០\+?", "កម្មវិធីដែលអ្នកភ្ជាប់ដោយការអនុម័តរបស់អ្នក"),
 (r"\bsamtaler via stemme-agenter\b", "samtaler med stemme i appen"),
 (r"\b(?:isolated |secure |cloud |full |integrated )?(?:cloud )?sandbox(?: environment)?\b", "cloud workspace"),
 (r"\bsandboxed,?\s+(?:isolated\s+)?cloud workspace\b", "cloud workspace"),
 (r"\bcoding agent sandbox\b", "coding agent workspace"),
 (r"\btest and host applications\b", "build and test applications"),
 (r"\bmás de (?:90|95|100|120) idiomas\b", "muchos idiomas"),
 (r"\b(?:90|95|100|120)\+? (?:languages|langues|lingue|Sprachen)\b", "many languages"),
 # Scandinavian/Dutch/Finnish first so en/de patterns do not leak in
 (r"\bover 1\.000 apps\b", "de apps, du forbinder"),
 (r"\bcloud-computer\b(?=\s*(?:,|\.|$|der|som))", "cloud-arbejdsområde"),
 (r"\bStemme- og opkaldsagenter\b", "Stemme i appen"),
 (r"\bcomputer cloud isolato\b", "spazio di lavoro cloud isolato"),
 (r"\bcomputer cloud 24/7$", "spazio di lavoro cloud 24/7"),
 (r"\bpropriul computer cloud\b", "propriul spațiu de lucru cloud"),
 (r"\bcomputer cloud securizat\b", "spațiu de lucru cloud securizat"),
 (r"\bcomputer cloud izolat\b", "spațiu de lucru cloud izolat"),
 (r"ভার্চুয়াল ক্লাউড পরিবেশ\w*", "ক্লাউড ওয়ার্কস্পেস"),
 (r"Cloud පරිසරය\w*", "Cloud වැඩබිම"),
 (r"1,000\+?\s*应用", "您连接的应用"),
 (r"\bKomputer ini\b", "Ruang kerja ini"),
 # English: per-bot computer -> workspace per conversation/task
 (r"\b(?:each|every)\s+(?:ceyo\s+)?(?:bot|agent)s?\s+(?:runs|operates|works|functions|is running|is hosted)\s+(?:on|in|inside|within)\s+its\s+own\s+(?:(?:dedicated|isolated|secure|sandboxed|virtual|private|autonomous|24/7|round-the-clock)[\s,]+)*(?:cloud\s+)?(?:virtual\s+)?(?:cloud\s+)?(?:computer|machine|environment|virtual machine|container)\b",
  "each conversation and task runs in its own cloud workspace"),
 (r"\b(?:each|every)\s+(?:ceyo\s+)?(?:bot|agent)s?\s+(?:has|gets|receives|is given|is equipped with)\s+(?:its\s+own\s+|an?\s+)?(?:(?:dedicated|isolated|secure|sandboxed|virtual|private|autonomous|24/7|round-the-clock)[\s,]+)*(?:cloud\s+)?(?:virtual\s+)?(?:cloud\s+)?(?:computer|machine|environment|virtual machine)\b",
  "each conversation and task gets its own cloud workspace"),
 (r"\bits own\s+(?:(?:dedicated|isolated|secure|sandboxed|virtual|private|autonomous|24/7|round-the-clock)[\s,]+)*(?:cloud\s+)?(?:virtual\s+)?(?:cloud\s+)?(?:computer|machine|environment|virtual machine|container)\b",
  "a cloud workspace for each conversation and task"),
 (r"\btheir own\s+(?:dedicated\s*,?\s*)?(?:isolated\s*,?\s*)?(?:secure\s*,?\s*)?(?:cloud\s+)?(?:computers|machines|environments|virtual machines|containers)\b",
  "cloud workspaces for each conversation and task"),
 (r"\b(?:dedicated|isolated|private|persistent|autonomous|secure|independent|personal|virtual|sandboxed|own|24/7|round-the-clock)[\s,-]+(?:cloud\s+)?(?:computers|machines|servers|environments|containers|systems)\b",
  "cloud workspaces"),
 (r"\b(?:dedicated|isolated|private|persistent|autonomous|secure|independent|personal|virtual|sandboxed|own|24/7|round-the-clock)[\s,-]+(?:cloud\s+)?(?:computer|machine|server|environment|container|system|infrastructure|terminal)\b",
  "cloud workspace"),
 (r"\bcloud\s+(?:computers|machines|servers|environments|containers|systems)\b", "cloud workspaces"),
 (r"\bcloud\s+(?:computer|machine|server|environment|container|shell|terminal)\b", "cloud workspace"),
 (r"\bvirtual\s+(?:computers|machines|environments)\b", "cloud workspaces"),
 (r"\bvirtual\s+(?:computer|machine|environment)\b", "cloud workspace"),
 (r"\b(?:isolated|sandboxed|secure)\s+(?:environment|container|terminal|computer|machine)\b", "cloud workspace"),
 (r"\bcoding sandbox\b", "cloud workspace"),
 (r"\bdedicated compute\b", "cloud workspace"),
 (r"\bdedicated cloud\b", "cloud"),
 (r"\bprivate cloud\b", "cloud"),
 (r"\b(?:spin up|launch|activate)\s+(an?\s+|your\s+|its\s+|the\s+)?cloud workspace\b", r"open \1cloud workspace"),
 # French
 (r"\bson propre ordinateur\s+(?:cloud|virtuel isolé dans le cloud|virtuel|distant)(?:\s+(?:isolé|autonome|dédié|sécurisé|distant))*",
  "un espace de travail cloud pour chaque conversation et tâche"),
 (r"\bsa propre machine virtuelle hébergée dans le cloud\b", "un espace de travail cloud pour chaque conversation et tâche"),
 (r"\bordinateurs cloud(?:\s+(?:isolés|autonomes|dédiés))*\b", "espaces de travail cloud"),
 (r"\bordinateur cloud(?:\s+(?:et\s+)?(?:isolé|autonome|dédié|sécurisé|distant))*\b", "espace de travail cloud"),
 (r"\bordinateur virtuel(?:\s+isolé)?\b", "espace de travail cloud"),
 (r"\bordinateur distant\b", "espace de travail cloud"),
 (r"\bmachine cloud\b", "espace de travail cloud"),
 (r"\bsa propre machine virtuelle(?:\s+(?:isolée|autonome|dédiée|sécurisée))*(?:\s+dans le cloud)?\b", "un espace de travail cloud pour chaque conversation et tâche"),
 (r"\bmachine virtuelle(?:\s+(?:isolée|autonome|dédiée|indépendante|sécurisée))*(?:\s+dans le cloud)?\b", "espace de travail cloud"),
 (r"\bserveurs cloud dédiés\b", "espaces de travail cloud"),
 (r"\benvironnement\s+(?:cloud|virtuel isolé|virtuel|sandbox sécurisé|sandbox)(?:\s+(?:dédié|sécurisé|isolé))*\b", "espace de travail cloud"),
 # Spanish
 (r"\bsu propia computadora\s+(?:aislada\s+)?en la nube\b", "un espacio de trabajo en la nube para cada conversación y tarea"),
 (r"\bsu propio ordenador cloud(?:\s+aislado)?\b", "un espacio de trabajo en la nube para cada conversación y tarea"),
 (r"\bcomputadoras\s+(?:virtuales independientes|en la nube|cloud|aisladas|dedicadas|autónomas|propias en la nube)(?:\s+(?:aisladas|dedicadas|autónomas))*\b", "espacios de trabajo en la nube"),
 (r"\bcomputadora\s+(?:en la nube|cloud|virtual|aislada|remota)(?:\s+(?:aislada|dedicada|autónoma|independiente))*\b", "espacio de trabajo en la nube"),
 (r"\bordenador cloud(?:\s+aislado)?\b", "espacio de trabajo en la nube"),
 (r"\bmáquina\s+(?:virtual dedicada|virtual en la nube|virtual|en la nube independiente|en la nube)\b", "espacio de trabajo en la nube"),
 (r"\bservidor\s+(?:cloud|en la nube|virtual aislado|dedicado)\b", "espacio de trabajo en la nube"),
 (r"\bservidores dedicados\b", "espacios de trabajo en la nube"),
 (r"\bentornos aislados\b", "espacios de trabajo en la nube"),
 (r"\bentorno\s+(?:aislado|virtual|en la nube|de codificación|Linux en la nube)\b", "espacio de trabajo en la nube"),
 (r"\bsu propia nube dedicada\b", "un espacio de trabajo en la nube para cada conversación y tarea"),
 (r"\bnube dedicada\b", "espacio de trabajo en la nube"),
 # Portuguese
 (r"\bcomputadores\s+(?:na nuvem|em nuvem|isolados na nuvem|dedicados na nuvem|autônomos na nuvem|autónomos na nuvem)\b", "espaços de trabalho na nuvem"),
 (r"\bcomputador\s+(?:na nuvem|em nuvem|isolado na nuvem|dedicado na nuvem|individual na nuvem)(?:\s+(?:isolado|dedicado|autônomo|autónomo))*\b", "espaço de trabalho na nuvem"),
 (r"\bmáquina\s+(?:em nuvem isolada|em nuvem|dedicada na nuvem)\b", "espaço de trabalho na nuvem"),
 (r"\bservidores\s+(?:dedicados|remotos independentes)\b", "espaços de trabalho na nuvem"),
 (r"\bambiente\s+(?:virtual isolado|isolado na nuvem|seguro na nuvem|seguro em nuvem|de nuvem|de código)\b", "espaço de trabalho na nuvem"),
 (r"\bterminal seguro\b", "espaço de trabalho na nuvem"),
 # German (preposition+case first)
 (r"\b(?:auf|in)\s+(?:einem\s+|einen\s+)?(?:isolierten\s+|eigenen\s+|autarken\s+|dedizierten\s+)*(?:Cloud-Computer|Cloud-Rechner)n?\b",
  "in einem Cloud-Arbeitsbereich für jede Unterhaltung und Aufgabe"),
 (r"\bCloud-Computern\b|\bCloud-Rechnern\b", "Cloud-Arbeitsbereichen"),
 (r"\bCloud-Computer\b|\bCloud-Rechner\b", "Cloud-Arbeitsbereich"),
 (r"\b(?:isolierte|dedizierte|eigene)\s+Cloud-Umgebung\b", "Cloud-Arbeitsbereich"),
 (r"\bCloud-Umgebung\b", "Cloud-Arbeitsbereich"),
 (r"\s*\bmit dedizierten Ressourcen\b", ""),
 # Dutch / Italian
 (r"\bcloudcomputers\b", "cloudwerkruimten"),
 (r"\bcloudcomputer\b", "cloudwerkruimte"),
 (r"\bcontainer cloud sicuro\b", "spazio di lavoro cloud"),
 # Arabic
 (r"حواسيبهم السحابية(?:\s+(?:المنعزلة|المستقلة|المعزولة))?", "مساحات عمل سحابية"),
 (r"حواسيب سحابية(?:\s+(?:مستقلة|معزولة|منعزلة|خاصة|ذكية))*", "مساحات عمل سحابية"),
 (r"حواسيب الوكلاء", "مساحات عمل سحابية"),
 (r"بيئة حاسوب سحابي معزولة وخاصة به", "مساحة عمل سحابية لكل محادثة ومهمة"),
 (r"حاسوبه السحابي(?:\s+و?(?:المستقل|المعزول|المنعزل|المخصص|الخاص|الخاص به))*", "مساحة العمل السحابية"),
 (r"حاسوبك السحابي(?:\s+(?:المستقل|المعزول|المنعزل))?", "مساحة عملك السحابية"),
 (r"الحاسوب السحابي(?:\s+(?:المستقل|المعزول|المنعزل|الخاص بالوكيل|المخصص))*", "مساحة العمل السحابية"),
 (r"حاسوباً سحابياً(?:\s+و?(?:مستقلاً|معزولاً|منعزلاً|مخصصاً|خاصاً به|منعزلاً تماماً))*", "مساحة عمل سحابية"),
 (r"حاسوب سحابي(?:\s+و?(?:مستقل|معزول|منعزل|مخصص|خاص|خاصاً به|منعزلاً تماماً|مستقلاً))*", "مساحة عمل سحابية"),
 (r"بيئة سحابية معزولة", "مساحة عمل سحابية"),
 (r"خادمه السحابي", "مساحة العمل السحابية"),
 (r"تخصيص الحاسوب", "إعداد مساحة العمل"),
 (r"آلاف التطبيقات", "التطبيقات التي تربطها بموافقتك"),
 # Russian (case-aware)
 (r"на\s+(?:\w+ом\s+){0,2}облачном компьютере", "в облачном рабочем пространстве для каждой беседы и задачи"),
 (r"в\s+изолированном облачном компьютере", "в облачном рабочем пространстве"),
 (r"на\s+собственном изолированном компьютере в облаке", "в облачном рабочем пространстве для каждой беседы и задачи"),
 (r"изолированных облачных компьютерах", "облачных рабочих пространствах"),
 (r"изолированными облачными компьютерами", "облачными рабочими пространствами"),
 (r"облачных компьютерах", "облачных рабочих пространствах"),
 (r"облачными компьютерами", "облачными рабочими пространствами"),
 (r"облачному компьютеру", "облачному рабочему пространству"),
 (r"облачным компьютером", "облачным рабочим пространством"),
 (r"(?:изолированный\s+|выделенный\s+)?облачный компьютер", "облачное рабочее пространство"),
 (r"в\s+(?:изолированной\s+)?виртуальной машине", "в облачном рабочем пространстве"),
 (r"виртуальная машина", "облачное рабочее пространство"),
 (r"виртуальном компьютере", "облачном рабочем пространстве"),
 (r"в\s+(?:изолированной\s+)?облачной среде", "в облачном рабочем пространстве"),
 (r"облачная среда", "облачное рабочее пространство"),
 (r"на\s+(?:автономном\s+|своем\s+|своём\s+)?облачном сервере", "в облачном рабочем пространстве"),
 (r"облачных серверах", "облачных рабочих пространствах"),
 (r"облачная машина", "облачное рабочее пространство"),
 (r"на удаленной машине", "в облачном рабочем пространстве"),
 (r"более тысячи рабочих интеграций", "приложения, которые вы подключаете"),
 # Other languages: cloud-computer noun -> workspace noun
 (r"kompjuterë të izoluar në cloud", "hapësira pune në cloud"),
 (r"kompjuterin e tij të izoluar në cloud", "hapësirën e punës në cloud për çdo bisedë dhe detyrë"),
 (r"kompjuter(?:in)?\s+(?:i izoluar në cloud|të pavarur në cloud|në cloud|e cloud-it)", "hapësirë pune në cloud"),
 (r"kompjuteri në cloud", "hapësira e punës në cloud"),
 (r"mjedis virtual të izoluar", "hapësirë pune në cloud"),
 (r"ամպային համակարգիչներով", "ամպային աշխատանքային տարածքներով"),
 (r"ամպային(?:\s+վիրտուալ)?\s+համակարգիչը?", "ամպային աշխատանքային տարածքը"),
 (r"bulud kompüterində", "bulud iş sahəsində"),
 (r"bulud kompüteri", "bulud iş sahəsi"),
 (r"bulud maşını", "bulud iş sahəsi"),
 (r"облачен компютър", "облачно работно пространство"),
 (r"ক্লাউড কম্পিউটারে", "ক্লাউড ওয়ার্কস্পেসে"),
 (r"ক্লাউড কম্পিউটার", "ক্লাউড ওয়ার্কস্পেস"),
 (r"s vlastním cloudovým počítačem", "s cloudovým pracovním prostorem pro každou konverzaci a úkol"),
 (r"na vlastním virtuálním počítači", "v cloudovém pracovním prostoru pro každou konverzaci a úkol"),
 (r"samostatný virtuální počítač v cloudu", "cloudový pracovní prostor pro každou konverzaci a úkol"),
 (r"cloudový(?:m)?\s+počítač(?:em)?", "cloudový pracovní prostor"),
 (r"cloudovém prostředí", "cloudovém pracovním prostoru"),
 (r"skycomputer(?:en)?", "cloud-arbejdsområde"),
 (r"cloud-computer", "cloud-arbejdsområde"),
 (r"pilvearvutites", "pilve tööruumides"),
 (r"pilvearvutis", "pilve tööruumis"),
 (r"pilvearvuti", "pilve tööruum"),
 (r"virtuaalarvutis", "pilve tööruumis"),
 (r"virtuaalse arvuti pilves", "pilve tööruumi"),
 (r"کامپیوتر ابری(?:\s+(?:اختصاصی|مستقل))?", "فضای کاری ابری"),
 (r"رایانه ابری(?:\s+(?:اختصاصی|مستقل))?", "فضای کاری ابری"),
 (r"محیط ابری تفکیک‌شده", "فضای کاری ابری"),
 (r"pilvitietokoneessaan", "pilvityötilassaan"),
 (r"pilvitietokoneensa", "pilvityötilansa"),
 (r"pilvitietokoneessa", "pilvityötilassa"),
 (r"pilvitietokoneen", "pilvityötilan"),
 (r"pilvitietokone", "pilvityötila"),
 (r"υπολογιστή cloud", "χώρο εργασίας cloud"),
 (r"cloud υπολογιστή", "χώρο εργασίας cloud"),
 (r"cloud υπολογιστής", "χώρος εργασίας cloud"),
 (r"απομονωμένο υπολογιστή", "χώρο εργασίας cloud"),
 (r"απομονωμένος cloud υπολογιστής", "χώρος εργασίας cloud"),
 (r"εικονικό περιβάλλον cloud", "χώρο εργασίας cloud"),
 (r"felhő-számítógépet", "felhő-munkaterületet"),
 (r"felhő-számítógépén", "felhő-munkaterületén"),
 (r"felhő-számítógépen", "felhő-munkaterületen"),
 (r"felhő-számítógép", "felhő-munkaterület"),
 (r"komputer cloud", "ruang kerja cloud"),
 (r"ribuan aplikasi(?:\s+kerja harian|\s+produktivitas)?", "aplikasi yang Anda hubungkan"),
 (r"gervigreindartölvur", "gervigreindarþjónar"),
 (r"skýtölvurnar", "skýjavinnusvæðin"),
 (r"skýtölvunum", "skýjavinnusvæðunum"),
 (r"skýtölvu", "skýjavinnusvæði"),
 (r"skýtölva", "skýjavinnusvæði"),
 (r"skýjaumhverfi", "skýjavinnusvæði"),
 (r"専用クラウドPC", "会話とタスクごとのクラウドワークスペース"),
 (r"クラウドPC", "クラウドワークスペース"),
 (r"専用クラウド環境", "会話とタスクごとのクラウドワークスペース"),
 (r"専用クラウド", "会話とタスクごとのクラウドワークスペース"),
 (r"ღრუბლოვან კომპიუტერში", "ღრუბლოვან სამუშაო სივრცეში"),
 (r"ღრუბლოვან კომპიუტერს", "ღრუბლოვან სამუშაო სივრცეს"),
 (r"ღრუბლოვანი კომპიუტერი", "ღრუბლოვანი სამუშაო სივრცე"),
 (r"ვირტუალურ კომპიუტერს ღრუბელში", "ღრუბლოვან სამუშაო სივრცეს"),
 (r"ღრუბლოვან გარემოში", "ღრუბლოვან სამუშაო სივრცეში"),
 (r"샌드박스 클라우드 컴퓨터 환경", "클라우드 워크스페이스"),
 (r"클라우드 컴퓨터", "클라우드 워크스페이스"),
 (r"가상 컴퓨터", "클라우드 워크스페이스"),
 (r"debesies kompiuteryje", "debesies darbo erdvėje"),
 (r"debesies kompiuteris", "debesies darbo erdvė"),
 (r"mākoņdatorā", "mākoņa darba telpā"),
 (r"mākoņdators", "mākoņa darba telpa"),
 (r"mākoņa datoru", "mākoņa darba telpu"),
 (r"mākoņa datorā", "mākoņa darba telpā"),
 (r"cloud компјутер", "cloud работен простор"),
 (r"үүлэн компьютертэй", "үүлэн ажлын орон зайтай"),
 (r"үүлэн компьютер дээр", "үүлэн ажлын орон зайд"),
 (r"үүлэн компьютер", "үүлэн ажлын орон зай"),
 (r"үүлэн орчинд", "үүлэн ажлын орон зайд"),
 (r"komputer awan", "ruang kerja awan"),
 (r"skydatamaskiner", "skyarbeidsområder"),
 (r"skydatamaskinen", "skyarbeidsområdet"),
 (r"skydatamaskin", "skyarbeidsområde"),
 (r"nettskymiljø", "skyarbeidsområde"),
 (r"skymiljøer", "skyarbeidsområder"),
 (r"komputerem w chmurze", "przestrzenią roboczą w chmurze"),
 (r"komputerze chmurowym", "przestrzeni roboczej w chmurze"),
 (r"komputer w chmurze", "przestrzeń robocza w chmurze"),
 (r"maszynie wirtualnej", "przestrzeni roboczej w chmurze"),
 (r"komputer Ceyo", "przestrzeń robocza Ceyo"),
 (r"cloudovom počítači", "cloudovom pracovnom priestore"),
 (r"cloudový počítač", "cloudový pracovný priestor"),
 (r"izolovanom počítači", "cloudovom pracovnom priestore"),
 (r"virtuálne prostredie", "cloudový pracovný priestor"),
 (r"računalnik v oblaku", "oblačni delovni prostor"),
 (r"kombuyuutar gooni ah oo ku yaal daruurta \(cloud computer\)", "goob shaqo oo daruur ah wada-hadal iyo hawl kasta"),
 (r"molndatorn", "molnarbetsytan"),
 (r"molndatorer", "molnarbetsytor"),
 (r"molndator", "molnarbetsyta"),
 (r"egna isolerade datorer", "molnarbetsytor för varje samtal och uppgift"),
 (r"kompyuta yake ya wingu", "eneo la kazi la wingu kwa kila mazungumzo na kazi"),
 (r"kompyuta binafsi ya wingu", "eneo la kazi la wingu kwa kila mazungumzo na kazi"),
 (r"kompyuta ya wingu", "eneo la kazi la wingu"),
 (r"สภาพแวดล้อมคลาวด์คอมพิวเตอร์", "พื้นที่ทำงานบนคลาวด์"),
 (r"คอมพิวเตอร์คลาวด์", "พื้นที่ทำงานบนคลาวด์"),
 (r"เซิร์ฟเวอร์คลาวด์", "พื้นที่ทำงานบนคลาวด์"),
 (r"bulut bilgisayarında", "bulut çalışma alanında"),
 (r"bulut bilgisayarda", "bulut çalışma alanında"),
 (r"bulut bilgisayarı", "bulut çalışma alanı"),
 (r"bulut bilgisayar", "bulut çalışma alanı"),
 (r"хмарним комп'ютером", "хмарним робочим простором"),
 (r"хмарний комп'ютер", "хмарний робочий простір"),
 (r"віртуальний комп'ютер", "хмарний робочий простір"),
 (r"کلاؤڈ کمپیوٹر", "کلاؤڈ ورک اسپیس"),
 (r"bulutli kompyuteriga", "bulut ish maydoniga"),
 (r"bulutli kompyuterida", "bulut ish maydonida"),
 (r"bulutli kompyuterda", "bulut ish maydonida"),
 (r"bulutli kompyuter", "bulut ish maydoni"),
 (r"môi trường máy tính đám mây", "không gian làm việc đám mây"),
 (r"máy tính đám mây", "không gian làm việc đám mây"),
 (r"独立云端电脑", "为每次对话和任务提供的云端工作区"),
 (r"云端电脑", "云端工作区"),
 (r"獨立雲端電腦", "為每次對話和任務提供的雲端工作區"),
 (r"雲端電腦", "雲端工作區"),
 (r"上千款", "您连接的"),
 (r"上千", "您连接的"),
 (r"क्लाउड कंप्यूटर", "क्लाउड वर्कस्पेस"),
 (r"क्लाउड कम्प्युटर", "क्लाउड कार्यक्षेत्र"),
 (r"የክላውድ ኮምፒውተር", "የክላውድ የስራ ቦታ"),
 (r"በክላውድ ኮምፒውተር", "በክላውድ የስራ ቦታ"),
 (r"ຄອມພິວເຕີຄລາວ", "ພື້ນທີ່ເຮັດວຽກຄລາວ"),
 (r"persekitaran komputer awan", "ruang kerja awan"),
]
PHRASE_RES = [(re.compile(p, re.I), r) for p, r in PHRASES]

# 1,000+ apps: specific honest replacements, then generic quantifier removal.
NUM = r"1[.,\s']?000"
APPS_PHRASES = [
 (r"\b(?:over|more than)\s+" + NUM + r"\+?\s+(?:popular\s+)?(?:business\s+|everyday\s+|workplace\s+|cloud\s+|modern\s+|supported\s+|available\s+)?(?:apps|applications|tools|services|platforms|integrations)\b",
  "the apps you connect"),
 (r"\b" + NUM + r"\+\s+(?:app\s+)?(?:integrations|connectors|connections)\b", "app connections with your approval"),
 (r"\b" + NUM + r"\+\s+(?:business\s+|workplace\s+|productivity\s+|modern\s+)?(?:apps|applications|tools|services|platforms)\b",
  "the apps you connect"),
 (r"\bà plus de 1\s?000\s+(?:applications|outils|logiciels|intégrations)(?:\s+(?!comme\b)[a-zàâéèêîôûç-]+)?\b",
  "aux applications que vous connectez"),
 (r"\bplus de 1\s?000\s+(?:applications|outils|logiciels|intégrations|applis)(?:\s+(?!comme\b)[a-zàâéèêîôûç-]+)?\b",
  "les applications que vous connectez"),
 (r"\bmás de " + NUM + r"\s+(?:aplicaciones|apps|herramientas|plataformas|servicios|integraciones)(?:\s+(?!como\b|con\b)[a-záéíóúñ]+)?\b",
  "las aplicaciones que conectes"),
 (r"\bmais de " + NUM + r"\s+(?:aplicações|aplicativos|apps|ferramentas|serviços|integrações)(?:\s+(?!como\b|com\b)[a-záéíóúâêôãõç]+)?\b",
  "as aplicações que ligar"),
 (r"بأكثر من " + NUM + r"\s+(?:تطبيق|أداة|تكامل|منصة)(?:\s+\S+)?", "بالتطبيقات التي تربطها بموافقتك"),
 (r"أكثر من " + NUM + r"\s+(?:تطبيق|أداة|تكامل|منصة)", "التطبيقات التي تربطها بموافقتك"),
 (r"\bmit über " + NUM + r"\s+(?:Anwendungen|Apps|Tools)\b", "mit den Anwendungen, die Sie verbinden"),
 (r"\büber " + NUM + r"\s+(?:Anwendungen|Apps|Tools|Business-Apps)\b", "die Anwendungen, die Sie verbinden"),
 (r"с более чем " + NUM + r"\s+(?:приложений|интеграций|сервисов|доступных интеграций)", "с приложениями, которые вы подключаете"),
 (r"более чем " + NUM + r"\s+(?:приложений|интеграций|сервисов)", "приложения, которые вы подключаете"),
 (r"свыше " + NUM + r"\s+(?:интеграций|приложений)", "интеграции с приложениями, которые вы подключаете"),
 (r"с " + NUM + r"\+?\s+(?:сервисами|приложениями)", "с приложениями, которые вы подключаете"),
 (r"بیش از ۱۰۰۰\s+(?:اپلیکیشن|برنامه|ابزار)(?:\s+\S+)?", "برنامه‌هایی که با تأیید شما وصل می‌شوند"),
 (r"১,০০০\+\s*অ্যাপ", "আপনার অনুমোদনে সংযুক্ত অ্যাপ"),
 (r"১,০০০\+\s*প্ল্যাটফর্ম", "আপনার অনুমোদনে সংযুক্ত অ্যাপ"),
 (r"१,००० भन्दा बढी एप्स", "तपाईंको स्वीकृतिमा जोडिएका एप"),
 (r"१,०००\+\s*एप्स", "तपाईंको स्वीकृतिमा जोडिएका एप"),
 (r"超过\s*" + NUM + r"\s*款(?:主流软件|工具|应用)?", "您批准连接的应用"),
 (r"超過\s*" + NUM + r"\s*款(?:工具|應用)?", "您批准連接的應用"),
 (r"" + NUM + r"\s*款(?:应用|應用|工具)", "您批准连接的应用"),
 (r"" + NUM + r"개 이상의\s*(?:업무\s*)?(?:애플리케이션|앱|도구|소프트웨어)", "승인 후 연결하는 앱"),
 (r"" + NUM + r"개 이상\s*(?:업무 앱|앱|도구)", "승인 후 연결하는 앱"),
 (r"" + NUM + r"以上の\s*(?:アプリ|外部ツール|ツール)", "承認して連携するアプリ"),
 (r"1,000 से अधिक\s*(?:लोकप्रिय एप्लिकेशन्स|कनेक्टेड ऐप्स|ऐप्स)", "आपकी स्वीकृति से जुड़े ऐप"),
 (r"1,000 से ज़्यादा\s*ऐप्स", "आपकी स्वीकृति से जुड़े ऐप"),
 (r"1,000 سے زائد\s*(?:مقبول\s+)?(?:ایپس|پلیٹ فارمز)", "آپ کی منظوری سے جڑی ایپس"),
 (r"กว่า\s*" + NUM + r"\+?\s*(?:แอปพลิเคชัน|แอป|รายการ)", "แอปที่คุณเชื่อมต่อด้วยการอนุมัติ"),
 (r"hơn\s*" + NUM + r"\s*(?:ứng dụng)", "ứng dụng bạn kết nối với sự chấp thuận"),
 (r"1,000කට වැඩි\s*(?:ප්‍රමාණයක්|යෙදුම්)?", "ඔබේ අනුමැතියෙන් සම්බන්ධ යෙදුම්"),
 (r"zaidi ya programu\s*" + NUM, "programu unazounganisha kwa idhini yako"),
 (r"mifumo zaidi ya\s*" + NUM, "programu unazounganisha kwa idhini yako"),
 (r"in ka badan\s*" + NUM + r"\s*barnaamij", "barnaamijyada aad oggolaanshahaaga ku xirto"),
 (r"" + NUM + r"-dən çox\s*(?:tətbiqlə|tətbiq|biznes tətbiqini)", "təsdiqinizlə qoşduğunuz tətbiqlər"),
 (r"" + NUM + r" dan ortiq\s*(?:ilovalar|servislar|ilovalarga)", "tasdig'ingiz bilan ulagan ilovalar"),
 (r"" + NUM + r"'den fazla\s*(?:uygulamayı|uygulama|popüler araçla)", "onayınızla bağladığınız uygulamalar"),
]
APPS_RES = [(re.compile(p, re.I), r) for p, r in APPS_PHRASES]
# Generic quantifier removal for remaining languages: "over/more than 1,000 X"
# -> "X", "1,000+ X" -> "X". The noun stays, the invented count goes.
GENERIC_1000 = [
 re.compile(r"\b(?:over|more than|mbi|më shumë se|preko|više od|peste|ponad|přes|více než|viac ako|meer dan|"
            r"enam kui|daugiau nei|vairāk nekā|yfir|över|mer enn|yli|több mint|понад|більше|свыше|более|"
            r"повеќе од|več kot|hơn|lebih dari|lebih daripada|zaidi ya|oltre|über|plus de|más de|mais de|"
            r"més de|més que|oltre a|virš|virs|nad|iznad|lebih|ավելի քան|более чем|πάνω από|viac než|viac ako)\s+" + NUM + r"\+?\s+", re.I),
 re.compile(r"\b" + NUM + r"\+\s*", re.I),
 re.compile(r"\+1[.,\s']?000\s+", re.I),
 re.compile(r"\b1000\+\s*", re.I),
 re.compile(r"۱۰۰۰\+?\s*", re.I),
 re.compile(r"১,০০০\+\s*", re.I),
 re.compile(r"१,०००\+\s*", re.I),
 re.compile(r"១,០០០\+?\s*", re.I),
 re.compile(r"\b" + NUM + r"\+?\s+(?=(?:aplikasi|aplikacije|aplikacij|aplikací|aplikasjoner|aplikasyon|"
            r"rakendus|äppi|sovellus|alkalmazás|ứng dụng|แอป|アプリ|应用|앱|ऐप|ایپ|অ্যাপ|"
            r"programų|programa|lietotn|aplicații|aplicaţii|instrumente|tools|apps|aplicaciones)\b)", re.I),
]

# --- Wallet / phone-video call claims ---
WALLET = re.compile(
 r"крипто портфейл\w*|крипто паричник\w*|портфейл|паричник|"
 r"billetera nativa|cryptographic wallet|المحافظ المالية|krypto-lommebok\w*|innebygd\w* krypto|"
 r"\bcrypto(?:currency)?\s+wallet|\bbuilt-in\s+(?:crypto\s+)?wallet|\bintegrated\s+(?:crypto\s+)?wallet|"
 r"\bnative\s+(?:crypto\s+)?wallet|\bweb3[-\s]wallets?\b|\bkrypto[-\s]?wallet\b|\bcrypto[-\s]wallet\b|"
 r"portefeuille\s+(?:crypto|cryptographique)|billetera\s+(?:cripto|criptográfica|de criptomonedas|de criptoactivos)|"
 r"carteira\s+(?:cripto|criptográfica|de criptomoedas|de criptoativos)|"
 r"кошел|محفظة|محافظ\s+(?:التشفير|العملات|مالية)|المحفظة|کیف\s*پول|کیف‌پول|"
 r"加密钱包|加密貨幣錢包|加密錢包|內建錢包|内置加密钱包|내장\s*(?:암호화폐\s*)?지갑|암호화폐\s*지갑|"
 r"πορτοφολ|πορτοφόλ|portofel|novčanik|denarnic|peňažen|peněženk|pinigin|"
 r"\bkriptovalūtu maks\b|\bdompet kripto\b|\bkripto hamyon\b|pul kisəsi|"
 r"դրամապանակ|საფულ|กระเป๋าเงินคริปโต|ví crypto|portofolin e integruar|portofoli kripto|"
 r"kriptopeněžence|криптогаманець|krypto-wallet|ingebouwde crypto-wallet|"
 r"wallet crypto|wallet cripto|carteira cripto|billetera cripto|کرپٹو والیٹ|والیٹ",
 re.I)
CALL = re.compile(
 r"ហៅទូរស័ព្ទ|ទូរស័ព្ទទៅអតិថិជន|ភ្នាក់ងារសំឡេង AI|"
 r"stemme-agenter|stemmeagent\w*|röstagenter|ääniagent\w*|"
 r"\bphone[-\s]calls?\b|\bvideo[-\s]calls?\b|\bvoice[-\s]calls?\b|\bphone[-\s]call agents?\b|"
 r"\bvoice agents?\b|\bcall agents?\b|\bphone agents?\b|\bvoice and video\b|\bvideo capabilities\b|"
 r"\b(?:handle|make|makes|making|receive|receives|answer|answers|conduct|conducts|join|joins)\s+"
 r"(?:\w+\s+){0,2}?(?:phone\s+|video\s+|voice\s+|outbound\s+|inbound\s+)?calls?\b|"
 r"\boutbound calls?\b|\binbound calls?\b|\bphone inquiries\b|\bphone outreach\b|\btelefonía\b|"
 r"llamadas\s+(?:de voz|telefónicas|de teléfono|internacionales|automatizadas)|videollamadas|"
 r"agente telefónico|agentes telefónicos|agentes de voz|llamadas y|atender llamadas|hacer y recibir llamadas|"
 r"appels\s+(?:vocaux|vidéo|téléphoniques|audio)|appel\s+(?:vocal|vidéo|téléphonique)|"
 r"passer des appels|gèrent des appels téléphoniques|gestion d'appels entrants|"
 r"مكالمات\s+(?:صوتية|هاتفية|مرئية|متابعة|ذكية|مؤتمتة|مجدولة|آلية|تيليجرام)|مكالمة\s+(?:صوتية|هاتفية|مرئية)|"
 r"المكالمات\s+(?:الصوتية|الهاتفية|المرئية)|إجراء المكالمات|وكيل المكالمات|وكيل الاتصالات|الاتصالات الهاتفية|"
 r"اجتماعات مرئية|مكالمات عبر تيليجرام|مكالمات تيليجرام|"
 r"chamadas\s+(?:de voz|telefónicas)|ligações\s+(?:de voz|telefónicas)|"
 r"\bAnrufe\b|\bAnruf\b|Video-Call-Agenten|Sprach- und Video-Call|"
 r"chiamate\s+(?:vocali|telefoniche|automatizzate)|звонк|дзвінк|"
 r"φωνητικές κλήσεις|κλήσεις|hívás|poziv|glasovni pozivi|video poziva|"
 r"语音通话|視訊通話|跨國通話|通话功能|音声通話|ビデオ通話|통화|전화 에이전트|음성·영상 통화|"
 r"वॉइस और वीडियो कॉल|वॉइस कॉल|वीडियो कॉल|ভয়েস কল|وائس کال|صوتی کالز|شیڈول کالز|"
 r"تماس‌های تلفنی|تماس‌های صوتی|تماس‌های تصویری|جلسات و تماس‌های تلفنی|"
 r"puhelu|äänipuhelu|videopuhelu|röstsamtal|stemme- og opkaldsagenter|opkald|"
 r"samtale-agenter|rutinesamtaler|thirrje|telefonata|video-thirrje|agjentët me zë dhe video|"
 r"zəng agenti|səsli zəng|panggilan suara|panggilan video|asisten telepon|"
 r"simu za moja kwa moja|kupiga simu|wakala wa simu|mawasiliano ya simu|wito wa sauti|"
 r"apeluri\s+(?:vocale|telefonice|operaționale)|\bhovory\b|\bhovorov\b|hlasové hovory|video hovory|"
 r"balss zvanu|balss zvanus|\bzvani\b|telefonski klici|odhodne klice|"
 r"զանգ|տեսազանգ|"
 r"cuộc gọi|gọi điện|การโทร|phone-call agent|"
 r"ဖုန်းခေါ်ဆိုမှု|දුරකථන ඇමතුම|"
 r"voice-capable phone agents|voice call agents|phone-call automation|"
 r"llamadas de voz integradas|telefonía integrada",
 re.I)
# Legitimate mentions that must survive (checked before CALL/WALLET).
KEEP = re.compile(
 r"appels d'offres|earnings calls|لو كنت في مكالمة|Crypto Valley|"
 r"المحافظات|maksab|maksaa|izmēģinājum|analyse de portefeuille|"
 r"Krüptoportfelli|portfolio|portfelja|portfelio|portfólio",
 re.I)

CLAUSE_TAIL = re.compile(
 r"(?:,\s*|\s+)(?:and|&|et|y|e|und|en|i|și|و|إلى جانب|بالإضافة إلى|además de|en plus de|ainsi que|"
 r"as well as|alongside|also|plus|zudem|außerdem|daarnaast|inoltre|oltre a|og|och|"
 r"di samping|di samping itu|hamçinin|həmçinin|a posjeduje i|uz mogućnost|"
 r"та також|також|а также|кроме того|en plus|y además|e ainda|e também|，甚至|，并|，还|、また)\s*"
 r"[^.,;!?]{0,80}?(?:wallet|portefeuille crypto|billetera|carteira|محفظة|المحفظة|کیف پول|кошел|"
 r"钱包|錢包|지갑|πορτοφολ|πορτοφόλ|portofel|novčanik|denarnic|peňažen|pinigin|dompet|hamyon|"
 r"դրամապանակ|საფულ|กระเป๋าเงินคริปโต|ví crypto|lommebok\w*|billetera nativa|cryptographic wallet|المحافظ المالية|phone calls?|video calls?|voice calls?|"
 r"llamadas de voz|videollamadas|appels vocaux|appels vidéo|مكالمات صوتية|مكالمات هاتفية|"
 r"chamadas de voz|chiamate vocali|звонк|poziv|κλήσ|通话|通話|통화|कॉल|puhelu|samtal|opkald|"
 r"thirrje|zəng|panggilan suara|apeluri vocale|hovory|zvan|klici|զանգ|cuộc gọi|والیٹ)"
 r"[^.,;!?]*",
 re.I)

MIDDLE_CLAUSE = re.compile(
 r",\s*[^,.;!?]{0,70}?(?:voice calls?|phone calls?|video calls?|wallet|portefeuille crypto|"
 r"billetera[^,]*|carteira[^,]*|محفظة[^,،]*|llamadas de voz|videollamadas|appels vocaux|"
 r"chamadas de voz|chiamate vocali|звонк\w*|poziv\w*|κλήσ\w*|通话|통화|puhelu\w*|samtal|"
 r"thirrje\w*|panggilan suara|apeluri vocale|hovory|zvani|cuộc gọi)"
 r"[^,.;!?]*?(?=,\s*(?:and|et|y|e|und|en|i|și)\b)",
 re.I)

def apply_phrases(text: str) -> str:
    for rx, repl in PHRASE_RES:
        text = rx.sub(lambda m, r=repl: _cap(m.expand(r) if "\\" in r else r, m), text)
    for rx, repl in APPS_RES:
        text = rx.sub(lambda m, r=repl: _cap(r, m), text)
    for rx in GENERIC_1000:
        text = rx.sub("", text)
    for rx, repl in POST_RES:
        text = rx.sub(repl, text)
    return text

POST = [
 (r"\b(sa|ma|ta) espace de travail cloud\b", lambda m: {"sa": "son", "ma": "mon", "ta": "ton"}[m.group(1)] + " espace de travail cloud"),
 (r"\bde un espace de travail cloud\b", "d'un espace de travail cloud"),
 (r"espace de travail cloud sécurisée\b", "espace de travail cloud sécurisé"),
 (r"espace de travail cloud connectée\b", "espace de travail cloud connecté"),
 (r"espace de travail cloud permanente\b", "espace de travail cloud permanent"),
 (r"pour chaque conversation et tâche dans le cloud\b", "pour chaque conversation et tâche"),
 (r"مساحة عمل سحابية يعمل\b", "مساحة عمل سحابية تعمل"),
 (r"يعمل مساحة العمل السحابية", "تعمل مساحة العمل السحابية"),
 (r"كيف يعمل مساحة", "كيف تعمل مساحة"),
 (r"\ba as aplicações\b", "às aplicações"),
 (r"\ba os aplicativos\b", "aos aplicativos"),
 (r"einer (?:vollständig )?isolierten Cloud-Arbeitsbereich\b", "einem Cloud-Arbeitsbereich"),
 (r"einer Cloud-Arbeitsbereich\b", "einem Cloud-Arbeitsbereich"),
 (r"\bcloud cloud workspace\b", "cloud workspace"),
 (r"\ban cloud workspace\b", "a cloud workspace"),
 (r"\buna espacio de trabajo\b", "un espacio de trabajo"),
 (r"\bsu propia espacio de trabajo\b", "un espacio de trabajo en la nube para cada conversación y tarea"),
 (r"espacio de trabajo en la nube que permanece activa\b", "espacio de trabajo en la nube que permanece activo"),
 (r"\bson propre espace de travail cloud\b", "un espace de travail cloud pour chaque conversation et tâche"),
 (r"espace de travail cloud et isolé\b", "espace de travail cloud"),
 (r"مساحة عمل سحابية ومستقلاً", "مساحة عمل سحابية"),
 (r"مساحة العمل السحابية والخاص به والذي يظل يعمل", "مساحة عمل سحابية لكل محادثة ومهمة تعمل"),
 (r"مساحة عمل سحابية خاصاً به ومنعزلاً تماماً يعمل", "مساحة عمل سحابية لكل محادثة ومهمة تعمل"),
 (r"cloud workspace that runs 24/7\b", "cloud workspace, with scheduled routines running around the clock"),
 (r"cloud workspace that runs 24 hours a day, 7 days a week\b", "cloud workspace, with scheduled routines running around the clock"),
 (r"\bcloud workspace 24/7\b", "cloud workspace"),
 (r"\bespace de travail cloud 24/7\b", "espace de travail cloud"),
 (r"\bespace de travail cloud 24h/24\b", "espace de travail cloud"),
 (r"χώρο εργασίας cloud στο cloud\b", "χώρο εργασίας cloud"),
 (r"хмарний робочий простір у хмарі\b", "хмарний робочий простір"),
 (r"及\s+应用", "及您连接的应用"),
 (r"\bde aplicații\b", "aplicații"),
 (r"\bla de instrumente\b", "la instrumente"),
 (r"\bsandboxed,?\s+(?:isolated\s+)?cloud workspaces?\b", "cloud workspace"),
 (r"\bsandboxed,?\s+isolated\b", "isolated"),
 (r"dispose de un espace\b", "dispose d'un espace"),
 (r"(pour chaque conversation et tâche) workspace sécurisé\b", r"\1"),
 (r"strictement isolé\b", "strictement isolés"),
]
POST_RES = [(re.compile(p, re.I), r) for p, r in POST]

def claim_kinds(text: str) -> set:
    kinds = set()
    if WALLET.search(text):
        kinds.add("wallet")
    if CALL.search(text) and not KEEP.search(text):
        kinds.add("call")
    return kinds

def clean_body(text: str, lang: str) -> str:
    orig = text
    text = clean_stale(text, lang)
    text = apply_phrases(text)
    if not claim_kinds(text):
        return orig if text == orig else tidy(text)
    # Drop list-tail clauses carrying the claim; replace core-claim sentences.
    protected = re.sub(r"(\d)\.(\d)", r"\1<dot>\2", text)
    out = []
    for part in SENTENCE.findall(protected):
        s = part.strip()
        if not s:
            continue
        kinds = claim_kinds(s)
        if kinds:
            stripped = MIDDLE_CLAUSE.sub("", s)
            stripped = CLAUSE_TAIL.sub("", stripped).strip(" ,;")
            if stripped and stripped[-1] not in ".!?。։।":
                stripped += "."
            if stripped and not claim_kinds(stripped) and len(stripped) >= 25:
                out.append(stripped)
                continue
            repl = []
            if "call" in kinds:
                repl.append(tpl(lang, 3))
            if "wallet" in kinds:
                repl.append(tpl(lang, 5))
            out.extend(repl)
        else:
            out.append(s)
    return tidy(" ".join(out).replace("<dot>", "."))

def tidy(text: str) -> str:
    text = re.sub(r"\s+([,.;:!?])", r"\1", text)
    text = re.sub(r",\s*,", ",", text)
    text = re.sub(r"\s{2,}", " ", text)
    text = re.sub(r"\(\s*\)", "", text)
    text = re.sub(r"\s+([.!?])", r"\1", text)
    text = re.sub(r"\s+(?:como|en|de|à|et|y|e|and|und|و|مع|في|con|com|para|por|avec|mit)\s*([.!?])", r"\1", text)
    text = re.sub(r"([.!?]\s+)([a-zàâéèêîôûçñ])", lambda m: m.group(1) + m.group(2).upper(), text)
    if text[:1] and text[:1] in "abcdefghijklmnopqrstuvwxyzàâäéèêëîïôöùûüçñáíóú":
        text = text[:1].upper() + text[1:]
    return text.strip(" ,;")

COMPUTER_HINT = re.compile(
 r"កុំព្យូទ័រពពក|កុំព្យូទ័រលើពពក|"
 r"cloud computer|cloudcomputer|ordinateur cloud|computadora en la nube|computador na nuvem|"
 r"cloud-rechner|cloud-computer|حاسوب سحابي|حواسيب سحابية|облачный компьютер|komputer awan|"
 r"kompyuta ya wingu|kompjuter|pilvearvuti|mākoņdator|debesies kompiuter|računalnik v oblaku|"
 r"počítač|tietokone|molndator|skycomputer|skydatamaskin|felhő-számítógép|υπολογιστ|"
 r"bulut bilgisayar|bulutli kompyuter|bulud kompüteri|үүлэн компьютер|云端电脑|雲端電腦|"
 r"클라우드 컴퓨터|クラウドPC|máy tính đám mây|คอมพิวเตอร์คลาวด์|क्लाउड कंप्यूटर|"
 r"ক্লাউড কম্পিউটার|کلاؤڈ کمپیوٹر|کامپیوتر ابری|رایانه ابری|ኮምፒውተር|კომპიუტერ|համակարգիչ|"
 r"комп'ютер|компютър|компјутер|komputer w chmurze|skýtölv|komputer cloud|"
 r"ordenador cloud|computadora|computer cloud|machine virtuelle|kompjuteri në cloud|para cada bot|per bot|"
 r"dedicated (?:cloud )?(?:computer|machine|server|environment)|isolated (?:cloud )?(?:computer|machine|environment)|"
 r"virtual (?:computer|machine)|máquina virtual|machine virtuelle|виртуальная машина|"
 r"entorno aislado|environnement isolé|ambiente isolado|isolated environment|بيئة معزولة|"
 r"cloud workspace|espace de travail cloud|espacio de trabajo en la nube|espaço de trabalho na nuvem|"
 r"مساحة عمل سحابية|облачное рабочее пространство|cloud-arbejdsområde|pilve tööruum|"
 r"cloudový pracovní prostor|cloudový pracovný priestor|oblačni delovni prostor|"
 r"przestrzeń robocza w chmurze|molnarbetsyta|skyarbeidsområde|felhő-munkaterület|"
 r"χώρος εργασίας cloud|bulut çalışma alanı|bulut ish maydoni|үүлэн ажлын орон зай|"
 r"云端工作区|雲端工作區|클라우드 워크스페이스|クラウドワークスペース|không gian làm việc đám mây|"
 r"พื้นที่ทำงานบนคลาวด์|क्लाउड वर्कस्पेस|ক্লাউড ওয়ার্কস্পেস|کلاؤڈ ورک اسپیس|فضای کاری ابری|"
 r"የስራ ቦታ|სამუშაო სივრცე|աշխատանքային տարածք|робочий простір|работно пространство|"
 r"работен простор|hapësirë pune në cloud|bulud iş sahəsi|ruang kerja (?:awan|cloud)|"
 r"skýjavinnusvæði|eneo la kazi la wingu|cloudwerkruimte|spazio di lavoro cloud|"
 r"cloud-arbeitsbereich|pilvityötila|debesies darbo erdvė|mākoņa darba telpa",
 re.I)
APPS_HINT = re.compile(r"1[.,\s']?000|1000\+|۱۰۰۰|১,০০০|१,०००|thousands of apps|ribuan aplikasi|上千|более тысячи|آلاف التطبيقات", re.I)

TITLE_CALL = re.compile(
 r"ហៅទូរស័ព្ទ|ទូរស័ព្ទទៅអតិថិជន|ភ្នាក់ងារសំឡេង AI|"
 r"stemme-agenter|stemmeagent\w*|röstagenter|ääniagent\w*|"
 r"वॉइस और वीडियो कॉल एजेंट्स|वीडियो कॉल एजेंट्स|वॉइस कॉल|"
 r"إجراء المكالمات الصوتية|إجراء مكالمات صوتية|إجراء مكالمات هاتفية|المكالمات الصوتية|المكالمات الهاتفية|"
 r"مكالمات صوتية|مكالمات هاتفية|مكالمات مرئية|وكيل المكالمات الصوتية|"
 r"\bphone[\s-]calls?\b|\bvideo[\s-]calls?\b|\bvoice[\s-]calls?\b|\bphone[\s-]call agents?\b|"
 r"\bvoice agents?\b|\bcall agents?\b|llamadas de voz|llamadas telefónicas|videollamadas|"
 r"appels vocaux|appels vidéo|appel vocal|chamadas de voz|chiamate vocali|"
 r"звонки|видеозвонки|аудиозвонки|glasovni pozivi|video pozivi|φωνητικές κλήσεις|"
 r"语音通话|視訊通話|音声通話|ビデオ通話|음성 통화|영상 통화|वॉइस कॉल|वीडियो कॉल|ভয়েস কল|"
 r"وائس کالز|صوتی کالز|تماس‌های صوتی|تماس‌های تصویری|äänipuhelut|videopuhelut|puhelut|"
 r"röstsamtal|opkald|thirrje me zë|video-thirrje|telefonata|səsli zəng|panggilan suara|"
 r"panggilan video|apeluri vocale|apeluri telefonice|hlasové hovory|video hovory|"
 r"balss zvani|telefonski klici|զանգեր|տեսազանգեր|cuộc gọi thoại|cuộc gọi|"
 r"simu za sauti|wito wa sauti|mawasiliano ya simu", re.I)
TITLE_WALLET = re.compile(
 r"крипто портфейл\w*|крипто паричник\w*|портфейл|паричник|"
 r"billetera nativa|cryptographic wallet|المحافظ المالية|krypto-lommebok\w*|innebygd\w* krypto|"
 r"내장 암호화폐 지갑 자산 관리|내장 암호화폐 지갑|내장 지갑|क्रिप्टो वॉलेट|"
 r"محفظة العملات الرقمية المدمجة|محفظة عملات رقمية مدمجة|محفظة رقمية مدمجة|محفظة كريبتو مدمجة|"
 r"إدارة محافظ العملات الرقمية|المحفظة المشفرة المدمجة|المحفظة المدمجة|محفظة تشفير مدمجة|"
 r"\bbuilt-in crypto wallet\b|\bintegrated crypto wallet\b|\bcrypto wallet\b|"
 r"portefeuille crypto(?: intégré)?|billetera cripto(?: integrada)?|billetera de criptomonedas(?: integrada)?|"
 r"carteira cripto(?: integrada)?|carteira de criptomoedas(?: integrada)?|"
 r"криптокошелек|криптовалютный кошелек|کیف پول کریپتو|کیف پول رمزارز داخلی|"
 r"加密钱包|加密貨幣錢包|암호화폐 지갑|内蔵|πορτοφόλι|portofel crypto|novčanik|denarnica|"
 r"peňaženka|piniginė|dompet kripto|hamyon|դրամապանակ|საფულე|กระเป๋าเงินคริปโต|ví crypto|والیٹ",
 re.I)

def clean_short(text: str, lang: str, is_question: bool, is_highlight: bool = False) -> str:
    """Highlights / titles / questions: honest short phrase, keeping any
    legitimate joined feature (e.g. 'Telegram teams & voice calls')."""
    orig = text
    text = clean_stale(text, lang)
    if text != orig and len(text) < 60:
        return tidy(text)
    if not claim_kinds(text) and not APPS_HINT.search(text) and not any(rx.search(text) for _, rx in UNPROVEN):
        return orig
    parts = re.split(r"\s*&\s*|\s+and\s+|\s+et\s+|\s+y\s+|\s+e\s+|\s+und\s+|\s+i\s+|\s+și\s+", text)
    if len(parts) > 1 and any(claim_kinds(p) or APPS_HINT.search(p) or COMPUTER_HINT.search(p) for p in parts):
        cleaned = [clean_short(p, lang, False, is_highlight) for p in parts]
        cleaned = [c for c in cleaned if not re.fullmatch(r"(?:izoluar|isolated|isolé|aislado|isolado|izolat|izoliran)[^&]{0,30}(?:cloud|24/7)[^&]*", c, re.I)]
        joined = " & ".join(cleaned)
        if not claim_kinds(joined) and not APPS_HINT.search(joined):
            return tidy(joined)
    if is_highlight and APPS_HINT.search(text) and not COMPUTER_HINT.search(text):
        return tpl(lang, 2)
    # Titles/questions: substitute the claim noun, keep the rest of the title.
    if not is_highlight:
        subbed = TITLE_CALL.sub(lambda m: tpl(lang, 4) if m.start() == 0 else tpl(lang, 4)[:1].lower() + tpl(lang, 4)[1:], text)
        subbed = TITLE_WALLET.sub(lambda m: tpl(lang, 6) if m.start() == 0 else tpl(lang, 6)[:1].lower() + tpl(lang, 6)[1:], subbed)
        subbed = apply_phrases(subbed)
        if not claim_kinds(subbed) and not APPS_HINT.search(subbed):
            return orig if subbed == orig else tidy(subbed)
        if APPS_HINT.search(text) and not COMPUTER_HINT.search(text):
            return tpl(lang, 2)
    kinds = claim_kinds(text)
    if "wallet" in kinds and "call" in kinds:
        return tpl(lang, 6) + " · " + tpl(lang, 4)
    if "wallet" in kinds:
        rest = re.sub(r"^.*?(?:wallet|portefeuille crypto|billetera[^,]*|carteira[^,]*|محفظة[^,،]*|المحفظة[^,،]*|کیف پول[^,]*|кошел\w*|钱包|錢包|지갑|πορτοφολ\w*|portofel\w*|novčanik|denarnic\w*|peňažen\w*|pinigin\w*|dompet kripto|hamyon|դրամապանակ\w*|საფულ\w*|กระเป๋าเงินคริปโต|ví crypto|والیٹ)\s*(?:et|and|y|e|und|و|&|·)?\s*", "", text, flags=re.I).strip()
        if rest and len(rest) > 8 and not claim_kinds(rest) and rest.lower() not in text.lower()[:len(rest)]:
            return tpl(lang, 6) + " · " + rest
        return tpl(lang, 6)
    if "call" in kinds:
        if is_question:
            return tpl(lang, 4) + "?"
        return tpl(lang, 4)
    text2 = apply_phrases(text)
    if is_highlight and COMPUTER_HINT.search(orig) and len(text2) < 90:
        if len(orig) < 70 or re.search(r"24/7|24h/24|24 hours|24 ساعة|7/24", orig):
            return tpl(lang, 1)
    if APPS_HINT.search(orig):
        return tpl(lang, 2)
    if is_question and COMPUTER_HINT.search(orig):
        q = tpl(lang, 8)
        return q if q.endswith(("?", "؟", ";")) else q + "?"
    return orig if text2 == orig else tidy(text2)

def clean_field(text: str, lang: str, path: str) -> str:
    if path.startswith("highlights"):
        return clean_short(text, lang, False, True)
    if path.endswith(".t") or path in ("title", "h1", "eyebrow", "accent"):
        return clean_short(text, lang, False)
    if path.endswith(".q"):
        return clean_short(text, lang, True)
    return clean_body(text, lang)

def walk(value, lang, path=""):
    if isinstance(value, str):
        return clean_field(value, lang, path)
    if isinstance(value, list):
        return [walk(v, lang, f"{path}[{i}]") for i, v in enumerate(value)]
    if isinstance(value, dict):
        return {k: (v if k in SKIP else walk(v, lang, f"{path}.{k}" if path else k))
                for k, v in value.items()}
    return value

# --- Verification: no claim pattern may survive (mirrors rawCopy.test.ts) ---
UNPROVEN = [
 ("1000-apps", re.compile(r"1[.,\s']?000\s*\+|(?:over|more than|más de|mais de|plus de|oltre|über|meer dan|"
   r"enam kui|viac ako|více než|peste|preko|više od|ponad|přes|daugiau nei|vairāk nekā|yfir|över|"
   r"mer enn|yli|több mint|понад|більше|свыше|более|повеќе од|več kot|hơn|lebih dari|lebih daripada|"
   r"zaidi ya|mbi|më shumë se|أكثر من|بیش از)\s*1[.,\s']?000|1000\+|۱۰۰۰|১,০০০|१,०००|"
   r"1[.,]000개 이상|1,000以上|超过\s*1,000|超過\s*1,000|1,000\s*款|กว่า\s*1,000|hơn\s*1[.,]000|"
   r"1,000කට වැඩි|1,000 سے زائد|1,000 से अधिक|zaidi ya programu 1,000|in ka badan 1,000|"
   r"1000-dən çox|1000 dan ortiq|1\.000'den fazla|thousands of apps|ribuan aplikasi|上千|"
   r"более тысячи|آلاف التطبيقات|១,០០០", re.I)),
 ("cloud-computer", re.compile(r"cloud computer|computer cloud|cloudcomputer|ordinateur cloud|computadora en la nube|"
   r"computador na nuvem|computador em nuvem|cloud-rechner|cloud-computer|حاسوب سحابي|حواسيب سحابية|"
   r"облачный компьютер|облачном компьютере|облачных компьютерах|komputer awan|kompyuta ya wingu|"
   r"kompjuter\w* (?:i izoluar )?në cloud|pilvearvuti|mākoņdator|debesies kompiuter|"
   r"računalnik v oblaku|cloudový počítač|pilvitietokone|molndator|skycomputer|"
   r"skydatamaskin|felhő-számítógép|cloud υπολογιστ|bulut bilgisayar|bulutli kompyuter|"
   r"bulud kompüteri|үүлэн компьютер|云端电脑|雲端電腦|클라우드 컴퓨터|クラウドPC|máy tính đám mây|"
   r"คอมพิวเตอร์คลาวด์|क्लाउड कंप्यूटर|ক্লাউড কম্পিউটার|کلاؤڈ کمپیوٹر|کامپیوتر ابری|رایانه ابری|កុំព្យូទ័រពពក|កុំព្យូទ័រលើពពក|ម៉ាស៊ីនមេពពក|sandbox|"
   r"ክላውድ ኮምፒውተር|ღრუბლოვანი კომპიუტერი|ღრუბლოვან კომპიუტერში|ամպային համակարգիչ|"
   r"хмарний комп'ютер|облачен компютър|cloud компјутер|komputer w chmurze|skýtölv|komputer cloud|"
   r"dedicated (?:cloud )?(?:computer|machine|server|environment|infrastructure)|"
   r"isolated (?:cloud )?(?:computer|machine|environment|container)|"
   r"virtual (?:computer|machine)|máquina virtual|machine virtuelle|виртуальная машина|"
   r"entorno aislado|environnement isolé|ambiente isolado|isolated environment|بيئة معزولة|"
   r"serveurs cloud dédiés|servidores dedicados|dedicated compute|own cloud computer|"
   r"each bot.{0,40}own|every bot.{0,40}own|pro Bot|per bot|para cada bot|"
   r"専用クラウド|독립 클라우드 컴퓨터|전용 클라우드 컴퓨터", re.I)),
 ("wallet", WALLET),
 ("phone-video-call", CALL),
 ("stale-pricing", STALE),
]

def verify():
    bad = []
    for path in sorted(DATA.glob("*.json")):
        data = json.loads(path.read_text())
        def rec(v, p=""):
            if isinstance(v, str):
                for name, rx in UNPROVEN:
                    if rx.search(v) and not (name == "phone-video-call" and KEEP.search(v)):
                        bad.append(f"{path.name} {p} [{name}] {v!r}")
            elif isinstance(v, list):
                for i, x in enumerate(v):
                    rec(x, f"{p}[{i}]")
            elif isinstance(v, dict):
                for k, x in v.items():
                    if k not in SKIP:
                        rec(x, f"{p}.{k}" if p else k)
        rec(data)
    return bad

def main():
    changed_files = 0
    for path in sorted(DATA.glob("*.json")):
        raw = path.read_text()
        data = json.loads(raw)
        cleaned = walk(data, data.get("lang", "en"))
        out = json.dumps(cleaned, ensure_ascii=False) + "\n"
        if out != raw:
            path.write_text(out)
            changed_files += 1
    bad = verify()
    print(f"cleaned {changed_files} country files; unproven-claim leftovers: {len(bad)}")
    for b in bad[:80]:
        print(" ", b)
    if bad:
        raise SystemExit(1)

if __name__ == "__main__":
    main()

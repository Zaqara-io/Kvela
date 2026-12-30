// v23: раздел «Техника»: товары Zoommer, Alta, DNS, Kontakt, EE и iSpace. Живёт в объекте '__tech__' (см. index.js).
// Сайты обходим медленно (одна страница раз в 3 секунды) и только там, где разрешает их robots.txt. Если магазин отвечает отказом, не обходим, а ждём.
const TUA = 'Mozilla/5.0 (compatible; price-index/1.0)';
const DAY = 864e5, STEP = 3000, DNS_CITY = '7b747964-a013-11f0-95fe-bc2411149721';
export const SHOP = { z: 'Zoommer', a: 'Alta', d: 'DNS', k: 'Kontakt', e: 'EE', i: 'iSpace' };
const CITY_KA = { 'თბილისი': 'Тбилиси', 'ქუთაისი': 'Кутаиси', 'ბათუმი': 'Батуми', 'რუსთავი': 'Рустави', 'გორი': 'Гори', 'ზუგდიდი': 'Зугдиди', 'ფოთი': 'Поти', 'თელავი': 'Телави', 'ახალციხე': 'Ахалцихе', 'ბორჯომი': 'Боржоми', 'ზესტაფონი': 'Зестафони', 'მარნეული': 'Марнеули', 'მცხეთა': 'Мцхета', 'ოზურგეთი': 'Озургети', 'სამტრედია': 'Самтредиа', 'სენაკი': 'Сенаки', 'ქობულეთი': 'Кобулети', 'წყალტუბო': 'Цхалтубо', 'ჭიათურა': 'Чиатура', 'ხაშური': 'Хашури' };
const cityRu = c => { c = String(c || '').trim(); return CITY_KA[c] || c || 'Тбилиси'; };
const dec = t => String(t || '').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const num = t => { const m = String(t == null ? '' : t).replace(/(\d)[\s\u00a0]+(?=\d)/g, '$1').replace(',', '.').match(/\d+(?:\.\d+)?/); return m ? +m[0] : 0; };

// ---------- категории ----------
export const GROUPS = [['phones', 'Телефоны'], ['tabs', 'Планшеты'], ['watch', 'Часы'], ['audio', 'Наушники и звук'], ['tv', 'ТВ и мониторы'], ['laptop', 'Ноутбуки'], ['pc', 'Компьютеры'], ['game', 'Игры'], ['photo', 'Фото и видео'], ['big', 'Крупная техника'], ['kitchen', 'Кухня'], ['climate', 'Климат'], ['clean', 'Уборка и глажка'], ['beauty', 'Красота и здоровье'], ['smart', 'Умный дом'], ['auto', 'Авто и транспорт'], ['tools', 'Инструменты'], ['acc', 'Аксессуары'], ['other', 'Разное']];
const GI = Object.fromEntries(GROUPS.map((g, i) => [g[0], i]));
const RULES = [
  ['smart', /умн(ые|ый|ое|ая|ого)|smart home|chkviani-(kamera|sensor|chamrtvel|ganateb|sakhl|saket)|kontroli-da|системы безопасности|ip.?камер|мониторинг|аналоговые камеры|doorbell|датчик/],
  ['auto', /автомо|автомагн|manqanis|для шин|электросам|электровел|велотранс|scooter|skuteri|eleqtro-transport|видео.?регистр|video-registr|панель приборов|пуско|прикуривател|коаксиальн/],
  ['beauty', /фен(ы|$|-)(?!.*строит)|для волос|стрижк|стайлер|эпилятор|электробритв|брить|зубн|ирригатор|массаж|весы напольн|уход за собой|триммеры$|tavis-movla|tsversapars|trimeri|tmis-|epilatori|jagris|masazh|kanis-movla|sarbeni/],
  ['clean', /пылесос|утюг|парогенер|отпарив|глади|мойщик|скребк|катышк|уход за домом|mtversasrut|mreckhavi|(^|\/| )uto(s-|$|\/)|ortqlit|mopi|shushis|sakhlis-da-ezos/],
  ['climate', /кондиционер|обогрев|конвектор|вентиляторы$|увлажн|осушит|очистители воздуха|мойки воздуха|охладители воздуха|воздухоочист|теплов|газовые котл|klimatur|kondicion|gamatbob|ventilat|haeris/],
  ['big', /холодильн|морозил|стиральн|сушильн|посудомоеч|(^| )варочн|духов|вытяж|плиты|водонагрев|macivari|sareckhi|sashrobi|gazqura|chasashen|gamtsovi/],
  ['kitchen', /кофе|чай|блендер|миксер|мультивар|хлебопеч|тостер|гриль|грили|аэрогр|мясоруб|соковыж|микроволн|мини-печ|мультипеч|кухон|посуд|сковород|кастрюл|фритюр|пароварк|вафельн|попкорн|яйцевар|термос|термопот|терк|ломтерез|картофелем|измельчит|льдоген|ледоген|вспенив|ковши|казан|сита|ножеточ|выпечк|френч|шашлычн|пищев|кувшин|проточн|осмос|весы кух|для овощей|электроч|для воды|свч|пмм|samzareul|mikrotalgh|aerogrili|khorcsakep|chaidani|yavis|(^|\/)yava|miqser|tosteri|grili|tvensatsur|tsvensatsur|tafeb|qvab|danebi|shenakhva|sisuftave|makrateli|slaiser|blender/],
  ['game', /игр|gaming|геймпад|playstation|xbox|nintendo|консол|рул(и|ей|ев)|авиасим|системы vr|geiming|satamasho/],
  ['acc', /аксессуар|чехл|защитн|стекл|пленк|держател|кабел|зарядн|адаптер|переходник|стилус|сумк|рюкзак|подставк|кронштейн|креплени|наклейк|ремеш|удлинит|сетевые фильтр|разветв|батаре|аккумулятор(ы|ов) (холода|для)|портативные аккум|монопод|селфи|розет|карты памяти|флэш|usb flash|кард-рид|чистящ|салфет|органайз|коврик|стойк|пульт|экраны|aqsesuar|qeisi|ekranis|damten|damcavi|kabeleb|sakidi|samagri|stilusi|chanta|sadgami|selfis|barati|flesh|denis-|batareeb|stabilizatori|servisebi|smart-satvale/],
  ['watch', /часы|часов|smart-saat|chkviani-saati|браслет/],
  ['tabs', /планшет(?!ы \/ xp)|^tabi|sabavshvo-tabi/],
  ['photo', /фото|видеокам|экшн|камер|дрон|штатив|объектив|кольцевые|kamer|droni|teleskop|binokl|mikroskop|obieqtiv|foto-da/],
  ['audio', /наушник|гарнитур|buds|колонк|саундбар|аудио|акустич|проигрыват|микрофон|dj |радиосист|спикерф|yursasmen|dinamik|saundbar|firsakrav|mikrofon|audio/],
  ['tv', /телевизор|тв$|монитор|проектор|медиаплеер|антенн|televizor|monitor|proeqtor|tv-box/],
  ['laptop', /ноутбук|noutbuq|leptop/],
  ['phones', /смартфон|мобильн.{0,4} телефон|сотов|проводные телефоны|mobiluri-telefoneb|samsung-galaxy|iphone/],
  ['tools', /дрел|шурупов|отверт|перфорат|гайков|строит|дальномер|мультиметр|клещи|кусачк|плоскогуб|круглогуб|пассатиж|струбцин|заточн|гравиров|саморез|инструмент|топор|ножовк|линейк|штангенц|термощуп|триммеры|леска|фонар|baghis|алмазн|лепестк|ножи$|ножницы по/],
  ['pc', /компьют|звуковые карты|периферии|процессор|материнск|видеокарт|оператив|накопит|диск|корпус|блоки питания|кулер|охлажден|термо|клавиат|мыш|веб-кам|роутер|wi-fi|сетев|коммут|poe|патч|витая|принтер|мфу|сканер|картридж|тонер|чернил|бумаг|ламинир|моноблок|платы|ибп|бесперебой|докуп|док-стан|графическ|^it|kompiuter|pc-|procesori|klaviatur|mausi|qselu|routeri|svichi|printeri|skaneri|kartrij|bechdva|sistemuri|paneluri|kvebis|ram|ssd|терминал|рамки|носител|bluetooth|3d/]
];
export function groupOf(...cats) { for (let c of cats) { c = String(c || '').toLowerCase(); if (!c) continue; for (const [g, re] of RULES) if (re.test(c)) return GI[g]; } return GI.other; }

// ---------- Kontakt и EE: категории записаны латиницей по-разному («saretskhi», «sareckhi»), приводим к одному виду ----------
const lat = s => String(s || '').toLowerCase().replace(/ts/g, 'c').replace(/kh/g, 'h').replace(/ph/g, 'f').replace(/gh/g, 'g').replace(/[qy]/g, 'k');
const LAT = [ // [что в адресе, категория ('' не берём), русские слова для поиска]
  [/aveji|divan|savardzeli-c33|kavis-magida|televizoris-magida|konsoli-c|karada|benchi|pufi|^magida-c|^skami|desau|sasadilo|^sacoli|matrasi|komodi|^tumbo-|sagarderobe|makiazhis|gare-(?!mkari)|shezlong|balish|shirma|sanati-|halicha|^samzareulo-c|samrechao|abazana|sabani|pledi|pirsahoci-c|sufra|nigabi|katis|dzaglis|satamasho-?ebi|satamashoebi|lego|cansacmlis-aks|tansacmlis-aks|shadrevan|sakvebis-dispens|grumingis|fartdeli|tansacmeli|sakancelario/, ''],
  [/autleti|onlain-ekskluz/, ''],
  [/smart-saatis|saatis-aks|planshetis|planshetebis-|mobiluris|ekranis-dam|damteni|damtene|kabel(?!iani)|sadgur|adapter|stilusi|klaviaturiani|keisi|keiseb|airtag|power-bank|kursasmenis-(aks|kei|sad)|chanta|chantebi|chemodani|elementi|elementebi|utskveti-kvebis|ucveti-kvebis|uckveti|sadgam|gadamkvan|gamanacil|mausis-dafa|maus-?pad|sakidi|charcho/, 'acc', 'аксессуар'],
  [/kamera|binokl|durbind|teleskop|foto|dron|shtativ|linzeb|gopro|dji-osmo|insta360|stabilizat|video-da/, 'photo', 'камера фото'],
  [/geiming-(noutb)|gaming-leptop/, 'laptop', 'ноутбук игровой'],
  [/monitor/, 'tv', 'монитор'],
  [/geiming|gaming|satamasho|joistik|fleisteish|plaistation|playstation|ps-disk|ps5|xbox|ikboks|ikbok|ikksboks|iksboks|ikbo|nintendo|nitro-blaze/, 'game', 'игровой'],
  [/^sabavshvo-kvadro/, 'auto', 'детский транспорт'],
  [/dzidza|satumbo|satsveli|sacveli|sterilizat|bavshv|chvilis|botlis-gam|aspirator|inhalat|masazh|tonometr|termometr|tmis|epilat|cversapars|trimer|jagris|irigat|frchhil|^kanis|sascor|kosmetik|tavis-movl|sakrechebi|savarchel/, 'beauty', 'уход красота'],
  [/smart-saat|saatebi/, 'watch', 'часы'],
  [/robot.*mtversasrut/, 'clean', 'пылесос робот'],
  [/mtversasrut|kimcmend|ortkl?it|ortklit|shushis-sac|sacmend|auzis/, 'clean', 'пылесос уборка'],
  [/uto|sautov|ksovil/, 'clean', 'утюг'],
  [/kondici|rekomendirebuli-fart|tipi\/(inv|on)/, 'climate', 'кондиционер'],
  [/ventilat/, 'climate', 'вентилятор'],
  [/gamatbob|gatbob|gamachel|gamachelebel/, 'climate', 'обогреватель водонагреватель'],
  [/haeris|tenis-amo|pirsahocis/, 'climate', 'воздух увлажнитель очиститель'],
  [/chanteb/, 'acc', 'сумка'],
  [/kursasmen|headfone|earfone|buds/, 'audio', 'наушники'],
  [/dinamik|saundbar|spiker|audio|kinoteatr/, 'audio', 'колонка звук'],
  [/mikro(f|ph)on/, 'audio', 'микрофон'],
  [/televizor|tv-bok/, 'tv', 'телевизор'],
  [/proektor/, 'tv', 'проектор'],
  [/noutbuk|leptopebi|leptopis/, 'laptop', 'ноутбук'],
  [/planshet|tabebi/, 'tabs', 'планшет'],
  [/mobiluri|gilakiani|racia/, 'phones', 'телефон смартфон'],
  [/skuter|velosiped|transport|kvadrocikl|mankanis-aks|gps/, 'auto', 'транспорт'],
  [/chkviani|usafrthoeb|smart-satvale|camrtvel/, 'smart', 'умный дом'],
  [/churchlis/, 'big', 'посудомоечная'],
  [/maciv|sakinul/, 'big', 'холодильник'],
  [/^hilis-/, 'kitchen', 'сушилка фруктов'],
  [/sashrob(?!eb).*c50|sareck?hi-mank|sareckhi|sarechi|sarechis-mank/, 'big', 'стиральная'],
  [/sashrobi-mank|sashrobi-c50|sashrobi$/, 'big', 'сушильная'],
  [/gamcov/, 'big', 'вытяжка'],
  [/gazkur|chasashen/, 'big', 'плита варочная духовка'],
  [/baltk|baltak|balah|fotleb|herhi|elektroherh|gazon|cochali|gobis|cnevit|baghis|bagis/, 'tools', 'инструмент сад'],
  [/kavis|kafsul/, 'kitchen', 'кофе кофемашина'],
  [/chaidan/, 'kitchen', 'чайник'],
  [/mikrotal/, 'kitchen', 'микроволновка'],
  [/aero|blender|choper|chofer|mikser|kombain|multi|ortklsah|kverch|gumel|popkorn|sendvich|vafl|gril|purti|puris|dehidrat|slaiser|toster|cvensac|slash|nakin|kinul|rdzis|horc|vakuum|sashrob|dispenser|tafa|tafeb|tafis|kvab|chikeb|dana|daneb|dafeb|kovz|satlel|konteiner|doki|filtr|botl|gvinis|termo|samzareul|churchel|sachrel|makinis/, 'kitchen', 'кухня'],
  [/mausi|mauseb/, 'pc', 'мышь'],
  [/klaviatur|seteb/, 'pc', 'клавиатура'],
  [/printer|kartrij|kagald/, 'pc', 'принтер'],
  [/router|wi-?fi|ksel/, 'pc', 'роутер'],
  [/kompiuter|disk|mehsier|usb|vebkam|web|plc|kuler/, 'pc', 'компьютер']
];
export function latCat(slug) { const s = lat(slug), tail = s.split('/').pop(); for (const t of tail === s ? [s] : [tail, s]) for (const [re, g, w] of LAT) if (re.test(t)) return g ? { g: GI[g], w: w + ' ' + String(slug).split('/').pop().replace(/-c\d+[a-z]?$/, '').replace(/-/g, ' ') } : null; return /^(teknikis|cifruli|kosmetika|)$/.test(tail) ? null : { g: GI.other, w: String(slug).split('/').pop().replace(/-/g, ' ') }; }

// ---------- поиск: ka, ru, en приводим к одному виду ----------
const KA = { 'ა': 'a', 'ბ': 'b', 'გ': 'g', 'დ': 'd', 'ე': 'e', 'ვ': 'v', 'ზ': 'z', 'თ': 't', 'ი': 'i', 'კ': 'k', 'ლ': 'l', 'მ': 'm', 'ნ': 'n', 'ო': 'o', 'პ': 'p', 'ჟ': 'zh', 'რ': 'r', 'ს': 's', 'ტ': 't', 'უ': 'u', 'ფ': 'f', 'ქ': 'k', 'ღ': 'gh', 'ყ': 'y', 'შ': 'sh', 'ჩ': 'ch', 'ც': 'c', 'ძ': 'dz', 'წ': 'ts', 'ჭ': 'ch', 'ხ': 'h', 'ჯ': 'j', 'ჰ': 'h' };
const RU = { 'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g', 'д': 'd', 'е': 'e', 'ё': 'e', 'ж': 'zh', 'з': 'z', 'и': 'i', 'й': 'i', 'к': 'k', 'л': 'l', 'м': 'm', 'н': 'n', 'о': 'o', 'п': 'p', 'р': 'r', 'с': 's', 'т': 't', 'у': 'u', 'ф': 'f', 'х': 'h', 'ц': 'c', 'ч': 'ch', 'ш': 'sh', 'щ': 'sh', 'ъ': '', 'ы': 'i', 'ь': '', 'э': 'e', 'ю': 'iu', 'я': 'ia' };
export function fold(t) {
  t = String(t || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, ''); // й распадается на и, это нам и нужно
  let s = ''; for (const c of t) s += KA[c] !== undefined ? KA[c] : RU[c] !== undefined ? RU[c] : c;
  return s.replace(/kh/g, 'h').replace(/ph/g, 'f').replace(/ck/g, 'k').replace(/q/g, 'k').replace(/\btw\b/g, 't_w').replace(/w/g, 'v').replace(/x/g, 'ks').replace(/y/g, 'i').replace(/c(?!h)/g, 'k').replace(/([a-z])\1+/g, '$1');
}
export const words = t => fold(String(t || '').replace(/(\d)[.,](\d)/g, '$1p$2')).split(/[^a-z0-9_]+/).filter(Boolean);
const skel = w => w.replace(/ch|sh|zh/g, 's').replace(/[aeiouhj]/g, '').replace(/z/g, 's').replace(/(.)\1+/g, '$1');
// слова одного смысла; перед двоеточием категория, которую ищут чаще всего
const SYN = `phones:iphone айфон აიფონი აიფონ ифон ipone iphon
phones:galaxy галакси გალაქსი гелакси
phones:телефон смартфон phone smartphone мобильный მობილური ტელეფონი სმარტფონი mobiluri telefonebi телефоны смартфоны
:apple эппл эпл епл აფლი ეფლი აპლი апл
:samsung самсунг სამსუნგი самсунк
:xiaomi сяоми ксиаоми ქსიაომი შაომი шаоми сиоми ხიაომი mi
:redmi редми რედმი
:poco поко პოკო
:honor хонор ჰონორი онор
:huawei хуавей ჰუავეი хуавэй
:google гугл გუგლი
:pixel пиксель პიქსელი
:oneplus ванплюс уанплюс ვანპლუსი
:nothing насинг ნასინგი
:motorola моторола მოტოროლა
:sony сони სონი
:philips филипс ფილიპსი
:bosch бош ბოში
:beko беко ბეკო
:haier хайер ჰაიერი
:hisense хайсенс ჰაისენსი
:midea мидеа მიდეა
:lg элджи ელჯი
:electrolux электролюкс ელექტროლუქსი
:whirlpool вирпул ვირპული
:braun браун ბრაუნი
:delonghi делонги დელონგი
:tefal тефаль ტეფალი
:dyson дайсон დაისონი
:jbl джибиэль ჯიბიელი джбл
:marshall маршалл მარშალი маршал
:bose боуз ბოუზი
:lenovo леново ლენოვო
:asus асус ასუსი
:acer асер эйсер ეისერი
:hp эйчпи hewlett
:dell делл დელი
:msi мси
:logitech логитек ლოჯიტეკი лоджитек
:canon кэнон ქენონი
:nikon никон ნიკონი
:dji диджиай დიჯეი
:gopro гопро გოუპრო
:garmin гармин გარმინი
:amazfit амазфит ამაზფიტი
:toshiba тошиба ტოშიბა
:panasonic панасоник პანასონიკი
:remington ремингтон რემინგტონი
:gorenje горенье გორენიე горение
:indesit индезит ინდეზიტი
tabs:ipad айпад აიპადი ипад
audio:airpods аирподс эирподс эйрподс аирподсы აირპოდსი эйрподсы airpod
laptop:macbook макбук მაკბუკი мак
pc:imac аймак აიმაკი
watch:watch часы ვოჩი вотч საათი saatebi saati
audio:наушники headphones earphones headset гарнитура ყურსასმენი yursasmenebi yursasmeni earbuds buds
audio:колонка speaker динамик დინამიკი колонки დინამიკები dinamiki
audio:саундбар soundbar საუნდბარი saundbari
tv:телевизор tv тв televizor ტელევიზორი televizori телек телевизоры television
tv:монитор monitor მონიტორი monitori мониторы
tv:проектор projector პროექტორი proeqtori
laptop:ноутбук laptop notebook ლეპტოპი ნოუთბუქი ноут noutbuqi лэптоп ноутбуки
tabs:планшет tablet tab ტაბლეტი პლანშეტი tabi планшеты
pc:компьютер computer კომპიუტერი kompiuteri пк pc
pc:видеокарта gpu ვიდეობარათი videocard видеокарты
pc:процессор cpu processor პროცესორი procesori
pc:клавиатура keyboard კლავიატურა klaviatura
pc:мышь mouse მაუსი mausi мышка мыши
pc:принтер printer პრინტერი printeri мфу
pc:роутер router როუტერი routeri
pc:ssd ссд накопитель
game:playstation плейстейшен плейстейшн პლეისთეიშენი ps5 пс5 сонька
game:xbox иксбокс ექსბოქსი хбокс
game:nintendo нинтендо ნინტენდო
game:джойстик геймпад controller ჯოისტიკი gamepad dualsense контроллер
game:игра game თამაში игры tamashebi games
photo:камера camera კამერა kamera фотоаппарат ფოტოაპარატი
photo:дрон drone დრონი droni квадрокоптер
big:холодильник fridge refrigerator მაცივარი macivari холодильники
big:стиральная стиралка washing washer სარეცხი sareckhi
big:посудомоечная посудомойка dishwasher ჭურჭლის churchlis посудомоечные
big:сушильная сушилка dryer საშრობი sashrobi
big:духовка духовой oven ღუმელი ghumeli духовые
big:морозильник морозилка freezer საყინულე морозильные
big:плита stove გაზქურა gazqura плиты
big:вытяжка hood გამწოვი gamtsovi вытяжки
kitchen:микроволновка микроволновая microwave მიკროტალღური mikrotalghuri микроволновые свч
kitchen:чайник kettle ჩაიდანი chaidani электрочайник
kitchen:кофемашина кофеварка coffee espresso ყავის ყავა yavis кофе
kitchen:блендер blender ბლენდერი blenderi
kitchen:миксер mixer მიქსერი miqseri
kitchen:мясорубка grinder ხორცსაკეპი khorcsakepi
kitchen:тостер toaster ტოსტერი tosteri
kitchen:аэрогриль airfryer აეროგრილი aerogrili fryer фритюрница
kitchen:соковыжималка juicer წვენსაწური tsvensatsuri
kitchen:мультиварка multicooker მულტისახარში
clean:пылесос vacuum მტვერსასრუტი mtversasruti пылесосы
clean:робот robot რობოტი roboti
clean:утюг iron უთო uto утюги
clean:отпариватель steamer
climate:кондиционер conditioner კონდიციონერი kondicioneri сплит
climate:обогреватель heater გამათბობელი gamatbobeli обогреватели
climate:вентилятор fan ვენტილატორი ventilatori
climate:увлажнитель humidifier დამატენიანებელი damatenianebeli
beauty:фен dryer ფენი feni
beauty:бритва shaver წვერსაპარსი tsversaparsi электробритва
beauty:триммер trimmer ტრიმერი trimeri
beauty:щетка toothbrush ჯაგრისი jagrisi
beauty:весы scale სასწორი sastsori
beauty:эпилятор epilator ეპილატორი epilatori
auto:самокат scooter სკუტერი skuteri
smart:лампа lamp bulb ნათურა лампочка
acc:чехол case cover ქეისი qeisi чехлы ჩეხოლი бампер
acc:зарядка зарядное charger დამტენი damteni зарядник зарядные
acc:кабель cable კაბელი kabeli провод шнур
acc:повербанк powerbank ფაუერბანკი портативный
acc:стекло glass შუშა защитное пленка
acc:magsafe магсейф მაგსეიფი magesafe
acc:ремешок strap band სამაჯური браслет
:про pro პრო
:макс max მაქსი
:ультра ultra ულტრა
:плюс plus პლუსი
:мини mini მინი
:эйр air აირ ეარი
:черный black შავი
:белый white თეთრი
:синий blue ლურჯი голубой
:красный red წითელი
:зеленый green მწვანე
:серый gray grey ნაცრისფერი
:розовый pink ვარდისფერი
:золотой gold ოქროსფერი`.split('\n').map(l => { const i = l.indexOf(':'); return { g: i ? GI[l.slice(0, i)] : -1, w: [...new Set(l.slice(i + 1).split(' ').map(x => words(x).join('')))] }; });
const LAY = 'qwertyuiop[]asdfghjkl;\'zxcvbnm,.', LAYR = 'йцукенгшщзхъфывапролджэячсмитьбю';
const relay = q => [...q.toLowerCase()].map(c => { const i = LAY.indexOf(c); return i < 0 ? c : LAYR[i]; }).join('');
function dist(a, b, max) { // расстояние с перестановкой соседних букв, с ранним выходом
  if (Math.abs(a.length - b.length) > max) return 9;
  let p2, p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const c = [i]; let lo = i;
    for (let j = 1; j <= b.length; j++) {
      let v = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1);
      c.push(v); if (v < lo) lo = v;
    }
    if (lo > max) return 9; p2 = p; p = c;
  }
  return p[b.length];
}
const maxD = n => n < 4 ? 0 : n < 8 ? 1 : 2;

export class Index { // строки: {k,n,p,o,i,u,g,b,c}
  constructor(rows) {
    this.rows = rows; this.v = new Map(); this.memo = new Map();
    rows.forEach((r, i) => {
      const name = new Set(words(r.n)), cat = new Set(words(r.c));
      name.forEach(w => { const l = this.v.get(w); if (l) l.push(i * 2); else this.v.set(w, [i * 2]); });
      cat.forEach(w => { if (name.has(w)) return; const l = this.v.get(w); if (l) l.push(i * 2 + 1); else this.v.set(w, [i * 2 + 1]); });
    });
    this.keys = [...this.v.keys()].sort();
  }
  pre(t) { let a = 0, b = this.keys.length; while (a < b) { const m = (a + b) >> 1; if (this.keys[m] < t) a = m + 1; else b = m; } const out = []; while (a < this.keys.length && this.keys[a].startsWith(t)) out.push(this.keys[a++]); return out; }
  tok(t) { // слово запроса -> {m: строка -> балл, g: категория}
    if (this.memo.has(t)) return this.memo.get(t);
    const m = new Map(); let g = -1;
    const add = (w, s) => { const l = this.v.get(w); if (l) for (const x of l) { const y = x & 1 ? s * .8 : s, r = x >> 1; if (!(m.get(r) >= y)) m.set(r, y); } };
    const near = (w, s) => { // точное, начало слова, слово без окончания
      const d = /^\d+$/.test(w);
      add(w, s);
      if (d || w.length >= 2) this.pre(w).forEach(k => { if (k !== w && !(d && /^\d/.test(k[w.length]))) add(k, s * (d ? .85 : .75 + .2 * w.length / k.length)); });
      if (!d && w.length >= 5) for (let c = 1; c <= 2 && w.length - c >= 4; c++) add(w.slice(0, -c), s * .8);
    };
    const digit = /\d/.test(t);
    let sy = SYN.filter(x => x.w.includes(t)), sc = 1;
    if (!sy.length && t.length >= 3 && !digit) { sy = SYN.filter(x => x.w.some(w => w.length > 3 && w.startsWith(t))); sc = .9; }
    near(t, 1);
    if (!sy.length && !digit && t.length >= 4 && !m.size) {
      const D = maxD(t.length); let best = 9;
      SYN.forEach(x => { const d = Math.min(...x.w.map(w => w.length < 4 ? 9 : dist(t, w, D))); if (d <= D && d < best) { best = d; sy = [x]; } else if (d === best && d <= D) sy.push(x); }); sc = .8;
    }
    if (sy.length > 6) sy = sy.slice(0, 6);
    sy.forEach(x => { if (x.g >= 0 && g < 0) g = x.g; x.w.forEach(w => { if (w !== t) { add(w, .97 * sc); if (w.length >= 5) this.pre(w).forEach(k => add(k, .9 * sc)); } }); });
    if (!digit && t.length >= 4 && !m.size) { const D = maxD(t.length); for (const k of this.keys) { if (/\d/.test(k) || k.length < 3) continue; let d = dist(t, k, D); if (d > D && k.length > t.length + 1) d = dist(t, k.slice(0, t.length), D - 1 || 1) + .5; if (d <= D) add(k, .7 - .1 * d); } }
    if (!m.size && !digit && t.length >= 4) { const s = skel(t); if (s.length >= 3) for (const k of this.keys) if (!/\d/.test(k) && Math.abs(k.length - t.length) < 3 && skel(k) === s) add(k, .45); }
    const r = { m, g }; if (this.memo.size > 400) this.memo.clear(); this.memo.set(t, r); return r;
  }
  parts(t) { // «айфон17про», «wh1000xm5»: если целиком не нашлось, делим на буквы и цифры
    if (this.tok(t).m.size || !/\d/.test(t) || !/[a-z]/.test(t)) return [t];
    const c = t.match(/^([a-z]+|\d+)(.+)$/); return [c[1], ...this.parts(c[2])];
  }
  find(q, again) {
    if (!again) this.loose = false;
    const ts = words(q).slice(0, 8).flatMap(t => this.parts(t)).slice(0, 10); if (!ts.length) return [];
    const R = ts.map(t => this.tok(t)), all = new Map();
    R.forEach((r, n) => { const w = /^\d+$/.test(ts[n]) ? 0 : 1; r.m.forEach((s, i) => { const x = all.get(i); if (x) { x[0] += s; x[1]++; x[2] += w; } else all.set(i, [s, 1, w]); }); });
    let need = R.length; const mx = Math.max(0, ...[...all.values()].map(x => x[1]));
    if (mx < need) { if (!again && /^[a-z\[\];',. 0-9]+$/i.test(q)) { const z = this.find(relay(q), 1); if (z.length) { this.loose = false; return z; } } need = mx; this.loose = true; if (!mx || (again && mx < R.length)) return []; if (mx < R.length / 2) return []; }
    const g = R.map(r => r.g).filter(x => x >= 0), acc = g.includes(GI.acc), out = [];
    all.forEach((x, i) => {
      if (x[1] < need || (this.loose && !x[2])) return; const r = this.rows[i]; let s = x[0] / R.length;
      if (acc ? r.g === GI.acc : g.includes(r.g)) s += .3; else if (!acc && r.g === GI.acc) s -= .2;
      if (!r.p) s -= .06; if (r.b === 0) s -= .15;
      out.push([Math.round(s * 25) / 25, r]);
    });
    // внутри одного балла чередуем магазины, порядок магазина сохраняем
    const cnt = {}; out.sort((a, b) => b[0] - a[0]);
    out.forEach(x => { const k = x[0] + x[1].k[0]; x[2] = cnt[k] = (cnt[k] || 0) + 1; });
    return out.sort((a, b) => b[0] - a[0] || a[2] - b[2]).map(x => x[1]);
  }
}

// ---------- разбор страниц ----------
const BR = Object.fromEntries('iPhone iPad iMac MacBook AirPods PlayStation HyperX for to and in of with on by da'.split(' ').map(x => [x.toLowerCase(), x]));
const nice = s => decodeURIComponent(s).split('-').map(w => BR[w] ? BR[w] : /\d/.test(w) || w.length < 3 || /^(jbl|msi|dji|tcl|aeg|ssd|hdd|usb|led|rgb|ram|gps|lte|esim|qled|oled|wifi|nvme|hdmi)$/.test(w) ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1)).join(' ').replace(/(\d)GB\b/gi, '$1GB');
const old = (p, o) => o > p ? o : 0;
export function zList(j) { return (j.products || []).map(p => ({ k: 'z' + p.id, n: dec(p.name), p: +p.price || 0, o: old(+p.price, +p.previousPrice || 0), i: p.imageUrl || '', u: 'https://zoommer.ge/' + p.route, g: groupOf(p.categoryName, p.parentCategoryName), c: (p.parentCategoryName || '') + ' ' + (p.categoryName || '') })).filter(r => r.p && /^z\d+$/.test(r.k)); }
export function slice(html, key) { // достаём один объект или массив из большой страницы, не разбирая её целиком
  let i = html.indexOf('"' + key + '":'); if (i < 0) return null; i += key.length + 3;
  const a = html[i], b = a === '{' ? '}' : a === '[' ? ']' : ''; if (!b) return null;
  for (let j = i, d = 0, q = false; j < html.length; j++) { const c = html[j]; if (q) { if (c === '\\') j++; else if (c === '"') q = false; } else if (c === '"') q = true; else if (c === a) d++; else if (c === b && !--d) { try { return JSON.parse(html.slice(i, j + 1)); } catch (e) { return null; } } }
  return null;
}
const aRow = (p, slug) => ({ k: 'a' + p.id, n: dec(p.name), p: +p.price || 0, o: old(+p.price, +p.previousPrice || 0), i: p.imageUrl || '', u: 'https://alta.ge/' + p.route, b: p.storageQuantity > 0 ? null : 0, g: groupOf(String(p.route || '').split('/')[0], slug), c: String(p.route || '').split('/')[0].replace(/-/g, ' ') + ' ' + String(slug || '').replace(/-/g, ' ') });
export function aList(html, slug) { const a = html.indexOf('"initialListingData"'), b = html.indexOf('"initialSales"'), l = (a >= 0 && slice(html.slice(a), 'products')) || (b >= 0 && slice(html.slice(b), 'items')) || []; return l.filter(p => p && p.id && p.price && p.route).map(p => aRow(p, slug)); }
export function aMap(xml) { const out = []; for (const m of xml.matchAll(/<loc>https:\/\/alta\.ge\/((?!en\/)[^<\/]+)\/([^<\/]+)-p(\d+)<\/loc>/g)) { let n; try { n = nice(m[2]); } catch (e) { continue; } out.push({ k: 'a' + m[3], n, p: 0, o: 0, i: '', u: 'https://alta.ge/' + m[1] + '/' + m[2] + '-p' + m[3], b: null, g: groupOf(m[1]), c: m[1].replace(/-/g, ' ') }); } return out; }
// EE сделан на той же платформе, что Alta: данные лежат в странице готовым списком
export function eList(html) {
  const a = html.indexOf('"initialListingData"'), s = a < 0 ? '' : html.slice(a), l = slice(s, 'products') || [], n = +(s.match(/"productsCount":(\d+)/) || [])[1] || 0;
  return { rows: l.filter(p => p && p.id && p.price && p.route).map(p => { const c = latCat(String(p.route).split('/')[0]); return c && { k: 'e' + p.id, n: dec(p.name), p: +p.price, o: old(+p.price, +p.previousPrice || 0), i: p.imageUrl || '', u: 'https://ee.ge/' + p.route, b: p.storageQuantity > 0 ? null : 0, g: c.g, c: c.w }; }).filter(Boolean), pages: Math.min(60, Math.ceil(n / Math.max(16, l.length))) };
}
export function kList(html, path) {
  const c = latCat(path), out = []; if (!c) return { rows: out, pages: 1 };
  html.split('prodItem product-item"').slice(1).forEach(b => {
    const id = (b.match(/^\s*id="(\d+)"/) || [])[1], u = (b.match(/href="(https:\/\/kontakt\.ge\/[a-z0-9_.%-]+)"/i) || [])[1], n = dec((b.match(/prodItem__title">([^<]*)/) || [])[1]);
    const q = (b.match(/prodItem__prices[^>]*>\s*<strong>([\s\S]*?)<\/strong>/) || [])[1] || '', p = num((q.match(/<b[^>]*>([^<]*)/) || [])[1]), o = num((q.match(/<i>([^<]*)/) || [])[1]);
    const i = (b.match(/(https:\/\/kontakt\.ge\/media\/catalog\/product\/[^" ,]+\.(?:jpg|jpeg|png|webp)) 350w/i) || b.match(/<img src="(https:\/\/kontakt\.ge\/media\/catalog\/product\/[^"]+)"/) || [])[1] || '';
    if (id && u && n && p) out.push({ k: 'k' + id, n, p, o: old(p, o), i, u, b: /კალათაში/.test(b) ? null : 0, g: c.g, c: c.w });
  });
  return { rows: out, pages: Math.min(60, Math.max(1, ...[...html.matchAll(/[?&;]p=(\d+)/g)].map(m => +m[1]))) };
}
// у товаров iSpace нет номеров, ключ считаем из адреса
export const iKey = s => { let a = 0xdeadbeef, b = 0x41c6ce57; for (const c of s) { const x = c.charCodeAt(0); a = Math.imul(a ^ x, 2654435761); b = Math.imul(b ^ x, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return 'i' + (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); };
const ICAT = { iphone: ['phones', 'телефон смартфон'], ipad: ['tabs', 'планшет'], mac: ['laptop', 'ноутбук'], 'apple-watch': ['watch', 'часы'], airpods: ['audio', 'наушники'], tv: ['tv', 'приставка'], accessories: ['acc', 'аксессуар'] };
const iCat = (cat, s) => /case|strap|band|cable|adapter|charger|glass|protector|sleeve|cover|film|stand|holder|applecare|setup|service/.test(s) ? ['acc', 'аксессуар'] : /headphone|earphone|airpods|beoplay|headset/.test(s) ? ['audio', 'наушники'] : /speaker|beosound|beolit|homepod|soundbar/.test(s) ? ['audio', 'колонка'] : /keyboard|mouse|trackpad|ssd|hub/.test(s) ? ['pc', 'компьютер'] : cat === 'mac' && /imac|mini|studio|display/.test(s) ? /display/.test(s) ? ['tv', 'монитор'] : ['pc', 'компьютер'] : ICAT[cat] || ['acc', ''];
export function iList(html, cat) {
  const out = [];
  html.split('<div class="entity-card"').slice(1).forEach(b => {
    const s = (b.match(/href="\/product\/([a-z0-9-]+)"/) || [])[1], n = dec((b.match(/entity-card_name-text"[^>]*>([^<]*)/) || [])[1]), v = [...b.matchAll(/class="[^"]*price-value[^"]*"[^>]*>([^<]*)/g)].map(m => num(m[1])).filter(Boolean);
    const p = Math.min(...v), o = Math.max(...v), i = (b.match(/(https:\/\/prod-cdn\.prod\.asbis\.io\/[^" ]+) 400w/) || b.match(/src="(https:\/\/[^"]+)"/) || [])[1] || '';
    if (!s || !n || !v.length || /service|gift/.test(s)) return; const c = iCat(cat, s); out.push({ k: iKey(s), n, p, o: old(p, o), i, u: 'https://ispace.ge/product/' + s, b: /add-to-cart/.test(b) ? null : 0, g: GI[c[0]], c: c[1] });
  });
  return { rows: out, pages: Math.min(80, Math.max(1, ...[...html.matchAll(/[?&;]page=(\d+)/g)].map(m => +m[1]))) };
}
export function dList(html) {
  const t = dec((html.match(/<title>([^<]*)/) || [])[1]), cat = t.split(' - DNS')[0], g = groupOf(cat), out = [];
  html.split('<li js--product-list__product').slice(1).forEach(b => {
    const u = (b.match(/href="(\/ru\/product\/[0-9a-f]{16}\/[^"\/]*\/?)"/) || [])[1], id = (b.match(/avails-modal\\?\/\?product=([0-9a-f-]{36})/) || b.match(/productGuid&quot;:&quot;([0-9a-f-]{36})/) || [])[1];
    const n = dec((b.match(/<img[^>]*? alt="([^"]*)"/) || [])[1]), p = num((b.match(/purchase__current-price[^"]*">([^<]*)/) || [])[1]), o = num((b.match(/purchase__previous-price">([^<]*)/) || [])[1]);
    const i = (b.match(/(https:\/\/c\.dns-shop\.ru\/[^" ]+) 2x/) || b.match(/<img src="(https:\/\/c\.dns-shop\.ru\/[^"]+)"/) || [])[1] || '';
    if (u && id && n && p) out.push({ k: 'd' + id.replace(/-/g, ''), n, p, o: old(p, o), i, u: 'https://dns-shop.ge' + u, b: /В наличии/.test(b) ? 1 : 0, g, c: cat });
  });
  return { cat, rows: out, pages: +((t.match(/страница \d+ из (\d+)/) || [])[1] || 1), leaf: html.includes('catalog-category-product__image'), kids: [...new Set(html.match(/\/ru\/category\/[0-9a-f]{16}\/[^"\/?]+\//g) || [])] };
}

// ---------- сборщик ----------
// ключи: c:<работа> строки товаров, i:<код> точные данные одного товара, j состояние работ, m настройки
const LIVE = 30 * 6e4;
const KBRAND = /\/(acer|asus|hp|lenovo|msi|apple|lg|dell-alienware|2e|canon|epson|eta|gree|hoffmann|midea|panasonic|samsung|honor|realme|tecno|xiaomi|sigma|chuwi|doogee|canyon|kieslect|weofly)$|rekomendirebuli-farti|konditsionerebi\/tipi/; // те же товары лежат в общей категории
const kindOf = n => /^z[hp]/.test(n) ? 'zp' : n[0]; // отказ в каталоге не мешает странице акций
export class Tech {
  constructor(st) { this.st = st; this.idx = null; this.busy = new Map(); }
  async load() {
    if (this.rowsBy) return;
    const [c, i, j, m] = await Promise.all([this.st.list({ prefix: 'c:' }), this.st.list({ prefix: 'i:' }), this.st.get('j'), this.st.get('m')]);
    if (this.rowsBy) return;
    this.j = j || {}; this.m = m || { zp: 32, dns: { '/ru/catalog/': 1 }, alta: {}, stop: {} }; if (!this.m.it) this.m.it = Object.fromEntries(Object.keys(ICAT).map(c => [c, 1]));
    this.rowsBy = new Map([...c].map(([k, v]) => [k, v])); this.one = new Map([...i].map(([k, v]) => [k.slice(2), v])); this.dirty = true;
  }
  build() { // собираем общий список; позже записанное важнее
    if (this.idx && (!this.dirty || Date.now() - this.built < (this.idx.rows.length < 3000 ? 0 : 6e4))) return this.idx;
    const by = new Map(), ch = [...this.rowsBy].sort((a, b) => (a[0].startsWith('c:as') ? 0 : a[1].t) - (b[0].startsWith('c:as') ? 0 : b[1].t));
    for (const [, { t, r }] of ch) for (const x of r) { const y = by.get(x.k); by.set(x.k, y ? { ...x, g: x.g === GI.other ? y.g : x.g, c: x.c.length > y.c.length ? x.c : y.c, t } : { ...x, t }); }
    for (const [k, d] of this.one) { const x = by.get(k); if (d.gone) { if (Date.now() - d.t < DAY) if (!x || d.t > x.t || !x.p) by.delete(k); } else if (x) by.set(k, d.t > x.t || !x.p ? { ...x, ...d.r, b: d.b, ct: d.ct, t: d.t } : { ...x, b: d.b, ct: d.ct }); }
    this.idx = new Index([...by.values()]); this.by = by; this.dirty = false; this.built = Date.now(); return this.idx;
  }
  jobs() { // [имя, раз в сколько]
    const l = []; const m = this.m;
    for (let i = 1; i <= m.zp; i++) l.push(['z:' + i, DAY]);
    l.push(['zh', DAY]); for (const c in m.promo || {}) l.push(['zp:' + c, DAY]); // страницы акций Zoommer отдельно от каталога
    ['0', '1', 'სიახლე', 'only online'].forEach(p => l.push(['ap:' + p, DAY / 2]));
    l.push(['ac', 7 * DAY]); for (let i = 1; i <= 4; i++) l.push(['as:' + i, 7 * DAY]);
    for (const c in m.alta) l.push(['a:' + c, 3 * DAY]);
    for (const c in m.dns) { const n = m.dns[c]; l.push(['d:' + c + ':1', n ? 4 * DAY : 7 * DAY]); for (let p = 2; p <= n; p++) l.push(['d:' + c + ':' + p, 4 * DAY]); }
    for (const [s, t] of [['k', 'kt'], ['e', 'et'], ['i', 'it']]) { // Kontakt, EE, iSpace: категория и её страницы
      if (s !== 'i') l.push([s + 'c', 7 * DAY]); const c = m[t] || {}; for (const x in c) for (let p = 1; p <= Math.max(1, c[x]); p++) l.push([s + ':' + x + ':' + p, c[x] ? 3 * DAY : 14 * DAY]);
    }
    return l;
  }
  next() {
    const now = Date.now(); let best = null;
    for (const [n, per] of this.jobs()) {
      const s = this.j[n] || {}, stop = this.m.stop[kindOf(n)] || 0; let at = s.f ? s.t + Math.min(DAY, 6e5 * 3 ** s.f) : s.t ? s.t + per : 0; at = Math.max(at, stop);
      if (!best || at < best[1]) best = [n, at]; if (at === 0) break;
    }
    // магазины по очереди, чтобы не стучаться в один подряд
    const free = this.jobs().filter(([n]) => !this.j[n] && !((this.m.stop[kindOf(n)] || 0) > now)); if (free.length) { const sh = 'zadkei', k = sh.indexOf(this.last) + 1; for (let i = 0; i < 6; i++) { const o = free.find(([n]) => n[0] === sh[(k + i) % 6]); if (o) return [o[0], 0]; } }
    return best;
  }
  async wake() { if (!(await this.st.getAlarm())) await this.st.setAlarm(Date.now() + 1000); }
  async tick() {
    await this.load(); const nx = this.next(); if (!nx) return;
    if (nx[1] <= Date.now()) { this.last = nx[0][0]; await this.run(nx[0]); }
    const n2 = this.next(); await this.st.setAlarm(Math.max(Date.now() + (n2 && n2[0][0] === 'e' && this.last === 'e' ? 5500 : STEP), n2 ? Math.min(n2[1], Date.now() + DAY / 4) : 0));
  }
  async get(u, h) {
    const r = await fetch(u, { headers: { 'User-Agent': TUA, 'Accept-Language': 'ru,ka;q=0.8,en;q=0.6', Accept: '*/*', ...h }, redirect: 'follow', signal: AbortSignal.timeout(25e3) });
    if (!r.ok) { const e = new Error('http ' + r.status); e.s = r.status; throw e; } return r;
  }
  async put(name, r) { const v = { t: Date.now(), r }; this.rowsBy.set('c:' + name, v); await this.st.put('c:' + name, v); this.dirty = true; }
  async cats(s, t, a) { const was = this.m[t] || {}; for (const c in was) if (!(c in a)) for (let p = 1; p <= Math.max(1, was[c]); p++) { await this.drop(s + ':' + c + ':' + p); delete this.j[s + ':' + c + ':' + p]; } this.m[t] = a; }
  async drop(name) { if (this.rowsBy.delete('c:' + name)) { await this.st.delete('c:' + name); this.dirty = true; } }
  async run(name) {
    const m = this.m, shop = kindOf(name), [kind, ...rest] = name.split(':'), arg = rest.join(':'); let n = 0;
    try {
      if (kind === 'z') {
        const j = await (await this.get('https://zoommer.ge/api/proxy/v1/Products/v3?Page=' + arg + '&Limit=200')).json(), r = zList(j); n = r.length;
        if (j.productsCount) { const zp = Math.min(80, Math.ceil(j.productsCount / 200)); for (let i = zp + 1; i <= m.zp; i++) await this.drop('z:' + i); m.zp = zp; }
        if (n) await this.put(name, r); else if (+arg <= m.zp) throw new Error('empty');
      } else if (kind === 'zh') {
        const h = await (await this.get('https://zoommer.ge/')).text(), a = {}; for (const x of h.matchAll(/\/promotions\/([a-z0-9-]+-\d+)/g)) if (Object.keys(a).length < 12) a[x[1]] = 1;
        n = Object.keys(a).length; for (const c in m.promo || {}) if (!a[c]) await this.drop('zp:' + c); m.promo = a;
      } else if (kind === 'zp') {
        const h = await (await this.get('https://zoommer.ge/promotions/' + arg)).text(), i = h.indexOf('"initialPromotion"'), r = i < 0 ? [] : zList({ products: slice(h.slice(i), 'items') || [] }); n = r.length; if (n) await this.put(name, r); else await this.drop(name);
      } else if (kind === 'ap') { const r = aList(await (await this.get('https://alta.ge/promotions/' + encodeURIComponent(arg))).text()); n = r.length; if (n) await this.put(name, r); else await this.drop(name); }
      else if (kind === 'ac') {
        const x = await (await this.get('https://alta.ge/sitemap-categories.xml')).text(), a = {};
        for (const q of x.matchAll(/<loc>https:\/\/alta\.ge\/((?!en\/)[^<]+-c\d+[st])<\/loc>/g)) if (!/servisebi/.test(q[1])) a[q[1]] = 1;
        n = Object.keys(a).length; if (!n) throw new Error('empty'); for (const c in m.alta) if (!a[c]) await this.drop('a:' + c); m.alta = a;
      } else if (kind === 'as') {
        const r = aMap(await (await this.get('https://alta.ge/sitemap-products-' + arg + '.xml')).text()); n = r.length; if (!n) throw new Error('empty');
        for (let i = 0; i < 6; i++) { const p = r.slice(i * 1000, i * 1000 + 1000); if (p.length) await this.put('as' + arg + '_' + i, p); else await this.drop('as' + arg + '_' + i); }
      } else if (kind === 'a') { const s = arg.split('/').pop().replace(/-c\d+[st]$/, ''), r = aList(await (await this.get('https://alta.ge/' + arg)).text(), s); n = r.length; if (n) await this.put(name, r); else await this.drop(name); }
      else if (kind === 'kc') {
        const x = await (await this.get('https://kontakt.ge/media/sitemap/sitemap_ge-2-1.xml')).text(), a = {};
        for (const q of x.matchAll(/<loc>https:\/\/kontakt\.ge\/([a-z0-9-]+\/[a-z0-9-]+(?:\/[a-z0-9-]+)?)<\/loc>/g)) if (!/^catalog\//.test(q[1]) && !KBRAND.test(q[1]) && latCat(q[1])) a[q[1]] = (m.kt || {})[q[1]] || 1;
        n = Object.keys(a).length; if (!n) throw new Error('empty'); await this.cats('k', 'kt', a);
      } else if (kind === 'ec') {
        const x = await (await this.get('https://ee.ge/')).text(), a = {}, was = {}; for (const c in m.et || {}) was[c.match(/c\d+t$/)[0]] = c;
        for (const q of x.matchAll(/"(?:route|url|href)[A-Za-z]*":"\/?([a-z0-9-]+-(c\d+t))"/g)) { if (a[q[2]]) continue; a[q[2]] = was[q[2]] || q[1]; }
        const b = {}; for (const c of Object.values(a)) if (latCat(c)) b[c] = (m.et || {})[c] || 1; n = Object.keys(b).length; if (!n) throw new Error('empty'); await this.cats('e', 'et', b);
      } else if (kind === 'k' || kind === 'e' || kind === 'i') {
        const i = arg.lastIndexOf(':'), c = arg.slice(0, i), pg = +arg.slice(i + 1), t = { k: 'kt', e: 'et', i: 'it' }[kind], r = await this.get({ k: 'https://kontakt.ge/' + c + (pg > 1 ? '?p=' + pg : ''), e: 'https://ee.ge/' + c + (pg > 1 ? '?page=' + pg : ''), i: 'https://ispace.ge/category/' + c + (pg > 1 ? '?page=' + pg : '') }[kind]), h = await r.text();
        const d = kind === 'k' ? kList(h, c) : kind === 'e' ? eList(h) : iList(h, c); n = d.rows.length;
        const real = kind === 'e' && (r.url.match(/^https:\/\/ee\.ge\/([a-z0-9-]+-c\d+t)/) || [])[1]; // EE переадресует на верное имя, иначе «?page=» теряется
        if (real && real !== c && real.match(/c\d+t$/)[0] === c.match(/c\d+t$/)[0]) { delete m.et[c]; for (const x in this.j) if (x.startsWith('e:' + c + ':')) { delete this.j[x]; await this.drop(x); } m.et[real] = Math.max(1, d.pages); name = 'e:' + real + ':1'; if (pg > 1) return; }
        else if (pg === 1) { for (let p = d.pages + 1; p <= m[t][c]; p++) { await this.drop(kind + ':' + c + ':' + p); delete this.j[kind + ':' + c + ':' + p]; } m[t][c] = n ? d.pages : 0; }
        else if (kind === 'k' && d.pages > m.kt[c]) m.kt[c] = d.pages; // Kontakt показывает номера страниц по частям
        else if (kind === 'i' && d.pages > m.it[c]) m.it[c] = d.pages;
        if (n) await this.put(name, d.rows); else await this.drop(name);
      } else if (kind === 'd') {
        const i = arg.lastIndexOf(':'), path = arg.slice(0, i), pg = +arg.slice(i + 1), d = dList(await (await this.get('https://dns-shop.ge' + path + (pg > 1 ? '?page=' + pg : ''))).text()); n = d.rows.length;
        if (d.leaf) { if (pg === 1) { for (let p = d.pages + 1; p <= (m.dns[path] || 0); p++) { await this.drop('d:' + path + ':' + p); delete this.j['d:' + path + ':' + p]; } m.dns[path] = d.pages; } if (n) await this.put(name, d.rows); }
        else { m.dns[path] = 0; await this.drop(name); d.kids.forEach(k => { if (!(k in m.dns) && Object.keys(m.dns).length < 900) m.dns[k] = 0; }); n = d.kids.length; }
      }
      this.j[name] = { t: Date.now(), n }; m.bad = { ...m.bad, [shop]: 0 }; if (m.why) delete m.why[shop];
    } catch (e) {
      if (e.s === 404 && kind === 'd') { const p = arg.slice(0, arg.lastIndexOf(':')); await this.drop(name); if (arg.endsWith(':1')) delete m.dns[p]; }
      if (e.s === 404 && /^[kei]$/.test(kind)) { const p = arg.lastIndexOf(':'), t = { k: 'kt', e: 'et', i: 'it' }[kind]; await this.drop(name); if (arg.slice(p + 1) === '1') delete m[t][arg.slice(0, p)]; else m[t][arg.slice(0, p)] = +arg.slice(p + 1) - 1; }
      if (e.s === 404 && kind === 'a') { await this.drop(name); delete m.alta[arg]; }
      this.j[name] = { t: Date.now(), f: Math.min(5, ((this.j[name] || {}).f || 0) + 1), e: String(e && e.message || e).slice(0, 80) };
      const b = ((m.bad || {})[shop] || 0) + 1; m.bad = { ...m.bad, [shop]: b };
      if (b >= 3 || e.s === 403 || e.s === 429) this.note(shop, e), m.stop[shop] = Date.now() + (e.s === 403 ? DAY : b >= 3 ? DAY / 4 : 18e5); // магазин отказал: отстаём надолго
    }
    await this.st.put({ j: this.j, m });
  }
  note(shop, e) { const w = this.m.why || (this.m.why = {}), o = w[shop]; w[shop] = { e: String(e && e.message || e).slice(0, 80), t: Date.now(), from: o ? o.from : Date.now() }; } // почему магазин на паузе и с какого времени
  state() { // по каждому магазину: отдаёт товары, на паузе из-за отказа или ещё пусто
    const now = Date.now(), o = {}, cnt = {}; for (const x of this.build().rows) cnt[x.k[0]] = (cnt[x.k[0]] || 0) + 1;
    for (const c in SHOP) {
      const until = this.m.stop[c] || 0, goods = cnt[c] || 0; if (until <= now) { o[c] = { name: SHOP[c], st: goods ? 'ok' : 'empty', goods }; continue; }
      const w = (this.m.why || {})[c] || Object.entries(this.j).filter(([n, v]) => v.e && kindOf(n) === c).map(([, v]) => ({ e: v.e, t: v.t, from: v.t })).sort((a, b) => b.t - a.t)[0] || {};
      o[c] = { name: SHOP[c], st: 'down', text: 'временно недоступен', goods, err: w.e || '', from: w.from || 0, last: w.t || 0, until };
    }
    return o;
  }
  // точные данные одного товара: цена, фото, филиалы
  async item(k, fresh) {
    await this.load(); const c = this.one.get(k); if (c && Date.now() - c.t < (fresh || LIVE)) return c;
    if (this.busy.has(k)) return this.busy.get(k);
    if ((this.m.stop[k[0]] || 0) > Date.now()) throw Object.assign(new Error('stop'), { s: 0 }); // магазин отказал: не стучимся
    const p = this.item0(k).catch(async e => { if (e.s === 403 || e.s === 429) { this.note(k[0], e); this.m.stop[k[0]] = Date.now() + (e.s === 403 ? DAY : 18e5); await this.st.put('m', this.m); } // паузу запоминаем, чтобы она пережила перезапуск
      if (e.s === 404 || e.gone) return { t: Date.now(), gone: 1 }; throw e; }).then(async d => { this.one.set(k, d); await this.st.put('i:' + k, d); this.dirty = true; if (this.by) { const x = this.by.get(k); if (x && !d.gone) Object.assign(x, d.r, { b: d.b, ct: d.ct }); } return d; }).finally(() => this.busy.delete(k));
    this.busy.set(k, p); return p;
  }
  async item0(k) {
    const id = k.slice(1), t = Date.now(); let r, br = [];
    if (k[0] === 'z') {
      const j = await (await this.get('https://zoommer.ge/api/proxy/v1/Products/details?productId=' + id)).json(), p = j.product; if (!p || !p.price) throw Object.assign(new Error('gone'), { gone: 1 });
      r = { n: dec(p.name), p: +p.price, o: old(+p.price, +p.previousPrice || 0), i: p.imageUrl || '', u: p.route ? 'https://zoommer.ge/' + p.route : 'https://zoommer.ge/x/x-p' + id };
      br = (j.availabilityInStores || []).filter(x => x.inStock).map(x => [cityRu(x.city), dec(x.branchName), dec(x.address), x.phoneNumber || '']);
    } else if (k[0] === 'a') {
      const x0 = this.by && this.by.get(k), h = await (await this.get(x0 ? x0.u : 'https://alta.ge/x/x-p' + id)).text(), a = h.indexOf('"initialProductData"'), s = a < 0 ? '' : h.slice(a), p = slice(s, 'product');
      if (!p || !p.price || String(p.id) !== id) throw Object.assign(new Error('gone'), { gone: 1 });
      r = { n: dec(p.name), p: +p.price, o: old(+p.price, +p.previousPrice || 0), i: p.imageUrl || '', u: 'https://alta.ge/' + p.route };
      br = (slice(s, 'availabilityInStores') || []).filter(x => x.inStock).map(x => [cityRu(x.city), dec(x.branchName), dec(x.address).replace(/^ქ\.\s*[ა-ჰ]+,\s*/, ''), x.phoneNumber || '']);
      if (!br.length && p.storageQuantity > 0) br = null;
    } else if (k[0] === 'k' || k[0] === 'e' || k[0] === 'i') {
      const x0 = (this.by && this.by.get(k)) || (this.one.get(k) || {}).r; if (!x0 || !x0.u) throw new Error('nourl');
      const h = await (await this.get(x0.u + (k[0] === 'i' ? '.md' : ''))).text(), lost = why => Object.assign(new Error(why), { gone: 1 }); let ok;
      if (k[0] === 'k') {
        const q = h.indexOf('"@type":"Product"'), s = q < 0 ? '' : h.slice(q, q + 9000), p = +(s.match(/"price":"?([\d.]+)/) || [])[1] || 0; if (!p) throw q < 0 ? new Error('parse ' + h.length) : lost('gone');
        r = { n: x0.n, p, o: old(p, +(h.match(/id="product-price-\d+" data-price-amount="([\d.]+)"/) || [])[1] || 0), i: x0.i, u: x0.u }; ok = /InStock/.test(s);
      } else if (k[0] === 'e') {
        const a = h.indexOf('"initialProductData"'), s = a < 0 ? '' : h.slice(a), p = slice(s, 'product'); if (!p || !p.price || String(p.id) !== id) throw a < 0 ? new Error('parse ' + h.length) : lost('gone');
        r = { n: dec(p.name), p: +p.price, o: old(+p.price, +p.previousPrice || 0), i: p.imageUrl || x0.i, u: p.route ? 'https://ee.ge/' + p.route : x0.u }; ok = p.storageQuantity > 0;
        br = (slice(s, 'availabilityInStores') || []).filter(x => x.inStock).map(x => { const c = dec(x.city), a = dec(x.address).replace(new RegExp('^(ქ\\.\\s*)?' + c + ',\\s*'), ''); return [cityRu(c), a, '', x.phoneNumber || '']; });
      } else {
        const f = w => num((h.match(new RegExp('\\*\\*' + w + ':\\*\\*([^\\n]*)')) || [])[1]), p = f('Price'); if (!p) throw /^---/.test(h) ? lost('gone') : new Error('parse ' + h.length);
        r = { n: x0.n, p, o: old(p, f('Old price')), i: x0.i, u: x0.u }; ok = /\*\*Availability:\*\*\s*In stock/i.test(h);
      }
      if (!br.length && ok) br = null;
    } else {
      const g = id.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5'), hx = id.slice(0, 12) + id.slice(27, 31), h = await (await this.get((this.by && this.by.get(k) || {}).u || 'https://dns-shop.ge/ru/product/' + hx + '/')).text();
      const q = h.indexOf('"@type":"Product"'), s = q < 0 ? '' : h.slice(q), of = slice(s, 'offers'), name = (s.match(/"name":("(?:[^"\\]|\\.)*")/) || [])[1]; if (!of || !of.price || !name) throw q < 0 ? new Error('parse ' + h.length) : Object.assign(new Error('gone'), { gone: 1 });
      const o = num((h.match(/purchase__previous-price">([^<]*)/) || [])[1]), im = slice(s, 'image') || [];
      r = { n: dec(JSON.parse(name)), p: +of.price, o: old(+of.price, o), i: ((h.match(/https:\/\/c\.dns-shop\.ru\/thumb\/[^"' ]*?\/fit\/500\/500\/[^"' ]+/) || [])[0]) || im[0] || '', u: 'https://dns-shop.ge' + (of.url || '/ru/product/' + hx + '/') };
      try { const j = await (await this.get('https://dns-shop.ge/avails-modal/?product=' + g + '&city=' + DNS_CITY, { 'X-Requested-With': 'XMLHttpRequest' })).json(); br = (j.branches || []).filter(x => x.nowAvailCount > 0).map(x => ['Тбилиси', dec(x.branchName), dec(x.branchAddress), '', x.nowAvailCount]); } catch (e) { br = /InStock/.test(of.availability || '') ? null : []; }
    }
    const ct = {}; (br || []).forEach(b => ct[b[0]] = (ct[b[0]] || 0) + 1);
    return { t, r, b: br ? br.length : null, ct, br: br || [] };
  }
  row(x) { return { k: x.k, s: SHOP[x.k[0]], n: x.n, p: x.p, o: x.o, i: x.i, u: x.u, g: x.g, b: x.b == null ? null : x.b, ct: x.ct || null }; }
  async list(q) {
    await this.load(); await this.wake(); const ix = this.build(), s = (q.get('q') || '').slice(0, 80).trim(), shop = q.get('s') || '', sort = q.get('o') || '', stock = q.get('v') === '1', lim = Math.min(60, +q.get('n') || 48), off = Math.max(0, +q.get('f') || 0);
    const g = q.get('g') ? GI[q.get('g')] : -1; let l = s ? ix.find(s) : ix.rows.filter(x => x.o && x.p && x.b !== 0);
    const ps = +q.get('p1') || 0, pe = +q.get('p2') || 0;
    if (shop) l = l.filter(x => shop.includes(x.k[0])); if (stock) l = l.filter(x => x.p && x.b !== 0); if (ps) l = l.filter(x => x.p >= ps); if (pe) l = l.filter(x => x.p && x.p <= pe);
    const gs = {}; l.forEach(x => gs[x.g] = (gs[x.g] || 0) + 1); if (g >= 0) l = l.filter(x => x.g === g);
    const pc = x => x.o && x.p ? 1 - x.p / x.o : 0;
    if (sort === 'cheap') l = l.slice().sort((a, b) => (a.p || 1e9) - (b.p || 1e9)); else if (sort === 'exp') l = l.slice().sort((a, b) => b.p - a.p); else if (sort === 'save') l = l.slice().sort((a, b) => (b.o ? b.o - b.p : 0) - (a.o ? a.o - a.p : 0)); else if (sort === 'pc') l = l.slice().sort((a, b) => pc(b) - pc(a));
    else if (!s) l = l.slice().sort((a, b) => wt(b) - wt(a)); // «Сначала выгодные»: и процент, и сумма, а мелочь ниже
    return { ok: true, total: l.length, off, items: l.slice(off, off + lim).map(x => this.row(x)), groups: GROUPS.map((n, i) => [n[0], n[1], gs[i] || 0]).filter(x => x[2]), shops: [...new Set(ix.rows.map(x => x.k[0]))].join(''), all: ix.rows.length, loose: s && ix.loose ? 1 : 0, down: Object.entries(this.state()).filter(([, v]) => v.st === 'down').map(([k]) => k).join('') };
  }
  async px(ids) { // цены для найденных товаров Alta, у которых её ещё нет
    await this.load(); this.build(); const l = [...new Set(ids.split(','))].filter(k => /^a\d{1,8}$/.test(k)).slice(0, 6), out = {}; if ((this.m.stop.a || 0) > Date.now()) return { ok: true, items: out };
    const d = Math.floor(Date.now() / DAY); if (this.pd !== d) { this.pd = d; this.pn = 0; }
    for (let i = 0; i < l.length; i += 2) await Promise.all(l.slice(i, i + 2).map(async k => { if (this.pn > 3000) return; try { const c = this.one.get(k); if (!c || Date.now() - c.t > 2 * DAY) this.pn++; const r = await this.item(k, 2 * DAY); out[k] = r.gone ? { gone: 1 } : { ...r.r, b: r.b, ct: r.ct }; } catch (e) { if (e.s === 403 || e.s === 429) this.m.stop.a = Date.now() + 18e5; } }));
    return { ok: true, items: out };
  }
  async full(bc, fresh) { // тот же вид ответа, что у продуктов: на нём работает слежение за ценой
    const k = bc.slice(3).replace('_', ''); if (!/^(z\d{1,8}|a\d{1,8}|d[0-9a-f]{32}|[ke]\d{1,8}|i[0-9a-z]{4,14})$/.test(k)) return { ok: false, err: 'bad' };
    await this.load(); this.build(); const shop = SHOP[k[0]], x = this.by.get(k); let d, stale = 0;
    try { d = await this.item(k, fresh); } catch (e) { d = this.one.get(k); if (x && x.p && (!d || x.t > d.t)) d = { t: x.t, r: x, b: x.b, ct: null, br: [] }; stale = d && Date.now() - d.t < 26 * 36e5 ? 0 : 1; if (!d) return { ok: false, err: 'net', why: String(e && e.message) }; if (d.gone) return { ok: false, err: 'notfound', bc }; }
    if (d.gone) return { ok: false, err: 'notfound', bc };
    const r = d.r; return { ok: true, tech: 1, bc, name: r.n, unit: '', img: r.i, url: r.u, date: new Date(d.t).toISOString(), stale, shop, price: r.p, old: r.o, b: d.b, br: d.br, offers: [{ store: shop, price: r.p, old: r.o || null, url: r.u }] };
  }
  async stat() { await this.load(); await this.wake(); this.build(); const s = {}; for (const x of this.idx.rows) { const o = s[x.k[0]] = s[x.k[0]] || { all: 0, price: 0, sale: 0 }; o.all++; if (x.p) o.price++; if (x.o) o.sale++; } const J = this.jobs(), e = Object.entries(this.j).filter(([, v]) => v.e); return { ok: true, v: 'b2', state: this.state(), shops: s, jobs: J.length, done: J.filter(([n]) => this.j[n] && !this.j[n].e).length, errors: e.length, last: e.slice(-6), stop: this.m.stop, alarm: await this.st.getAlarm(), now: Date.now() }; }
  // Пускает ли магазин сервер, когда он честно называет себя программой. Адреса заданы здесь, ответ хранится час
  async probe() {
    if (this.pr && Date.now() - this.pr.t < 36e5) return this.pr;
    const L = [['ispace', 'https://ispace.ge/'], ['ee', 'https://ee.ge/'], ['itechnics', 'https://itechnics.ge/'],
      ['kontakt', 'https://kontakt.ge/mobilurebi-da-aksesuarebi/mobiluri-telefonebi?p=2'], ['kontakt', 'https://kontakt.ge/kompiuteruli-teknika/leptopebi'], ['kontakt', 'https://kontakt.ge/canon-pixma-g3410-2315c009aa'],
      ['metromart', 'https://metromart.ge/shop/product/6559-TV-Toshiba-85-215cm-85M450RE-Smart-4K-UHD-25185']];
    const r = await Promise.all(L.map(async ([n, u]) => { const t = Date.now(); try { const h = await (await this.get(u)).text(); return { n, ok: 1, ms: Date.now() - t, len: h.length, cards: h.split('prodItem product-item"').length - 1, was: (h.match(/<strong>\s*<i>[^<]*₾<\/i>/g) || []).length, now: (h.match(/<b>[\d\s.,]+₾<\/b>/g) || []).length, ld: (h.match(/"price":"([\d.]+)"/) || [])[1] || null, stores: h.split('class="store-item"').length - 1 }; } catch (e) { return { n, ok: 0, ms: Date.now() - t, e: String(e && e.message) }; } }));
    return this.pr = { ok: true, t: Date.now(), r };
  }
  async handle(req) {
    const u = new URL(req.url), q = u.searchParams, m = q.get('tk'); let o;
    if (m === 'try') o = await this.probe(); else if (m === 'list') o = await this.list(q); else if (m === 'px') o = await this.px(q.get('ids') || ''); else if (m === 'st') o = await this.stat(); else if (m === 'item') o = await this.full(q.get('id') || '', q.get('fr') ? 6e5 : 0); else o = { ok: false, err: 'bad' };
    return Response.json(o);
  }
}
const wt = x => { const s = x.o - x.p; return (1 - x.p / x.o) * Math.log10(1 + s) * (x.g === GI.acc ? .5 : 1); };

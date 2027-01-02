const DB_URL = ["https://", "akko-4e7f1-default-rtdb.europe-west1.firebasedatabase.app"].join("");
const DATA_NODE = "akkoGothicLive";

let currentRole = localStorage.getItem('akko_role') || 'guest';
let selectedChallengeRole = null;
let activeChallengeItem = null;
let addingPinMode = false;
let addingWorldPinMode = false;
let drawingZoneMode = false;
let redrawZoneId = null;
let pendingPlaceBind = null;
let currentPolygonPoints = [];
let currentLevelIdx = 0;

let worldState = {
  maintenance: false,
  partyWidth: 820,
  playerPermissions: {
    editTasks: true,
    editPartyGoals: true,
    manageHeroes: true,
    uploadAvatars: true,
    editWorldPins: true,
    editZones: false,
    editStats: false
  },
  appearance: {
    customBg: "",
    bgScale: 500,
    customBlueprint: "",
    modalFrame: "",
    cardTex: "",
    cardTexSize: 320,
    cardTexOpacity: 0.18,
    cardTexTone: "none",
    levelImages: {},
    icons: {
      gem_diamond: "",
      gem_garnet: "",
      gem_topaz: "",
      gem_emerald: "",
      gem_sapphire: "",
      role_dm: "",
      role_admin: "",
      role_player: "",
      role_guest: "",
      dice_20: "",
      dice_1: "",
      maint_tsreke: ""
    }
  },
  jokes: [
    {
      id: "jk1",
      title: "На вас с неба летит рояль!",
      text: "Ой, кажется у вас нет божественного доступа Мастера. Вы зашли на территорию Мастера — из облаков прямо в кусты рядом с вами пикирует концертный рояль!",
      img: ""
    },
    {
      id: "jk2",
      title: "Это оказался Мимик!",
      text: "Вы потянулись изменить свиток Мастера, но строка отрастила зубы и попыталась откусить вам палец.",
      img: ""
    },
    {
      id: "jk3",
      title: "Всплеск Дикой магии!",
      text: "Вы нажали кнопку Мастера, свиток чихнул искрами, и на ближайшие 10 минут вы превратились в сиреневый горшок с геранью.",
      img: ""
    },
    {
      id: "jk4",
      title: "Критическая 1 на Ловкость рук!",
      text: "Рука соскользнула, чернильница опрокинулась на пергамент, а мимо пролетавший фамильяр утащил ваше перо.",
      img: ""
    },
    {
      id: "jk5",
      title: "Рука архимага Нетерила",
      text: "Из пульта управления высунулась призрачная рука и легонько щёлкнула вас по носу: «Не твоя смена, смертный!»",
      img: ""
    }
  ],
  security: {
    playerQuestions: [
      { id: "pq1", q: "Какой игрок планировался как «красная рубашка»?", a: "Шашог", kw: "шашог, гнолл", typoJoke: true }
    ],
    dmQuestions: [
      { id: "dq1", q: "Кто свалился с неба на Акко?", a: "Зеленый дракон", kw: "дракон, зеленый" }
    ],
    adminPin: "1404"
  },
  alerts: [],
  activityLog: [],
  lockedClicksCount: 0,
  stats: {
    struct: 10,
    structRate: "-2/день",
    structThresholds: [
      { range: "< 10%", effect: "1д4 урона" },
      { range: "10–30%", effect: "1 урона" },
      { range: "30–50%", effect: "?" },
      { range: "50–70%", effect: "??" },
      { range: "70–90%", effect: "???" }
    ],
    energy: 1,
    energyRate: "+1/день",
    energyDesc: "В случае, если структура города получает урон, хранилище работает как щит, поглощая его. Расход энергии равен урону",
    tsreke: 0,
    speed: "Скорость полета: 0,6 м/с или 2 фт/с",
    altitude: "Высота полета: 300-600 футов",
    food: 22,
    foodRate: "-15/день",
    foodGain: "+0/день",
    water: "~ ед.",
    waterRate: "+~/день"
  },
  dailyLog: [
    { day: 1, struct: "", energy: "", food: "", water: "", tsreke: "" },
    { day: 2, struct: "", energy: "", food: "", water: "", tsreke: "" },
    { day: 3, struct: "", energy: "", food: "", water: "", tsreke: "" },
    { day: 4, struct: "", energy: "", food: "", water: "", tsreke: "" },
    { day: 5, struct: "", energy: "", food: "", water: "", tsreke: "" }
  ],
  gems: [
    { id: "diamond", name: "Алмаз", color: "diamond", active: true },
    { id: "garnet", name: "Гранат", color: "garnet", active: false },
    { id: "topaz", name: "Топаз", color: "topaz", active: false },
    { id: "emerald", name: "Изумруд", color: "emerald", active: false },
    { id: "sapphire", name: "Сапфир", color: "sapphire", active: false }
  ],
  residents: [
    { id: "res1", name: "Хобгоблины", count: "8", note: "" }
  ],
  npcs: [
    { id: "n1", name: "Илии Олаи", note: "Гарпия-матриарх, глава клана" },
    { id: "n2", name: "Барт", note: "Вождь хобов. Тяжело ранен" },
    { id: "n3", name: "?", note: "Зеленый дракон, свалившийся с неба" }
  ],
  effects: [
    {
      id: "e1",
      title: "1. Состояние структуры города критическое, все разваливается на куски.",
      desc: "Эффект: структура получает 1 ед. урона ежедневно. По достижении 10% прочности это значение увеличится до 1d4."
    },
    {
      id: "e2",
      title: "2. Колодец сброса излишков энергии Мифаллара заблокирован. Температура растет и скоро достигнет опасных значений.",
      desc: "Эффект: энергохранилище теряет дополнительно 1 ед. энергии ежедневно."
    },
    {
      id: "e3",
      title: "3. Пункт управления заблокирован и не отвечает на команды. Управлять полетом невозможно.",
      desc: "Эффект: пользоваться силой Мифаллара невозможно, как и корректировать курс."
    },
    {
      id: "e4",
      title: "4. Илии время от времени устраивает небольшие концерты. У нее потрясающий голос, и даже те, кто далек от искусства, слушая ее, ощущают прилив сил. Правда, репертуар пока пока очень ограничен.",
      desc: "Эффект: все жители Акко ежедневно получают кость бардовского вдохновения 1d4."
    },
    {
      id: "e5",
      title: "5. Выжившие хобгоблины имеют травмы разной степени тяжести, некоторые имеют увечья.",
      desc: "Эффект: в таком состоянии они не могут участвовать в жизни Акко и нуждаются в уходе."
    }
  ],
  levels: [
    {
      name: "Жилой уровень",
      places: [
        { name: "Гнездо", desc: "Гарпии свили гнезда на крыше беседки, в которой раньше собиралась вода" },
        { name: "?", desc: "?" },
        { name: "?", desc: "?" }
      ]
    },
    {
      name: "Лаборатория",
      places: [
        { name: "Тронный зал", desc: "Посреди почти пустого помещения стоит что-то, похожее на трон" },
        { name: "?", desc: "?" },
        { name: "?", desc: "?" }
      ]
    },
    {
      name: "Сады",
      places: [
        { name: "Бассейн", desc: "Артефакт заффиксирован на одной из колонн и не представляет опасности" },
        { name: "?", desc: "?" },
        { name: "?", desc: "?" }
      ]
    },
    {
      name: "Рубка",
      places: [
        { name: "Люк", desc: "Заклинивший люк, через который должны сбрасываться излишки тепла" },
        { name: "Пульт управления", desc: "Плита, в которую надо вставить алмаз, гранат, топаз, изумруд и сапфир" },
        { name: "?", desc: "?" }
      ]
    },
    {
      name: "Мифаллар",
      places: [
        { name: "Энергохранилище", desc: "Хранилище энергии. Может быть использовано для различных целей. За стальными плитами находится цреке. Часть, возможно, еще работает" },
        { name: "Генератор", desc: "Мифаллар закончил формирование тел и теперь вырабатывает немного энергии" }
      ]
    }
  ],
  zones: [],
  worldPins: [],
  route: { currentDay: 6, totalDays: 78, totalKm: 4100 },
  mainGoal: "Вернуть управление Акко и не дать ему самоуничтожиться о Чульт",
  boardTasks: [
    { id: "bt1", status: "done", title: "Крен на правый борт из-за скалы с хобами" },
    { id: "bt2", status: "urgent", title: "Колодец сброса энергии заблокирован, температура растет, 1 ед эн/день" },
    { id: "bt3", status: "urgent", title: "Пункт управления горой заблокирован" },
    { id: "bt4", status: "done", title: "С верхних этажей льется вода, исторгаемая артефактом" },
    { id: "bt5", status: "urgent", title: "Все разваливается, 1 ед эн/день" },
    { id: "bt6", status: "started", title: "Отвезти гарпию-матриарха Илии Олаи на бал" }
  ],
  globalTasks: [
    { id: "gt1", status: "done", title: "Вытащить хобов", subs: [{ status: "urgent", text: "Не дать хобам помереть" }] },
    { id: "gt2", status: "done", title: "Хотя бы найти место которое надо чинить", subs: [{ status: "urgent", text: "Починить люк" }] },
    { id: "gt3", status: "later", title: "Найти и расплавить золото", subs: [] },
    { id: "gt4", status: "later", title: "Починить пункт управления", subs: [{ status: "started", text: "Найти камушки" }] },
    { id: "gt5", status: "waiting", title: "Починить цреке", subs: [] }
  ],
  party: [
    {
      hero: "Джейс",
      avatar: "",
      goals: [
        { status: "started", text: "Навестить Китри Грассвейв, и попросить помочь с Илии" },
        { status: "unknown", text: "Узнать о возможном возвращении тела" },
        { status: "started", text: "Подружиться/подчинить Вергилия" },
        { status: "waiting", text: "Узнать как там Омен и Сейдж" },
        { status: "waiting", text: "Отправить сообщение Арфистам" },
        { status: "unknown", text: "Поговорить с Лео" },
        { status: "later", text: "Узнать больше о лаборатории артефактов на Нетериле и запустить её" },
        { status: "urgent", text: "Найти информацию о Лорин" },
        { status: "waiting", text: "Узнать есть ли Мезембриантемум по пути следования, чтобы заскочить на чай к Малринт Алонт" }
      ]
    },
    {
      hero: "Зисс",
      avatar: "",
      goals: [
        { status: "started", text: "Стать сильнее" },
        { status: "urgent", text: "Стать ещё сильнее" },
        { status: "urgent", text: "Сохранить свою жизнь (не дать Миффалару сломаться)" },
        { status: "started", text: "Не дать последователю умереть" },
        { status: "urgent", text: "Избавиться от остальных угроз жизни" }
      ]
    },
    {
      hero: "Кэлия",
      avatar: "",
      goals: [
        { status: "started", text: "Выжить" },
        { status: "urgent", text: "Вернуться к сёстрам (там ещё кажется ещё какая-то мелочь была (Нотчон), тоже заберём)" },
        { status: "waiting", text: "Найти новый дом, где можно будет не беспокоиться за жизни детей, свою и, видимо, Шашога" }
      ]
    },
    {
      hero: "Лео",
      avatar: "",
      goals: [
        { status: "done", text: "Достать хобов" },
        { status: "later", text: "Найти золото" },
        { status: "waiting", text: "Вернуть Кхангла" },
        { status: "later", text: "Создать здоровое тело" },
        { status: "waiting", text: "Вернуть Чароеда" },
        { status: "urgent", text: "Не дать хобам умереть окончательно" },
        { status: "urgent", text: "Не дать умереть какому-то дракону" },
        { status: "started", text: "Найти драгоценные камушки" }
      ]
    },
    {
      hero: "Суахили ты когда-нибудь заполнишь свои цели или нет",
      avatar: "",
      goals: []
    }
  ]
};

const STATUS_OPTIONS = [
  { val: "urgent", label: "срочно" },
  { val: "started", label: "начали" },
  { val: "waiting", label: "ждет" },
  { val: "later", label: "потерпит" },
  { val: "done", label: "закончили" },
  { val: "unknown", label: "статус не определен" }
];

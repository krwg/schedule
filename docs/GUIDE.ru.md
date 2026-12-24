# Своё расписание за один конфиг

Эта инструкция для человека, который хочет **своё** личное расписание. Живой календарь автора — [krwg.github.io/schedule](https://krwg.github.io/schedule/) — остаётся его личным экземпляром и примером, а не шаблоном, который нужно копировать один в один.

Обычный путь: откройте релизы [schedule](https://github.com/krwg/schedule/releases), скачайте портативный лаунчер **[1.3.1]** и запустите его на Windows 10/11 (32 или 64 бита), Linux или macOS 12+. Интерфейс лаунчера — русский или английский. Лаунчер создаст свою папку данных, спросит, куда класть файлы, и проведёт по шагам: имя, график, пояс с подписью GMT, праздники, языки, заголовок. На главном экране можно выбрать конфиг, изменить его или создать второй. Затем в том же окне войдите в GitHub, выберите пустую папку и нажмите публикацию: лаунчер покажет журнал шагов, отправит сайт, включит Pages и позже обновит конфиг на GitHub. `basePath`, `siteUrl`, `storagePrefix` и `repoUrl` в форме не показываются.

Живой сайт автора от этого не меняется. Он продолжает читать свой конфиг в исходном репозитории.

English version: [GUIDE.md](./GUIDE.md).

## Что получится

Публичная страница, где видно:

- сейчас смена или нет, и сколько осталось
- месяц, неделя и день
- русский и английский
- ссылка, ICS, PWA

График выбирается шаблоном: пятидневка 5/2, шестидневка 6/1, циклы 2/2, 1/3, 3/3, 1/2, вахта 7/7 и плавающий список дат. 5/2 в лаунчере — это будни, а не вращающийся цикл из пяти рабочих дней.

## Что нужно заранее

- [Node.js 22+](https://nodejs.org/) и npm
- Git, если копируете репозиторий
- свой график: в какой день начинается смена, во сколько начало и конец, какой часовой пояс
- GitHub — по желанию: для бейджа в шапке и для публикации на GitHub Pages

Проверка:

```bash
node -v
npm -v
git --version
```

## 1. Скопировать репозиторий

Откройте https://github.com/krwg/schedule

1. Нажмите **Fork** (или **Use this template**, если GitHub его показывает).
2. Создайте репозиторий у себя. Имя можно оставить `schedule` или взять своё, например `my-shifts`.
3. Склонируйте **свою** копию, не исходник автора:

```bash
git clone https://github.com/YOUR_GITHUB/YOUR_REPO.git
cd YOUR_REPO
```

`YOUR_GITHUB` — ваш логин. `YOUR_REPO` — имя вашей копии.

## 2. Создать свой конфиг

Исходный `calendar.config.json` в этом репо — личный график автора. Его нужно заменить.

Windows PowerShell:

```powershell
Copy-Item calendar.config.example.json calendar.config.json
```

macOS / Linux / Git Bash:

```bash
cp calendar.config.example.json calendar.config.json
```

Дальше откройте `calendar.config.json` и заполните поля ниже. Остальные файлы не трогайте.

## 3. Заполнить значения

Ниже рабочий пример. Подставьте свои данные.

Человек: Анна, GitHub `anna`, репозиторий `my-shifts`.  
Пояс: `Europe/Moscow`.  
Цикл: два рабочих дня, два выходных.  
Смена: с 21:00 до 09:00 следующего утра.  
Известный день старта смены: 1 декабря 2026.  
Публиковать с 1 ноября 2026.

### `meta`

```json
"meta": {
  "version": 8,
  "demo": false
}
```

`version` не меняйте. `demo` поставьте `false`, когда график уже ваш.

### `site`

```json
"site": {
  "title": "When I work",
  "shortName": "Shifts",
  "description": "Personal work calendar with a live shift status.",
  "basePath": "/my-shifts/",
  "siteUrl": "https://anna.github.io/my-shifts/",
  "repoUrl": "https://github.com/anna/my-shifts",
  "storagePrefix": "anna-shifts",
  "icsFileName": "my-shifts.ics",
  "prodId": "-//my-shifts//EN",
  "uidHost": "my-shifts",
  "themeColor": "#0A7F6C",
  "ogImage": "og-card.jpg"
}
```

Как выбрать путь:

| Куда публикуете | `basePath` | `siteUrl` |
| --- | --- | --- |
| Проектный сайт, репо `my-shifts` | `/my-shifts/` | `https://anna.github.io/my-shifts/` |
| Сайт пользователя, репо `anna.github.io` | `/` | `https://anna.github.io/` |

Правила:

- `basePath` всегда со слэшами с обеих сторон, либо ровно `/`
- `siteUrl` всегда заканчивается на `/`
- `storagePrefix` — короткое латинское имя без пробелов
- `uidHost` после того, как люди подписались на ICS, лучше не менять

`og-card.jpg` уже лежит в `public/`. Свою картинку 1200×630 можно положить туда же и указать имя в `ogImage`.

### `profile`

```json
"profile": {
  "name": "Анна",
  "github": "anna",
  "headline": {
    "ru": "Когда я работаю",
    "en": "When I work"
  },
  "timezone": "Europe/Moscow",
  "timezoneLabel": "GMT+3 (Europe/Moscow)"
}
```

`github` необязателен. Логин без `@`. Если поля нет, шапка не показывает GitHub и не ходит за аватаром. Свой URL аватара — `avatarUrl`.

`timezone` — имя из [списка IANA](https://en.wikipedia.org/wiki/List_of_tz_database_time_zones), не аббревиатура вроде `MSK`.  
`timezoneLabel` — то, что увидит гость внизу сайдбара.

### `pattern`

```json
"pattern": {
  "type": "2/2",
  "anchorDate": "2026-12-01",
  "workDays": 2,
  "offDays": 2,
  "start": "21:00",
  "end": "09:00",
  "from": "2026-11-01",
  "until": "2028-02-01",
  "note": "Calendar day = shift START."
}
```

Как выбрать даты:

1. `anchorDate` — любой день, **когда смена начинается**. Не утро после ночной смены.
2. От этой даты цикл считается в обе стороны: 2 рабочих, 2 выходных, снова 2 рабочих.
3. `from` — первый день, который сайт показывает.
4. `until` — день, **после** которого ручное окно заканчивается. Движок сам продлит горизонт минимум на 12 месяцев вперёд.
5. `start` и `end` — `ЧЧ:ММ`. Если конец позже начала, смена дневная и заканчивается в тот же день. Если конец раньше или равен началу, смена ночная и заканчивается следующим утром.

Правило дня: календарный день принадлежит смене, которая **в этот день начинается**. День старта или дневная смена — основной цвет. Утро после ночи, если это не старт, — полоска. Утро 2 декабря до 09:00 — всё ещё смена, начавшаяся 1 декабря.

Дежурства живут в массиве `duties` и рисуются жёлтым, по тому же правилу старта и утреннего хвоста:

```json
"duties": [
  { "date": "2026-12-24", "start": "09:00", "end": "18:00" }
]
```

Живой календарь автора оставляет `type` равным `"2/2"`. Новое расписание может взять другой шаблон из лаунчера: `"5/2"`, `"1/3"`, `"dates"` и остальные графики списка.

### `timeOverrides`

Если все смены в одно время, оставьте пустой объект:

```json
"timeOverrides": {}
```

Если конкретный день старта другой:

```json
"timeOverrides": {
  "2026-12-05": { "start": "20:30", "end": "08:30" }
}
```

Проверка сама отвергнет override, если:

- дата не день старта смены
- дата вне `from`…`until`
- время кривое
- override просто повторяет обычные `start`/`end`

### Остальное

```json
"settings": { "weekStartsOn": 1 },
"features": {
  "seasons": true,
  "holidays": true,
  "pwa": true,
  "ics": true
},
"holidays": [
  {
    "id": "new-year",
    "month": 1,
    "day": 1,
    "mark": "tree",
    "title": { "en": "New Year", "ru": "Новый год" }
  }
]
```

`weekStartsOn`: `1` понедельник, `0` воскресенье.  
Любой флаг `features` можно выключить.  
`holidays` можно сделать `[]`. Метка только `"tree"` или `"spark"`.

Полный разбор каждого поля: [CONFIG.md](./CONFIG.md).

Форма вместо ручной правки JSON: `npm run setup`, затем откройте `setup.html` в пути Vite. Чекбоксы включают GitHub, сезоны, праздники, PWA и ICS. Дежурства добавляются строками. Локально форма может записать `calendar.config.json`; иначе скачайте файл и положите в корень.

## 4. Проверить локально

```bash
npm install
npm run validate:schedule
npm test
npm run dev
```

`validate:schedule` должен написать `OK calendar.config.json`. Если нет — в ошибке будет путь поля.

Откройте адрес, который напечатает Vite. Для `basePath: "/my-shifts/"` это обычно:

```text
http://localhost:5173/my-shifts/
```

Что проверить глазами:

- своё имя; GitHub только если поле заполнено
- сегодня смена или нет
- день `anchorDate` отмечен как старт смены
- следующий день цикла тоже старт, если `workDays` = 2
- после двух стартов идут выходные

Если страница пустая, почти всегда не совпал путь: открыт `/`, а в конфиге `/my-shifts/`.

## 5. Выложить на GitHub Pages

1. Закоммитьте конфиг и запушьте в `main` своей копии:

```bash
git add calendar.config.json
git commit -m "Add my calendar config"
git push origin main
```

2. В GitHub откройте репозиторий → **Settings** → **Pages**.
3. **Source**: GitHub Actions.
4. Дождитесь workflow **Deploy GitHub Pages**.
5. Откройте `siteUrl` из конфига.

Первый прогон может попросить разрешить Pages. После включения Actions деплой повторится на каждый push в `main` и примерно раз в 6 часов, чтобы обновить `status.json` и ICS.

На форке визуальные снимки автора не гоняются: они сняты с чужого графика. Unit-тесты проверяют уже ваш конфиг.

## 6. Короткий чеклист

- [ ] свой репозиторий, не `krwg/schedule`
- [ ] `calendar.config.json` скопирован из example и заполнен
- [ ] `demo` = `false`
- [ ] `basePath`, `siteUrl` ваши; `github` и `repoUrl` только если нужны
- [ ] `anchorDate` — день старта смены
- [ ] `npm run validate:schedule` зелёный
- [ ] локально видны свои имя и дни
- [ ] Pages включены через GitHub Actions
- [ ] открывается ваш `siteUrl`

## Если не взлетело

| Симптом | Что проверить |
| --- | --- |
| `validate:schedule` ругается на `anchorDate` | дата вне `[from, until)` |
| override на `non-work-start` | это выходной по циклу, не день старта |
| сайт без стилей / пустой | открыт не тот путь; `basePath` должен совпасть с URL |
| аватар-заглушка | логин `profile.github` |
| workflow красный на тестах | снова `npm test` локально, чините конфиг |
| Pages 404 | Settings → Pages → GitHub Actions, затем повторный push |
| в шапке чужое имя | вы правите не свой `calendar.config.json` или не сделали push |

## Что не нужно править

- `src/**`
- `vite.config.ts`
- `index.html`
- `public/manifest.webmanifest`, `public/sw.js`, `public/status.json`, `public/shifts.ics` — их пишет `npm run prepare:site`

Имя, пояс, график, URL и путь сайта живут только в `calendar.config.json`.

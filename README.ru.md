<div align="center">

# schedule

**Портативный лаунчер личного рабочего календаря и живое расписание [@krwg](https://github.com/krwg).**

[**Открыть календарь автора → krwg.github.io/schedule**](https://krwg.github.io/schedule/)

[![Live](https://img.shields.io/badge/GitHub%20Pages-live-0A7F6C?style=flat-square)](https://krwg.github.io/schedule/)
[![Release](https://img.shields.io/github/v/release/krwg/schedule?style=flat-square)](https://github.com/krwg/schedule/releases)
[![TypeScript](https://img.shields.io/badge/TypeScript-Vite-3178C6?style=flat-square)](./package.json)
[![Launcher](https://img.shields.io/badge/launcher-%5B1.3.0%5D-111111?style=flat-square)](https://github.com/krwg/schedule/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-lightgrey?style=flat-square)](./LICENSE)

<img src="./docs/screenshot-dark.png" alt="When I work — вид месяца, тёмная тема" width="820">

<img src="./docs/screenshot-launcher.png" alt="Лаунчер schedule с предпросмотром календаря" width="820">

[English README](./README.md)

</div>

---

## Что это

**schedule** — это лаунчер. Скачайте его, заполните свой график и получите личный календарь, как у автора:

**[https://krwg.github.io/schedule/](https://krwg.github.io/schedule/)**

Эта страница по-прежнему личный ночной график 2/2 у [@krwg](https://github.com/krwg). Гость видит тот же интерфейс. Лаунчер не превращает этот сайт в общую витрину.

Лаунчер позволяет:

1. Создать папку для файлов расписания.
2. По шагам указать имя, пояс, график, праздники, языки и заголовок сайта.
3. Увидеть тот же календарь, который отдаст GitHub Pages.
4. Опубликовать сайт и открыть ссылку на своё расписание.

Пошагово: **[docs/GUIDE.ru.md](./docs/GUIDE.ru.md)** · [English guide](./docs/GUIDE.md).

## Сделать своё расписание

Обычный путь не требует правок TypeScript.

1. Откройте [релизы](https://github.com/krwg/schedule/releases) и скачайте портативный лаунчер **[1.3.0]**.
2. Запустите его на Windows 10/11 (32 или 64 бита), Linux или macOS 12+.
3. Нажмите **Создать свое расписание** и заполните мастер. Сам лаунчер доступен на русском и английском.
4. На главном экране откройте конфиг, добавьте дежурства, события, больничный или отпуск и опубликуйте на GitHub Pages.
5. Откройте ссылку, которую вернёт лаунчер.

`basePath`, `siteUrl`, `storagePrefix` и `repoUrl` в форме не показываются. Лаунчер заполняет их из ссылки на репозиторий.

Если удобнее репозиторий, а не бинарник:

1. Сделайте форк [krwg/schedule](https://github.com/krwg/schedule).
2. Скопируйте `calendar.config.example.json` в `calendar.config.json` и заполните поля, либо запустите `npm run setup`.
3. Запушьте `main` и включите GitHub Pages через GitHub Actions.

Поля: [docs/CONFIG.md](./docs/CONFIG.md).  
Модули: [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md).

## Что отвечает сайт

Один вопрос: **сейчас смена или нет, и когда это изменится?**

- **Живой статус** — «Работаю» / «Дежурю» / «Не работаю» и обратный отсчёт до миллисекунд.
- **Три вида** — месяц, неделя, день.
- **Дежурства** — жёлтые метки, независимо от цикла.
- **События** — цветные метки с названием.
- **Больничный и отпуск** — полупрозрачная заливка дня, чтобы отсутствие было видно и график не менялся.
- **Языки** — лаунчер выбирает набор, посетитель выбирает один язык в настройках. На сайте есть русский, английский и остальные пакеты из конфига.
- **Темы** — светлая, тёмная или как в системе.
- **Зима** — Авто (ноябрь–февраль в `profile.timezone`), Зима или Выкл.
- **Праздники** — свои даты, российский, европейский или американский набор.
- **Ссылки с состоянием** — `?lang=ru&date=2026-12-01`
- **Embed** — `?embed=1`
- **ICS** — `/shifts.ics` и разовая выгрузка
- **PWA** — «На экран Домой»
- **Часовой пояс** — всегда из `profile.timezoneLabel`

В настройках сайта строка «Расписание было создано через schedule» ведёт в этот репозиторий.

<p align="center">
  <img src="./docs/screenshot-day.png" alt="Вид дня с живой шкалой" width="820">
</p>

## Правило графика автора

В этой поставке стабильный **2/2**, ночная смена **21:00 → 09:00**. Это данные, не константы движка. Меняются `pattern.start`, `pattern.end`, `pattern.anchorDate` и `timeOverrides`.

Правило дня: **календарный день принадлежит смене, которая на нём начинается.** Утро после смены до `end` всё ещё «на линии».

Окно публикации само удлиняется минимум на **12 месяцев вперёд**.

`npm run validate:schedule` проверяет схему и согласованность override. Как добавить override: [CONTRIBUTING](./.github/CONTRIBUTING.md#editing-the-calendar).

Лаунчер также предлагает другие графики: будни 5/2, 6/1, циклы 1/3 и 3/3, вахту 7/7 и плавающий список дат. 5/2 в лаунчере — это понедельник–пятница.

## Модули

```
calendar.config.json     живой календарь автора; форк заменяет этот файл
calendar.config.example.json
src/config/              загрузка, типы, проверка, ключи storage, пути Pages
src/engine/              шаблоны графика, пояс, статус, ICS, сезоны, праздники
src/i18n/                тексты сайта
src/site/                React-календарь
src/setup/               веб-форма для calendar.config.json
src/publish/             status.json, ICS, манифест, service worker, meta в HTML
launcher/                портативный лаунчер Tauri + React, русский и английский
scripts/                 тонкие CLI: проверка, prepare, inject OG, бандл сайта для лаунчера
docs/                    гайды, поля конфига, архитектура
```

Генераторы больше не копируют движок смен. `scripts/prepare.ts` импортирует `src/engine` и `src/publish`.

## Техника

| Слой | Выбор |
| --- | --- |
| UI календаря | React 19 + TypeScript, статика Vite |
| Лаунчер | Tauri 2 + React, портативные бинарники |
| Источник правды | [`calendar.config.json`](./calendar.config.json) |
| Деплой | GitHub Pages через Actions |
| Линт / unit | oxlint, Vitest (`npm test`) |
| Visual | Playwright-снимки на `krwg/schedule` |
| Offline / PWA | генерируемые `manifest.webmanifest` и `sw.js` |
| Status API | [`status.json`](https://krwg.github.io/schedule/status.json) ([дока](./docs/status-api.md)) |
| Календарь | `public/shifts.ics` на каждый деплой / cron ~6ч |

## Разработка

```bash
npm install
npm run validate:schedule
npm test
npm run dev
npm run launcher:ui
npm run build
npm run test:e2e
```

`npm run dev` и `npm run build` сначала вызывают `prepare:site`: status, ICS, манифест и SW пишутся из конфига.

Vite `base` берётся из `site.basePath`. Локальный прод-билд с корня `/` будет сломан, если путь `/schedule/`. Смотри через `npm run dev` или `vite preview`.

Интерфейс лаунчера без оболочки: `npm run launcher:ui`, затем `http://localhost:1420/`.

## Границы шаблона

- Один профиль и одно опубликованное окно. Это не общий график отдела.
- Playwright-снимки в этом репо замораживают личные даты и overrides. Форк с другими датами переснимает скриншоты.
- Живой календарь сохраняет `storagePrefix` `kogda` и ICS-идентичность `when-i-work`, чтобы текущие посетители и подписчики остались на том же календаре.

## Релизы

История в [CHANGELOG.md](./CHANGELOG.md). Следующая публикуемая версия лаунчера и проекта — **[1.3.0]**. В сообщениях коммитов версия пишется как `[1.3.0]`; git-тег — `1.3.0`.

## Лицензия

MIT, см. [LICENSE](./LICENSE). Живой сайт остаётся личным календарём, потому что в конфиге по-прежнему личные данные графика.

Баг или уязвимость: [CONTRIBUTING](.github/CONTRIBUTING.md) и [SECURITY](.github/SECURITY.md).

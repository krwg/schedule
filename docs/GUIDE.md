# Your own schedule with the launcher

The **schedule** launcher builds a personal calendar and publishes it to GitHub Pages. The author's live calendar at [krwg.github.io/schedule](https://krwg.github.io/schedule/) stays a personal instance.

Download launcher **[1.3.1]** from [Releases](https://github.com/krwg/schedule/releases) and run the file for your system. Node.js, a repository fork, and hand-edited JSON are not part of this path.

Русская версия: [GUIDE.ru.md](./GUIDE.ru.md).

## Before you start

- Windows 10/11, Linux x86-64, or macOS 12+
- Git
- a GitHub account
- your roster: a shift-start date, start and end times, and a timezone

On Windows and macOS, run the downloaded file. On Linux, run `chmod +x` first.

## 1. Sign in to GitHub

Click **Sign in with GitHub** and confirm the account in the browser. The launcher opens the profile and looks for a repository named `schedule`.

If the calendar is already published, the main button is **Download calendar**. If the repository does not exist yet, the button is **Create your schedule**.

## 2. If the calendar already exists

1. Click **Download calendar**.
2. Choose an empty folder. Do not use Documents, Desktop, Downloads, the home folder, or a drive root.
3. The launcher downloads `https://github.com/YOUR_LOGIN/schedule` into that folder.
4. Open the config, edit the roster, and click **Save**.
5. Click **Update on GitHub**. Only `calendar.config.json` is sent.

## 3. If the calendar does not exist yet

1. Click **Create your schedule**.
2. Fill the wizard: name, roster, timezone, holidays, languages, and site title.
3. Check the preview. It is the same calendar the link will open.
4. Add duties, events, sick leave, or vacation if you need them.
5. Choose an empty folder for the site files.
6. Click **Publish and get the link**. The launcher creates the `schedule` repository, uploads the site, turns on Pages, and shows a step log.
7. Open the link, `https://YOUR_LOGIN.github.io/schedule/`.

The launcher fills `basePath`, `siteUrl`, `storagePrefix`, and `repoUrl`.

## 4. What to check on the site

- your name
- whether today is a shift
- the shift-start day is marked as a start
- sick leave replaces the day mark with red, vacation uses orange, and the day stays translucent

## If it failed

| Symptom | What to do |
| --- | --- |
| The launcher asks you to sign in again | Click **Sign in with GitHub** and finish the browser login |
| The folder is refused | Choose an empty folder outside Documents, Desktop, and Downloads |
| The log shows a write error | The account needs permission to change files in the `schedule` repository |
| The Pages link does not open yet | Wait a minute and refresh: the first deploy turns Pages on |

Config fields, if you open the downloaded file: [CONFIG.md](./CONFIG.md).

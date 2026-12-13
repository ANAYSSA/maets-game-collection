# Maets

Video game collection tracker (WT2 Project Idea #24, Group SE-2507), built for Assignment 1 using only Node.js built-in modules.

- Repository: https://github.com/ANAYSSA/maets-game-collection
- Live demo: https://maets-lyart.vercel.app

## Team

- Arnur Marat
- Anuar Muratbay
- Mukhammad Makhan
- Aidos Zholmyrzaev

## Run

```bash
npm start
```

For auto-reload during development:

```bash
npm run dev
```

The server listens on `process.env.PORT` or `3000` (`http://localhost:3000`).

## Structure

```text
maets/
├── server.js
├── package.json
├── README.md
├── modules/
│   ├── http-helpers.js
│   ├── logger.js
│   ├── router.js
│   ├── static.js
│   ├── storage.js
│   └── validation.js
├── data/
│   └── games.json
├── public/
│   ├── index.html
│   ├── style.css
│   ├── app.js
│   ├── covers/
│   ├── fonts/
│   └── img/
└── logs/
    └── requests.log
```

## API

- `GET /api/games` — return all games
- `GET /api/games?q=balatro&platform=PC&genre=RPG&status=playing` — search by title, developer, or genre and filter by platform, genre, or status
- `GET /api/games/:id` — return one game by id (`404` if not found)
- `POST /api/games` — validate JSON body and add a new game (`201`, or `400` on invalid input)

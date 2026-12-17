# Maets

Video game collection tracker (WT2 Project Idea #24, Group SE-2507), built with Express.js and a layered backend architecture using JSON file storage (`data/games.json`).

- Repository: https://github.com/ANAYSSA/maets-game-collection
- Live demo: https://maets-lyart.vercel.app

## Team

- Arnur Marat
- Anuar Muratbay
- Mukhammad Makhan
- Aidos Zholmyrzaev

## Run

```bash
npm install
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
├── app.js
├── api/
│   └── index.js
├── routes/
│   └── games.routes.js
├── controllers/
│   └── games.controller.js
├── services/
│   └── games.service.js
├── repositories/
│   └── games.repository.js
├── middleware/
│   ├── logger.js
│   ├── validateGame.js
│   ├── notFound.js
│   └── errorHandler.js
├── data/
│   └── games.json
├── public/
│   ├── index.html
│   ├── 404.html
│   ├── style.css
│   ├── app.js
│   ├── ambient.js
│   ├── covers/
│   ├── fonts/
│   └── img/
└── logs/
    └── requests.log
```

## API

- `GET /api/games` — list games with filters (`platform`, `genre`, `status`), search (`search` or alias `q`), sorting (`sort`: `title`, `releaseYear`, `rating`, `hoursPlayed`, `addedAt`; `order`: `asc`, `desc`), and pagination (`page`, `limit`)
- `GET /api/games/stats` — collection totals, genres, currently playing games, and backlog list
- `GET /api/games/:id` — get one game by ID (`200`, `404`)
- `POST /api/games` — create a new game (`201`, `400`, `409`)
- `PUT /api/games/:id` — replace an existing game while preserving `id` and `addedAt` (`200`, `400`, `404`, `409`)
- `PATCH /api/games/:id` — partially update a game with merged validation (`200`, `400`, `404`, `409`)
- `DELETE /api/games/:id` — delete a game (`204` empty body, `404`)

# CYBER VAULT: The Last Firewall

A polished, lightweight full-stack puzzle game for a college Prompt-a-Game competition.

## Project Overview

You are trapped inside a futuristic cyber-security vault. Clear five fictional security challenges, unlock the AI Core, and submit your score to a MySQL-backed global leaderboard.

## Features

- Futuristic responsive cyber-security UI
- Username validation
- Five playable levels
- Randomized pattern questions
- Fictional four-digit Code Lock
- Procedurally generated solvable Firewall Maze
- Keyboard and touch maze controls
- Increasing-difficulty Memory Hack
- Final AI Core challenge connected to run data
- Unified scoring, penalties, time bonuses and accuracy
- Total completion-time tracking
- Web Audio API sound effects with session toggle
- Express REST API
- MySQL leaderboard
- Backend validation and parameterized SQL
- Graceful leaderboard/database failure handling
- Mobile, tablet and desktop layouts
- Keyboard accessibility and visible focus states

## Tech Stack

- HTML5
- CSS3
- Vanilla JavaScript
- Node.js
- Express.js
- MySQL
- mysql2
- dotenv

## Folder Structure

```text
cyber-vault/
├── server.js
├── package.json
├── .env.example
├── .gitignore
├── database/
│   └── schema.sql
├── public/
│   ├── index.html
│   ├── style.css
│   ├── script.js
│   └── assets/
└── README.md
```

## Requirements

- Node.js 18+ recommended
- MySQL 8+ recommended
- VS Code

## Installation

### 1. Open the project

Open this `cyber-vault` folder in VS Code.

### 2. Install packages

```bash
npm install
```

### 3. Start MySQL

Make sure the MySQL server is running.

### 4. Create the database

Run `database/schema.sql` in MySQL Workbench, the MySQL CLI, or another MySQL client.

The script creates:

```text
cyber_vault
└── game_results
```

### 5. Configure environment variables

Create a file named `.env` beside `server.js`.

Copy the values from `.env.example` and enter your local MySQL password.

Example:

```env
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=cyber_vault
DB_PORT=3306
PORT=3000
```

Do not commit `.env`.

### 6. Start the game

```bash
npm start
```

Open:

```text
http://localhost:3000
```

## Game Flow

```text
START SCREEN
    ↓
USERNAME
    ↓
LEVEL 1: PATTERN BREAKER
    ↓
LEVEL 2: CODE LOCK
    ↓
LEVEL 3: FIREWALL MAZE
    ↓
LEVEL 4: MEMORY HACK
    ↓
FINAL LEVEL: AI CORE
    ↓
MISSION COMPLETE
    ↓
GLOBAL LEADERBOARD
```

## Scoring

The game maintains:

- Base score
- Penalties
- Time bonus
- Level completion bonuses
- Accuracy
- Final score

The final score cannot become negative.

## API Documentation

### GET /api/health

Checks the Express-to-MySQL connection.

Successful response:

```json
{
  "status": "ok"
}
```

### GET /api/leaderboard

Returns the top 10 runs, sorted by highest score and then fastest completion time.

### GET /api/leaderboard/:username

Returns recorded runs for one username.

### POST /api/game-result

Stores:

```json
{
  "username": "ADARSH",
  "score": 2310,
  "completion_time": 225,
  "level_reached": 5,
  "accuracy": 92.5
}
```

The server validates all fields before inserting them.

## Database Structure

`game_results` contains:

| Field | Type | Purpose |
|---|---|---|
| id | INT UNSIGNED | Primary key |
| username | VARCHAR(20) | Player callsign |
| score | INT UNSIGNED | Final score |
| completion_time | INT UNSIGNED | Total run time in seconds |
| level_reached | TINYINT UNSIGNED | Highest level reached |
| accuracy | DECIMAL(5,2) | Overall accuracy percentage |
| created_at | TIMESTAMP | Result timestamp |

## Troubleshooting

### MySQL is not running

Start your MySQL service and restart the Node server.

### Incorrect MySQL password

Check `.env` and make sure `DB_PASSWORD` matches your local MySQL user.

### Database does not exist

Run `database/schema.sql` before launching the game.

### Port 3000 is already in use

Change `PORT` in `.env`, for example:

```env
PORT=3001
```

Then open `http://localhost:3001`.

### npm installation problems

Check your Node.js and npm versions:

```bash
node -v
npm -v
```

Then run:

```bash
npm install
```

### Leaderboard is offline

The game remains playable even when the database/API is unavailable. Start MySQL and refresh/restart the server to restore leaderboard functionality.

## Security Notes

This is a fictional local competition game, not a real security tool.

The project does not implement:

- Real hacking
- Exploits
- Malware
- Credential theft
- Real authentication
- Attacks against external systems

Database queries use parameterized statements, database credentials stay server-side, and incoming game-result values are validated.

## Future Improvements

- Multiplayer mode
- Authentication
- Online hosted leaderboard
- More challenge types
- Achievements and badges
- Tournament mode
- Difficulty selection
- Admin scoreboard
- Persistent player profiles

Cyber Vault Game Deployment

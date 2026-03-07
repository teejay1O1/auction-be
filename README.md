# Cricket Auction Backend

A real-time backend engine for conducting live cricket player auctions, built with Node.js, Express, MongoDB, Redis, and Socket.IO.

## Features
- **User Authentication**: JWT-based login and registration.
- **League Management**: Create leagues, select tournaments (e.g., IPL), generate join codes, and participate.
- **Real-time Auction**: Socket.IO powered live bidding with real-time timers and state management backed by Redis.
- **Dynamic Max Bid Math**: Calculates the active budget remaining per user taking into account roster size requirements.

## Tech Stack
- **Node.js + Express**: REST API and routing.
- **MongoDB + Mongoose**: Data persistence for users, tournaments, and leagues.
- **Redis**: Fast, in-memory caching for live auction state (supports horizontal scaling via socket.io-redis adapter).
- **Socket.IO**: Real-time bidirectional event-driven communication.

## Setup Instructions

1. **Clone the repository** (if applicable) and navigate to the project directory:
   ```bash
   cd cricket-auction-backend
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Environment Setup**:
   Ensure you have a `.env` file in the root directory (based on `.env.example`).
   ```env
   PORT=5000
   MONGO_URI=mongodb://localhost:27017/cricket-auction
   REDIS_URL=redis://localhost:6379
   JWT_SECRET=super_secret_jwt_key_here
   ```
   *Make sure you have MongoDB and Redis running locally, or replace the URIs with your cloud instances.*

4. **Seed Database**:
   Populate the database with initial tournament and player data:
   ```bash
   node scripts/seed.js
   ```

5. **Start the Server**:
   ```bash
   npm start
   # Or for development:
   npm run dev
   ```

## REST API Endpoints

### Auth
- `POST /api/auth/register`: Register a new user (`name`, `email`, `password`)
- `POST /api/auth/login`: Login user (`email`, `password`)

### Tournaments
- `GET /api/tournaments`: List all available seeded tournaments

### Leagues
- `POST /api/leagues`: Create a league (`tournamentId`, `auctionDateTime`) - *Auth Required*
- `POST /api/leagues/join`: Join a league via code (`joinCode`) - *Auth Required*
- `GET /api/leagues/:leagueId`: Get league details - *Auth Required*
- `PUT /api/leagues/:leagueId/start`: Owner starts the auction - *Auth Required*
- `GET /api/leagues/:leagueId/auction/state`: Get active auction state - *Auth Required*

## Socket.IO Events

### Client -> Server
- `join_auction`: `{ leagueId }` - Used joining a room (must pass token during connection handshake)
- `place_bid`: `{ leagueId, playerId, bidAmount }`
- `chat_message`: `{ leagueId, message }`
- `disconnect_from_auction`: `{ leagueId }`

### Server -> Client
- `auction_started`: Indicates the owner started the auction
- `new_player`: Sends the next player to be auctioned, along with the user's personal `userMaxBid`.
- `bid_placed`: Broadcasts a new valid bid and resets the timer.
- `bid_error`: Broadcasts error if bid is invalid.
- `player_sold`: Broadcasts winner.
- `player_unsold`: Broadcasts if timer expires with no bids.
- `auction_ended_round1`: Indicates all players presented at least once.
- `chat_message`: Multicasts user chat.

## License
MIT

# StudyTalk

StudyTalk is a React/Vite landing page with a Spring Boot API foundation for private student accounts. The existing skeuomorphic homepage is preserved. Account registration, login, generated student usernames, basic profiles, and username search use the API. Local development uses H2; MySQL is available for a persistent database setup.

## Current implementation status

Implemented and verified by automated tests:

- Responsive homepage, mobile navigation, light/dark theme, and authenticated workspace.
- Student registration and login with BCrypt password hashing.
- System-generated usernames; email and password hashes are excluded from profile responses.
- Short-lived JWT access tokens and protected profile/search endpoints.
- Profile display name, bio, and visibility settings.
- Authenticated username-prefix search and profile editing in the workspace.
- Private one-to-one random-match voice/video calls with opt-in queueing, authenticated STOMP signaling, WebRTC, mute/camera controls, and disconnect cleanup.
- Persistent per-user call history, friend requests with accept/reject, block-aware friendships, private one-to-one and group chats, emoji, voice notes, and media/document sharing.
- Flyway schema and environment-driven MySQL/CORS configuration (migration exercised by the H2 integration-test profile).

Not implemented yet: password reset/email delivery, read receipts, dedicated study-material libraries, and notifications.

## Technology

- Frontend: React 18, Vite 5, custom CSS.
- Backend: Java 17+, Spring Boot 3.3, Spring Security, Spring Data JPA, Flyway, STOMP over WebSocket.
- Database: file-based H2 for local development; MySQL 8 for a persistent setup.
- Authentication and calls: BCrypt, signed JWT access tokens, authenticated WebSocket signaling, and browser WebRTC.

## Prerequisites

For the local development setup, install these tools on the computer that will run StudyTalk:

- Windows 10/11 with PowerShell (the commands below use Windows paths).
- Node.js 20 or newer, which includes npm.
- JDK 17 or newer.
- Apache Maven 3.8 or newer.

**MySQL is not required for the local setup.** The included `local` profile uses H2 and downloads its Java dependencies through Maven. Use MySQL only if you want to run the default, MySQL-backed configuration.

### Install on a new Windows laptop

If `winget` is available, open PowerShell and install the prerequisites:

```powershell
winget install --id OpenJS.NodeJS.LTS --exact
winget install --id EclipseAdoptium.Temurin.17.JDK --exact
winget install --id Apache.Maven --exact
```

If `winget` is unavailable, install the same tools from their official download pages:

- [Node.js](https://nodejs.org/en/download/)
- [Eclipse Temurin JDK 17](https://adoptium.net/temurin/releases/?version=17)
- [Apache Maven](https://maven.apache.org/download.cgi)

After installation, close and reopen PowerShell or VS Code so the updated `PATH` is loaded. Verify that all commands are available:

```powershell
node --version
npm --version
java -version
mvn -version
```

The project dependencies do not need to be installed manually. Running `npm install` downloads the frontend packages listed in the root `package.json`; running Maven downloads the backend libraries listed in `backend\pom.xml`. Both commands need internet access the first time they run. The downloaded files are stored locally, so later runs can reuse them.

If you are using macOS or Linux, install the same minimum versions using your OS package manager or the official links above. The project commands in the next section are PowerShell commands and need equivalent shell syntax on those systems.

## Run from the VS Code terminal

1. Copy or clone the complete project folder to the laptop. Open that folder in VS Code (**File → Open Folder...**), then open a terminal with **Terminal → New Terminal**. The terminal should start in the project root (the folder containing `package.json` and `backend`).
2. In the first terminal, start the API with the local H2 development profile. Maven downloads the backend dependencies on the first run; no MySQL installation or database credentials are needed:

   ```powershell
   $env:SPRING_PROFILES_ACTIVE = "local"
   mvn -f backend\pom.xml spring-boot:run
   ```

3. Open a second terminal (**Terminal → New Terminal**). Install frontend dependencies once, then start the Vite development server:

   ```powershell
   npm install
   npm run dev
   ```

4. Open the local URL printed by Vite (usually `http://localhost:5173`) in your browser. Keep both terminals running while using the app; press `Ctrl+C` in each terminal to stop its server.

The local profile uses a local-only JWT signing key and a file-based H2 database. For MySQL-backed development, configure the database and environment variables described below, then start the API without setting `SPRING_PROFILES_ACTIVE`.

## Database setup

Create a database account with permission to create/use the `studytalk` database, or create the database yourself and grant that account access. The default JDBC URL creates the database if the account has permission. Flyway applies the schema migration on backend startup.

Configure these environment variables before starting the API:

| Variable | Required | Default / purpose |
|---|---:|---|
| `DB_URL` | No | `jdbc:mysql://localhost:3306/studytalk?createDatabaseIfNotExist=true&useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC` |
| `DB_USERNAME` | No | `studytalk` |
| `DB_PASSWORD` | Yes for a password-protected MySQL account | MySQL account password |
| `JWT_SECRET` | Yes | At least 32 bytes; keep stable and private. Prefix with `base64:` to provide Base64-encoded key bytes. |
| `JWT_EXPIRATION_MS` | No | `900000` (15 minutes; minimum 60000) |
| `SERVER_PORT` | No | `8080` |
| `CORS_ALLOWED_ORIGINS` | No | `http://localhost:5173,http://127.0.0.1:5173` |
| `STORAGE_LOCATION` | No | `./uploads` (reserved for future study-material storage; private chat attachments are stored in the database) |
| `TURN_URLS` | No | Comma-separated `turn:` or `turns:` relay URLs. Without TURN, some networks cannot establish peer-to-peer calls. |
| `TURN_SHARED_SECRET` | Required when TURN is configured | Private coturn REST shared secret; only the backend uses it to issue short-lived call credentials. |
| `TURN_CREDENTIAL_TTL_SECONDS` | No | Temporary TURN credential lifetime; default `3600`, range 300–86400 seconds. |

PowerShell example (replace the database account details and set a persistent secret in your deployment environment):

```powershell
$env:DB_USERNAME = "studytalk"
$env:DB_PASSWORD = "replace-with-your-local-db-password"
$env:JWT_SECRET = "replace-with-a-private-random-secret-at-least-32-bytes"
mvn -f backend\pom.xml spring-boot:run
```

For a local preview without MySQL credentials or a pre-configured JWT secret, run the API with the included file-based H2 development profile:

```powershell
$env:SPRING_PROFILES_ACTIVE = "local"
mvn -f backend\pom.xml spring-boot:run
```

The local profile uses an intentionally insecure, local-only JWT signing key and stores development data in `backend\studytalk-local.mv.db`. Never use this profile or key in production. It does not change or replace the MySQL configuration used by the default profile.

Never commit real credentials. Production deployments must use TLS, a strong private JWT secret, and restricted database permissions. Changing the JWT secret invalidates all existing access tokens.

## Frontend setup

The frontend application and entry HTML are in `frontend/`. The npm manifest and Vite configuration stay at the project root, so the existing root-level commands are unchanged.

From the project root:

```powershell
npm install
npm run dev
```

The API defaults to `http://localhost:8080`. To use another API host, set `VITE_API_BASE_URL` in a root `.env` file before starting Vite, for example:

```text
VITE_API_BASE_URL=http://localhost:8080
```

Vite environment values are public to browser clients; never put secrets in `VITE_*` variables.

## API currently available

- `POST /api/auth/register` — JSON `{ "email", "password", "displayName" }`; password must contain at least 12 characters and no more than 72 UTF-8 bytes.
- `POST /api/auth/login` — JSON `{ "email", "password" }`.
- `GET /api/me` — authenticated student's own profile.
- `PATCH /api/me` — authenticated profile update: `{ "displayName", "bio", "visibility" }`; visibility is `USERNAME` or `PUBLIC`.
- `GET /api/users?query=ST-...` — authenticated prefix search by generated username; returns at most 20 results and never returns email addresses.
- `GET /api/friends` — accepted friends, incoming/outgoing requests, and accounts you blocked.
- `POST /api/friends/requests` — send a friend request with JSON `{ "username": "ST-..." }`.
- `POST /api/friends/requests/{id}/accept` and `/reject` — recipient-only request decisions. Rejected requests do not block later requests.
- `POST /api/friends/{username}/block` and `/unblock` — manage blocks; blocking removes any friendship and pending request, prevents new requests, and disables chat and matching.
- `GET /api/chat/{username}/messages` — retrieve up to 100 recent messages in an accepted friendship.
- `POST /api/chat/{username}/messages` — send multipart `text` and/or `file` to an accepted friend.
- `GET /api/chat/messages/{id}/attachment` — retrieve a message attachment; access requires a current, unblocked friendship.
- `GET /api/groups` — list groups you belong to.
- `POST /api/groups` — create a private group with JSON `{ "name": "...", "members": ["ST-..."] }`; invitees must be accepted, unblocked friends. Groups allow up to 50 members.
- `POST /api/groups/{id}/members` — group creator adds one or more accepted friends in a single request.
- `DELETE /api/groups/{id}/members/me` — leave a group (the creator cannot leave).
- `GET /api/chat/groups/{id}/messages` and `POST /api/chat/groups/{id}/messages` — read/send messages and attachments as a member.
- `GET /api/calls/ice-servers` — authenticated STUN configuration and, when configured, short-lived TURN credentials.
- `GET /api/calls/logs` — the authenticated student's latest 100 completed calls, with generated usernames and friendship/block state.
- `POST /api/calls/logs/{id}/friend` — send a friend request to the other participant in a completed call.
- `POST /api/calls/logs/{id}/block` — block the other participant, remove the friendship, and prevent either account from being matched together again.
- `POST /api/calls/logs/{id}/unblock` — remove your block for that participant.

Authenticated API calls use `Authorization: Bearer <accessToken>`. Access tokens are short-lived and held in the browser's session storage; when a token expires, the frontend signs the user out. There is no refresh-token or password-reset flow yet.

## Random-match calls

From the signed-in workspace, choose **Calls → Find a study partner**. The first student waits in the matchmaking queue; the next signed-in student who opts in is paired. Matching is random among waiting students, requires both participants to opt in, and does not expose email addresses. Camera and microphone permission are requested after a partner is found. Choose video or audio-only before joining. Calls end when either participant leaves or disconnects.

The **Call log** lists completed calls for the signed-in account, including the other student's generated username, date, and duration. **Add friend** sends a request. The recipient can accept it in **Friends** to enable private chat, or reject it without blocking future requests. **Block** is account-specific, removes any friendship and pending request, and excludes that pair from future random matches. Blocked accounts cannot send friend requests or use chat. Manage blocks in **Friends** or unblock from a call-log entry.

The **Chats** section is available only for accepted, unblocked friends. It supports text, emoji, images, GIF files (up to 20 MB), documents (PDF, text, ZIP, and common Office formats), audio, recorded voice notes, and video. Other attachments are limited to 15 MB. Files are selected from the device and stored in the database; no external GIF search provider is used.

The **Groups** section lets you create private groups with accepted friends, up to 50 people. The creator can add more accepted friends, while members can leave; only members can read and post group messages. Group chat supports the same emoji, GIF, media, and document features as private chats. The emoji picker inserts emoji into a message, and the GIF button selects a GIF file from the device (up to 20 MB). Messages refresh automatically; real-time delivery and read receipts are not implemented.

The API authenticates STOMP `CONNECT` frames with `Authorization: Bearer <accessToken>` at `ws://localhost:8080/ws`. `/app/call.join`, `/app/call.leave`, and `/app/call.signal` are the only permitted client-send destinations; each user's call events are delivered to `/user/queue/call`. The queue and call state are in memory, so run a single API instance; restarting it ends any current calls.

Google's public STUN server is used by default. STUN alone does not work through every firewall/NAT. For reliable production calls, configure a coturn-compatible server using `TURN_URLS` and a private `TURN_SHARED_SECRET`; the API returns short-lived, per-user TURN REST credentials from the authenticated ICE-server endpoint. Use HTTPS/WSS in production and test calls from separate devices/networks. Browser camera/microphone access requires localhost or a secure HTTPS origin.

To try matching locally, sign in to two separate browser profiles with different accounts, open **Calls** in both, and select **Find a study partner** in each. Allow the requested media permissions. A single logged-in browser cannot match itself.

Dedicated study-material libraries are not implemented. Attachments are shared in accepted one-to-one and group chats.

## Testing

Run the frontend production build:

```powershell
npm run build
```

Run backend integration tests against an isolated in-memory H2 database. A live MySQL connection still needs to be configured and verified separately:

```powershell
mvn -f backend\pom.xml test
```
#   S t u d y T a l k 
 
 
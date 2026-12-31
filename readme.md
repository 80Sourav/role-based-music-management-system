# Role-Based Music Management System

Orbit is a React music player backed by Express, MongoDB, and ImageKit. Listeners can browse tracks and build playlists, artists can publish music, and admins can review artist requests.

## Features

- Register, log in, and log out.
- Hash passwords with bcrypt.
- Authenticate requests using JWT cookies.
- Search, play and like tracks, follow artists, and revisit listening history.
- Manage the play queue, crossfade between tracks and set a sleep timer.
- Restore the previous queue and position on the same browser.
- Upload track and album artwork, or use an existing image URL.
- Manage public and private playlists, artist uploads, and albums.
- Review artist requests and moderate tracks as an admin.
- Upload MP3 and WAV audio files to ImageKit.
- Validate audio type and reject empty files or files larger than 10 MB.
- Store music metadata in MongoDB and associate each track with its artist.
- Fetch a list of available tracks with artist information.

## Player controls

Open a song’s **⋯** menu to choose **Play next** or **Add to queue**. If the song is already upcoming, Orbit moves it to the requested position. Open the queue icon on the right of the player to reorder, play, remove or clear upcoming tracks. Clearing the queue leaves the current song playing.

- **Crossfade** overlaps songs for up to 7 seconds by default. Set the slider from 0 (off) to 12 seconds. Orbit keeps the original speed, shortens fades for short songs and falls back to normal playback if the browser cannot mix audio.
- **Resume** restores the queue and playback position paused. Press Play to continue. Orbit stores track IDs, position and the crossfade setting per account in this browser. Deleted tracks are skipped during restore.
- **Sleep timer** pauses playback after 5, 10, 15, 30, 45 or 60 minutes. Choose **End of track** to stop before the next song, even with repeat enabled. Choose **Off** to cancel. Timers apply to the current session.

## Tech Stack

| Technology | Purpose |
| --- | --- |
| React, Vite, and Axios | Browser UI and API calls |
| Node.js and Express 5 | Backend runtime and API |
| MongoDB and Mongoose | Data storage and models |
| JSON Web Token | Authentication |
| bcryptjs | Password hashing |
| Multer | Multipart file handling and validation |
| ImageKit | Audio and cover storage |
| Sharp | Cover decoding, resizing and WebP conversion |
| Node.js test runner | Security, session, upload and player tests |

## Project Structure

| Path | Purpose |
| --- | --- |
| `backend/server.js`, `backend/app.js` | Start the server and mount the API |
| `backend/config/` | Load and validate the environment and connect to MongoDB |
| `backend/routes/`, `backend/controllers/` | Define endpoints and handle requests |
| `backend/middleware/` | Check origins, rate limits, permissions and uploads, and handle errors |
| `backend/models/`, `backend/services/` | Manage data, sessions, reset tokens and ImageKit files |
| `backend/scripts/` | Run server-side maintenance commands |
| `frontend/src/` | Orbit's React components, audio player, styles and Axios client |
| `backend/test/`, `backend/integration/`, `frontend/test/` | Test the API, database behavior and player |

## Getting Started

Use Node.js 24 and npm. The backend and frontend each have their own package and lockfile.

**Upgrading an existing checkout** — Move your old root `.env` to `backend/.env` without overwriting any existing file there. Compare it with `backend/.env.example`. Run `npm ci` inside each package. Existing accounts and music stay in MongoDB. Sign in again after upgrading because sessions now have a server-side ID.

### 1. Clone the repository

```bash
git clone https://github.com/80Sourav/role-based-music-management-system.git
cd role-based-music-management-system
```

### 2. Install the API

```bash
cd backend
npm ci
```

### 3. Configure the backend

For a new checkout, copy `.env.example` to `.env` inside `backend/`. In PowerShell, use `Copy-Item .env.example .env`.

- Set `MONGO_URI` to your MongoDB connection string. The example uses a local database.
- Generate a random `JWT_SECRET` with the command below. The API requires at least 32 bytes.
- Set `IMAGEKIT_KEY` to the private ImageKit key used for audio and artwork.

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Keep these values on the server. Never add them to `frontend/`, a `VITE_*` variable, a commit or a support screenshot.

### 4. Start the API

```bash
npm run dev
```

The local API listens on `http://127.0.0.1:3000` after connecting to MongoDB. If you change the local port, update the proxy target in `frontend/vite.config.js`.

### 5. Start Orbit

Leave the API running. From the repository root in a second terminal, run

```bash
cd frontend
npm ci
npm run dev
```

Open the local URL shown by Vite. The dev server forwards `/api` to Express on port 3000. Register an account or sign in with your username or email.

An empty database starts with no tracks. Request artist access during registration or from the account menu. An existing admin can approve the request on the **Admin** page. Refresh the artist's page after approval, then use **Upload** to add an MP3 or WAV file.

## Deployment

1. Set the API service root to `backend/`. Install with `npm ci --omit=dev` and start with `npm start`. Set the three secrets in the service environment along with `NODE_ENV=production` and `FRONTEND_URL=https://music.example.com`. Replace the example with your exact public HTTPS origin. The service uses the host's `PORT`.
2. In `frontend/`, run `npm ci` and `npm run build`. Publish only `frontend/dist/`. Reverse proxy `/api/` on the same HTTPS origin to Express, preserving the path, Origin and cookies. The API uses secure HttpOnly cookies in production.
3. Leave `TRUST_PROXY_HOPS=0` for direct connections. Set it to the exact number of trusted proxy hops only when clients cannot bypass those proxies and the edge replaces untrusted forwarding headers.

Requests are limited per IP and API process. The limits are 300 API calls per minute, 15 credential or profile operations per 15 minutes and 20 multipart uploads per 15 minutes. Use a shared rate-limit store or equivalent edge limits when running multiple instances.

## Account recovery

Orbit uses administrator-assisted recovery. The public endpoint gives the same instructions for every account. It never returns a token. There is no email provider configured.

After verifying the account owner's identity, a server operator can issue a token in a private interactive terminal from `backend/`.

```bash
npm run reset:issue -- listener@example.com
```

Deliver the token privately to the verified owner. They can enter it under **Forgot password?** within 15 minutes. Issuing a replacement invalidates the previous token. Password resets sign the account out.

## API Reference

Use `http://127.0.0.1:3000` locally. Orbit sends its cookies through the same-origin proxy. For non-browser POST, PATCH and DELETE requests without an Origin, include the header `X-Orbit-Client: 1`. The JSON body limit is 32 KiB.

Access cookies last 15 minutes. Refresh cookies rotate and last seven days. Each account has one active session. Signing in on another device replaces the previous session. The server checks the current role on protected requests.

### Authentication — `/api/auth`

| Method | Endpoint | Description |
| --- | --- | --- |
| POST | `/register` | Register a user. Accepts `username`, `email`, and `password`. Set `requestArtist` to `true` to request artist access. |
| POST | `/login` | Log in using `username` or `email`, and `password`. |
| POST | `/refresh` | Rotate the refresh token and issue new cookies. |
| POST | `/logout` | Revoke the session and clear both cookies. |
| GET | `/me` | Read the signed-in user's profile. |
| PATCH | `/me` | Edit username or email. Changing email requires `currentPassword`. |
| PATCH | `/me/password` | Supply `currentPassword` and `newPassword`. |
| POST | `/forgot-password` | Get recovery instructions. |
| POST | `/reset-password` | Supply a single-use `token` and `newPassword`. |

New passwords must contain at least 8 characters and fit in 72 UTF-8 bytes. The following example registers a listener.

```json
{
  "username": "sourav",
  "email": "sourav@example.com",
  "password": "your-password"
}
```

New accounts start with the `user` role. An approved artist request changes that role to `artist`.

### Music — `/api/music`

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/` | Signed-in users | Fetch a page of tracks, including artist details. |
| POST | `/queue` | Signed-in users | Look up up to 100 track IDs in `ids` to restore a queue. |
| POST | `/upload` | Artist or admin | Upload a track and save its metadata. |

For `POST /api/music/upload`, send both fields in a `multipart/form-data` request.

- `title` — the track title.
- `music` — one MP3 or WAV audio file (maximum 10 MB).

The upload middleware checks the file extension, MIME type, and audio header before accepting the file.

### Cover images

Artists can include one optional `cover` file with a track or album. Use multipart form data on `POST /api/music/upload`, `PATCH /api/music/:id`, `POST /api/albums` or `PATCH /api/albums/:id`. The existing ownership checks apply. JSON edits and the `coverImage` URL field remain supported. An uploaded file takes precedence over a URL. Send an empty `coverImage` to remove artwork.

Orbit accepts JPEG, PNG and WebP files up to 5 MiB and 25 megapixels. The server converts them to WebP with a maximum edge of 1200 pixels, then stores them using the existing ImageKit configuration.

## Run Tests

Run these commands from the repository root after installing both packages.

```bash
npm --prefix backend test
npm --prefix backend run test:integration
npm --prefix frontend test
npm --prefix frontend run build
```

The integration suite downloads a MongoDB binary on its first run and starts a temporary local database. Set `MONGOMS_VERSION` to use another compatible version. Tests use no live account or ImageKit credentials.

## Author

**Sourav Sahu**  
[GitHub: @80Sourav](https://github.com/80Sourav)

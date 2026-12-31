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
| Node.js test runner | Upload and player tests |

## Project Structure

| Path | Purpose |
| --- | --- |
| `frontend/src/` | Orbit's React components, audio player, styles, and Axios client |
| `server.js` and `src/app.js` | Start Express and register API routes |
| `src/Routes/` and `src/Controller/` | Handle API requests |
| `src/Middleware/` | Check permissions and validate uploads |
| `src/models/`, `src/db/` and `src/service/` | Manage MongoDB data and ImageKit files |
| `test/` | Run upload validation tests |

## Getting Started

Use Node.js 24 and npm to run the API and frontend in two terminals.

### 1. Clone the repository

```bash
git clone https://github.com/80Sourav/role-based-music-management-system.git
cd role-based-music-management-system
```

### 2. Install backend dependencies

```bash
npm ci
```

### 3. Configure environment variables

Create a `.env` file in the project root. Keep all three values on the server.

```env
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_long_random_secret
IMAGEKIT_KEY=your_imagekit_private_key
```

Keep your real credentials private. Do not commit the `.env` file.

### 4. Run the server

```bash
node server.js
```

The API runs at `http://localhost:3000`.

### 5. Start Orbit

Leave the API running. From the repository root in a second terminal, run

```bash
cd frontend
npm ci
npm run dev
```

Open the local URL shown by Vite. The dev server forwards `/api` to Express on port 3000. Register an account or sign in with your username or email.

An empty database starts with no tracks. Request artist access during registration or from the account menu. An existing admin can approve the request on the **Admin** page. Refresh the artist's page after approval, then use **Upload** to add an MP3 or WAV file.

To check the production build, run `npm run build` and `npm run preview` in `frontend/`. When hosting the built app, serve `frontend/dist/` over HTTPS and route `/api` to Express on the same origin.

## API Reference

All endpoints are relative to `http://localhost:3000`. The server sets HttpOnly access and refresh cookies. The Axios client sends both cookies and refreshes expired sessions.

### Authentication — `/api/auth`

| Method | Endpoint | Description |
| --- | --- | --- |
| POST | `/register` | Register a user. Accepts `username`, `email`, and `password`. Set `requestArtist` to `true` to request artist access. |
| POST | `/login` | Log in using `username` or `email`, and `password`. |
| POST | `/logout` | Clear the authentication cookie. |

Example registration body:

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

Run the backend tests from the repository root.

```bash
npm test
```

Tests cover audio and image validation, storage cleanup, queue edits, shuffle, crossfade, sleep timers and session restoration. They run without a live database or ImageKit account.

## Author

**Sourav Sahu**  
[GitHub: @80Sourav](https://github.com/80Sourav)

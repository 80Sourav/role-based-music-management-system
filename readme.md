# Orbit · Role-Based Music Management System

Orbit is a full-stack music player built with React, Express and MongoDB. Listeners can follow artists, build playlists and pick up where they left off. Artists publish tracks and albums, while admins review artist requests and moderate uploads.

[Run locally](#run-locally) · [Player controls](#player-controls) · [Uploads](#uploads) · [API reference](#api-reference) · [Tests and build](#tests-and-build) · [Project structure](#project-structure)

## Features by role

| Role | What you can do |
| --- | --- |
| Listener (`user`) | Search titles and descriptions, filter by genre, sort by popularity or date, like tracks, follow artists and browse their latest releases. Create public or private playlists and revisit up to 50 recently played tracks. |
| Artist (`artist`) | Use all listener features, upload tracks, edit metadata and artwork, and organize your own tracks into albums. |
| Admin (`admin`) | Use the listener and artist tools, filter user accounts, approve or reject artist requests and remove tracks from the catalog. |

Every account can edit its username and email, change its password and sign out. New accounts start as listeners. Requesting artist access sends a request for admin review.

## Personalized Discover page

Open **Discover** and choose **For you** to hear up to 10 suggestions. Select a track to play it and queue the rest of the list. Switch to **New releases** to browse the latest uploads. If there are no matches yet or recommendations are unavailable, Discover shows New releases.

Orbit looks at artists and genres from your last 50 likes and up to 50 recently played tracks. Likes count more than plays, and the 10 most recent plays get extra weight. Orbit skips all liked tracks and tracks in your recent history, then alternates artists when possible.

Liking or unliking a song updates your picks. Select **Discover** again to include new plays without interrupting your current queue.

## Run locally

Use Node.js 24, npm, a running MongoDB instance or Atlas cluster, and an ImageKit account for audio and artwork.

### 1. Install the API dependencies

```bash
git clone https://github.com/80Sourav/role-based-music-management-system.git
cd role-based-music-management-system
npm ci
```

### 2. Configure the server

Create `.env` in the repository root, next to `server.js`. Replace the placeholders with your own values. The MongoDB example uses a local database named `orbit`.

```dotenv
MONGO_URI=mongodb://127.0.0.1:27017/orbit
JWT_SECRET=replace_with_a_random_secret
IMAGEKIT_KEY=replace_with_your_imagekit_private_key
```

Keep these values on the server. The React app needs no credentials. To generate a random value for `JWT_SECRET`, run

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

### 3. Start the API and frontend

In the first terminal, run the API from the repository root.

```bash
node server.js
```

In a second terminal, start from the repository root and run

```bash
cd frontend
npm ci
npm run dev
```

Open the URL printed by Vite. It forwards `/api` requests to Express at `http://localhost:3000`. Register an account or sign in with your username or email.

### 4. Add your first track

A new database has no music or admin accounts. If you already have an admin, skip the first step.

1. In your own local development database, register a dedicated account through Orbit. In MongoDB, find that account by email in the `users` collection, set its `role` to `admin`, then sign out and back in.
2. Register a second account and select **Request artist access**, or request access from the account menu.
3. As the admin, open **Admin** and approve the pending request.
4. Sign back in as the artist. Choose **Upload track**, enter a title and select an MP3 or WAV file. Once uploaded, the track appears in **Discover**.

## Player controls

| Control | How it works |
| --- | --- |
| Queue | From a track’s **⋯** menu, choose **Play next** or **Add to queue**. An upcoming track moves to its new position. Open **Play queue** to reorder, jump to, remove or clear upcoming tracks. Clearing leaves the current song playing. |
| Shuffle and repeat | Shuffle changes the order of upcoming tracks. Repeat loops the current track. |
| Crossfade | The default overlap is 7 seconds. Choose 0–12 seconds in the queue, with 0 turning it off. Orbit shortens the overlap for short tracks and keeps playback at the original speed. |
| Resume | Orbit saves the queue, position and crossfade setting per account in this browser. It skips deleted tracks and restores playback paused. Press **Play** to continue. |
| Sleep timer | Choose 5, 10, 15, 30, 45 or 60 minutes, or **End of track** to stop before the next song even when repeat is on. Choose **Off** to cancel. The timer lasts for the current session. |

## Uploads

Send files as `multipart/form-data`. A new track needs a `title` and one `music` file. Optional metadata includes `genre`, `description` and a non-negative `duration`.

| Field | Accepted files | What the server checks or changes |
| --- | --- | --- |
| `music` | MP3 or WAV, up to 10 MiB | Checks file extension, MIME type and audio header. Rejects empty files. |
| `cover` | JPEG, PNG or WebP, up to 5 MiB and 25 megapixels | Sharp converts the image to WebP and limits the longest edge to 1,200 pixels. |

Tracks and albums accept an optional `cover` file on creation or edit. A file takes priority over a `coverImage` URL. Send an empty `coverImage` to remove the artwork. Edits without files can use JSON. ImageKit stores uploaded files and MongoDB stores their metadata.

## API reference

All 43 endpoints below use paths relative to `http://localhost:3000`. Send JSON unless uploading files. Replace `:id` and `:trackId` with MongoDB document IDs. Paginated lists accept `page` and `limit`, starting at page 1 with 10 results by default and a maximum of 50 per page.

**Sessions.** The server hashes passwords with bcryptjs. It sets two HttpOnly cookies, a 15-minute JWT (`token`) and a 7-day refresh token (`refreshToken`). The Axios client can refresh the session and retry a request once. When testing the API directly, keep the cookies between requests.

### Accounts and sessions

| Method | Path | Access | Purpose and inputs |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | Public | Create an account with `username`, `email` and `password`. Optionally set `requestArtist` to `true`. |
| POST | `/api/auth/login` | Public | Sign in with `password` and either `username` or `email`. |
| POST | `/api/auth/refresh` | Refresh cookie | Renew the session and rotate the refresh token. |
| POST | `/api/auth/logout` | Public | Clear both cookies and invalidate the matching refresh token. |
| GET | `/api/auth/me` | Signed in | Read your profile, role and artist request status. |
| PATCH | `/api/auth/me` | Signed in | Update `username` or `email`. |
| PATCH | `/api/auth/me/password` | Signed in | Send `currentPassword` and `newPassword`. |
| POST | `/api/auth/request-artist` | Listener | Request artist access. |
| POST | `/api/auth/forgot-password` | Public | Request a reset token using `email`. |
| POST | `/api/auth/reset-password` | Reset token | Send `token` and `newPassword` within one hour. |

> **Password recovery**
>
> Outside production, the API returns `resetToken` for a matching account and Orbit fills it into the reset form. With `NODE_ENV=production`, the API omits the token. Email delivery is not implemented, so production password recovery needs a separate delivery mechanism.

### Tracks

Artist routes also accept admins. The owner checks still apply to edits and deletions. Admins can remove another artist’s track through the [admin route](#administration).

| Method | Path | Access | Purpose and inputs |
| --- | --- | --- | --- |
| GET | `/api/music` | Signed in | Search `title` and `description` with `search`, filter by `genre` and set `sort` to `newest` (default), `oldest` or `popular`. |
| GET | `/api/music/:id` | Signed in | Read one track. |
| GET | `/api/music/my-tracks` | Artist | List your uploads. |
| POST | `/api/music/upload` | Artist | Upload a [track and optional artwork](#uploads). |
| PATCH | `/api/music/:id` | Artist who owns the track | Edit metadata or replace artwork. |
| DELETE | `/api/music/:id` | Artist who owns the track | Delete the track. |
| POST | `/api/music/queue` | Signed in | Look up an array of up to 100 track IDs in `ids` for queue restoration. |
| POST | `/api/music/:id/like` | Signed in | Like or unlike a track. |
| POST | `/api/music/:id/play` | Signed in | Increment the play count and move the track to the top of your history. |

### Artists and personal library

All routes in this section require sign-in.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/artists/:id` | Get an artist and a page of their tracks. |
| POST | `/api/artists/:id/follow` | Follow or unfollow an artist. |
| GET | `/api/users/me/likes` | List liked tracks. |
| GET | `/api/users/me/following` | List followed artists. |
| GET | `/api/users/me/feed` | Browse tracks by artists you follow. |
| GET | `/api/users/me/recommendations` | Get up to 10 personalized tracks in `musics`. Returns an empty array when there are no matches. |
| GET | `/api/users/me/history` | Get up to 50 distinct recently played tracks, most recent first. |

### Playlists

All signed-in users can create playlists and view public playlists. Only the owner can edit a playlist or view it when it is private.

| Method | Path | Purpose and inputs |
| --- | --- | --- |
| GET | `/api/playlists` | List public playlists and your own private playlists. |
| POST | `/api/playlists` | Supply `name` and optionally `description` and `isPublic` (defaults to `true`). |
| GET | `/api/playlists/:id` | Get a playlist and its tracks. |
| PATCH | `/api/playlists/:id` | Change the name, description or visibility. |
| DELETE | `/api/playlists/:id` | Delete a playlist. |
| POST | `/api/playlists/:id/tracks` | Add a track by sending `trackId`. |
| DELETE | `/api/playlists/:id/tracks/:trackId` | Remove a track from the playlist. |

### Albums

All signed-in users can browse albums. Artists and admins can create albums, edit their own albums and add their own tracks.

| Method | Path | Purpose and inputs |
| --- | --- | --- |
| GET | `/api/albums` | List albums, optionally filtered by `artist` ID. |
| POST | `/api/albums` | Supply `title` and optionally `description`, `releaseDate` and artwork. |
| GET | `/api/albums/:id` | Get an album and its tracks. |
| PATCH | `/api/albums/:id` | Edit album metadata or artwork. |
| DELETE | `/api/albums/:id` | Delete an album. |
| POST | `/api/albums/:id/tracks` | Add one of your tracks by sending `trackId`. |
| DELETE | `/api/albums/:id/tracks/:trackId` | Remove a track from the album. |

### Administration

These routes require the `admin` role.

| Method | Path | Purpose and inputs |
| --- | --- | --- |
| GET | `/api/admin/users` | List users. Filter by `role` or `artistStatus` (`none`, `pending`, `approved` or `rejected`). |
| PATCH | `/api/admin/users/:id/artist-approval` | Set `status` to `approved` or `rejected`. Approval promotes a listener to artist. |
| DELETE | `/api/admin/tracks/:id` | Remove a track from the catalog regardless of ownership. |

## Tests and build

Run the Node.js test suite from the repository root.

```bash
npm test
```

The tests cover recommendation ranking and exclusions, audio and image validation, file cleanup, queue edits, shuffle, crossfade, repeat, sleep timers and session restoration. They run without a live database or ImageKit account.

To check the production frontend locally, leave Express running and use a second terminal from the repository root.

```bash
cd frontend
npm run build
npm run preview
```

For deployment, serve `frontend/dist/` over HTTPS and forward `/api` to Express on the same origin. Set `NODE_ENV=production` on the server to enable secure cookies and keep reset tokens out of API responses.

## Project structure

| Path | Responsibility |
| --- | --- |
| `frontend/src/components/` | React 19 views, account forms, music library, queue and player controls |
| `frontend/src/player/` | Audio mixing, playback logic and browser session restoration |
| `frontend/src/api.js` | Axios client and session refresh |
| `frontend/vite.config.js` | Vite development and preview proxies |
| `server.js` and `src/app.js` | Load configuration, connect to MongoDB and mount Express 5 routes |
| `src/Routes/` and `src/Controller/` | HTTP endpoints and request handlers |
| `src/Middleware/` | JWT role checks, Multer uploads and Sharp image processing |
| `src/models/` and `src/db/` | Mongoose schemas and database connection |
| `src/service/` | Track recommendations, ImageKit storage and cover replacement |
| `test/` | Node.js tests for recommendations, uploads and playback |

## Author

[Sourav Sahu (@80Sourav)](https://github.com/80Sourav)

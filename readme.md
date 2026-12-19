# Role-Based Music Management System

A backend API for user authentication and music uploads, built with **Node.js, Express, MongoDB, and ImageKit**. The application uses JWT authentication stored in an HTTP cookie and separates regular-user and artist permissions.

## Features

- Register, log in, and log out.
- Hash passwords with bcrypt.
- Authenticate requests using JWT cookies.
- Enforce role-based access for users and artists.
- Upload MP3 and WAV audio files to ImageKit.
- Validate audio type and reject empty files or files larger than 10 MB.
- Store music metadata in MongoDB and associate each track with its artist.
- Fetch a list of available tracks with artist information.

## Tech Stack

| Technology | Purpose |
| --- | --- |
| Node.js and Express 5 | Backend runtime and API |
| MongoDB and Mongoose | Data storage and models |
| JSON Web Token | Authentication |
| bcryptjs | Password hashing |
| Multer | Multipart file handling and validation |
| ImageKit | Audio file storage |
| Node.js test runner | Upload middleware tests |

## Project Structure

```text
.
├── server.js
├── src/
│   ├── Controller/
│   │   ├── auth.controller.js
│   │   └── music.controller.js
│   ├── Middleware/
│   │   ├── auth.middleware.js
│   │   └── musicUpload.js
│   ├── Routes/
│   │   ├── auth.route.js
│   │   └── music.route.js
│   ├── db/
│   │   └── db.js
│   ├── models/
│   │   ├── music.model.js
│   │   └── user.model.js
│   ├── service/
│   │   └── storage.service.js
│   └── app.js
└── test/
    └── musicUpload.test.js
```

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/80Sourav/role-based-music-management-system.git
cd role-based-music-management-system
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env` file in the project root:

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

## API Reference

All endpoints are relative to `http://localhost:3000`. Authentication uses the `token` cookie set during registration or login. Keep that cookie and send it with requests to protected endpoints.

### Authentication — `/api/auth`

| Method | Endpoint | Description |
| --- | --- | --- |
| POST | `/register` | Register a user. Accepts `username`, `email`, and `password`; `role` is optional and defaults to `user`. |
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

To register an artist, include `"role": "artist"`. Supported roles are `user` and `artist`.

### Music — `/api/music`

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/` | Logged-in user or artist | Fetch up to five music records, including artist details. |
| POST | `/upload` | Artist only | Upload a track and save its metadata. |

For `POST /api/music/upload`, send a `multipart/form-data` request with:

- `title` — the track title.
- `music` — one MP3 or WAV audio file (maximum 10 MB).

The upload middleware checks the file extension, MIME type, and audio header before accepting the file.

## Run Tests

```bash
npm test
```

The current automated tests cover music-upload validation, including supported formats, file size limits, missing files, and invalid uploads.

## Author

**Sourav Sahu**  
[GitHub: @80Sourav](https://github.com/80Sourav)

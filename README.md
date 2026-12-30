# Hush

A privacy-focused social media app. Final activity for DS315 - Web Development,
continued from my midterm.

## How to run

1. `pip install -r requirements.txt`
2. `python -m uvicorn test:app --reload`
3. Open `index.html` in a browser.

API documentation (automatic): http://127.0.0.1:8000/docs

## Files

* `test.py` - FastAPI routes
* `models.py` - database tables and request bodies
* `database.py` - SQLite connection (`database.db` is made on first run)
* `pages/`, `src/` - frontend

## Authentication (who are you?)

1. Register: the password is hashed with SHA-256 before saving.
2. Log in: the server gives back a JWT that lasts 2 hours.
3. The browser sends it as `Authorization: Bearer <token>`.
4. `check\_token` in `test.py` checks it. A bad or expired token gets 401.

## Authorization (what can you do?)

* You must be logged in to see, make or like posts.
* You can only delete your own post (others get 403).
* Profile changes and account deletion only affect the user in the token.
* Posts from private accounts are hidden from other users by the server.

## Routes

|Method|Path|Needs token|What it does|
|-|-|-|-|
|POST|/usersRegister|no|register|
|POST|/usersLogin|no|log in, get token|
|GET / PUT / DELETE|/me|yes|view, edit, delete my account|
|GET / POST / DELETE|/posts|yes|feed, new post, delete all mine|
|PUT|/posts/{id}/like|yes|like|
|DELETE|/posts/{id}|yes|delete my post|

To test in /docs: run `/usersLogin`, copy the token, click **Authorize**, paste it.

## Learning JWT and AI assistance

JWT was not covered in our lectures, but it was in the instructions, so I used AI
assistance and general guides to learn what it does.

In short: after login the server signs a token that holds my user id and an expiry
time. The browser sends it with each request, and the server checks it before
allowing the action.

## Limitations

This is for learning. SHA-256 has no salt, the secret key is written in the code,
CORS allows every origin, and one user can like a post many times.

## Submitted by

Philip Andree C. Tupas, DS3A


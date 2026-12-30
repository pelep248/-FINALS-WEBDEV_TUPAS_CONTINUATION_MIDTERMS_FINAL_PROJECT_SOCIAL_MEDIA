import hashlib
import jwt
from datetime import datetime, timedelta, timezone
from fastapi import FastAPI, Depends, HTTPException
from fastapi.security import HTTPBearer
from fastapi.middleware.cors import CORSMiddleware
from sqlmodel import Session, select
from contextlib import asynccontextmanager
from database import create_db_and_tables, engine
from models import Users, Posts, UserData, ProfileData, PostData

# sign for tokne
SECRET = "hush-secret-key-for-webdev-final-2026"

@asynccontextmanager
async def lifespan(app: FastAPI):
    create_db_and_tables()
    yield

app = FastAPI(lifespan=lifespan, title="Hush API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

def check_token(token = Depends(HTTPBearer())):
    try:
        data = jwt.decode(token.credentials, SECRET, algorithms=["HS256"])
    except jwt.InvalidTokenError:
        raise HTTPException(401, "Please log in again")
    with Session(engine) as session:
        if session.get(Users, data["id"]) == None:
            raise HTTPException(401, "Account not found")
    return data["id"]


@app.post("/usersRegister", summary="Register")
async def root(users: UserData):
    name = users.name.strip()
    if name == "" or len(users.password) < 6:
        return {"status": "failed", "message": "Need a username and 6+ character password"}
    with Session(engine) as session:
        if session.exec(select(Users).where(Users.name == name)).first():
            return {"status": "failed", "message": "That username is already taken."}
        hashed_pass = hashlib.sha256(users.password.encode()).hexdigest()
        session.add(Users(name=name, password=hashed_pass))
        session.commit()
        return {"status": "success"}


@app.post("/usersLogin", summary="Log in and get a token")
async def root(users: UserData):
    with Session(engine) as session:
        hashed_pass = hashlib.sha256(users.password.encode()).hexdigest()
        statement = select(Users).where(Users.name == users.name.strip()).where(Users.password == hashed_pass)
        result = session.exec(statement).first()
        if result == None:
            return {"status": "failed", "message": "Wrong username or password."}
        expire = datetime.now(timezone.utc) + timedelta(hours=2)
        token = jwt.encode({"id": result.id, "exp": expire}, SECRET, algorithm="HS256")
        return {"status": "success", "token": token}

@app.get("/me", summary="My profile")
async def read_me(user_id = Depends(check_token)):
    with Session(engine) as session:
        user = session.get(Users, user_id)
        return {"status": "success", "data": {"name": user.name, "bio": user.bio, "isPrivate": user.isPrivate}}


@app.put("/me", summary="Update bio or private account")
async def update_me(profile: ProfileData, user_id = Depends(check_token)):
    with Session(engine) as session:
        user = session.get(Users, user_id)
        if profile.bio != None:
            user.bio = profile.bio.strip()
        if profile.isPrivate != None:
            user.isPrivate = profile.isPrivate
        session.add(user)
        session.commit()
        return {"status": "success"}


@app.delete("/me", summary="Delete my account")
async def delete_me(user_id = Depends(check_token)):
    with Session(engine) as session:
        for post in session.exec(select(Posts).where(Posts.user_id == user_id)).all():
            session.delete(post)
        session.delete(session.get(Users, user_id))
        session.commit()
        return {"status": "success"}

@app.get("/posts", summary="Feed")
async def read_posts(user_id = Depends(check_token)):
    with Session(engine) as session:
        statement = select(Posts, Users).join(Users).order_by(Posts.id.desc())
        data = []
        for post, user in session.exec(statement):
            mine = post.user_id == user_id
            if user.isPrivate and not mine:
                continue
            data.append({
                "id": post.id,
                "author": "Anonymous" if post.anon else user.name,
                "text": post.text,
                "anon": post.anon,
                "likes": post.likes,
                "time": post.time,
                "mine": mine,
            })
        return {"status": "success", "data": data}


@app.post("/posts", summary="Make a post")
async def root(posts: PostData, user_id = Depends(check_token)):
    text = posts.text.strip()
    if text == "" or len(text) > 280:
        return {"status": "failed", "message": "Post must be 1 to 280 characters"}
    with Session(engine) as session:
        time = datetime.now().strftime("%b %d, %Y %I:%M %p")
        session.add(Posts(user_id=user_id, text=text, anon=posts.anon, time=time))
        session.commit()
        return {"status": "success"}


@app.put("/posts/{id}/like", summary="Like a post")
async def like_post(id: int, user_id = Depends(check_token)):
    with Session(engine) as session:
        post = session.get(Posts, id)
        if post == None:
            raise HTTPException(404, "Post not found")
        if post.user_id != user_id and session.get(Users, post.user_id).isPrivate:
            raise HTTPException(403, "This account is private")
        post.likes += 1
        session.add(post)
        session.commit()
        return {"status": "success"}

@app.delete("/posts/{id}", summary="Delete my post")
async def delete_post(id: int, user_id = Depends(check_token)):
    with Session(engine) as session:
        post = session.get(Posts, id)
        if post == None:
            raise HTTPException(404, "Post not found")
        # only the owner can delete
        if post.user_id != user_id:
            raise HTTPException(403, "You can only delete your own post")
        session.delete(post)
        session.commit()
        return {"status": "success"}


@app.delete("/posts", summary="Delete all my posts")
async def delete_all(user_id = Depends(check_token)):
    with Session(engine) as session:
        for post in session.exec(select(Posts).where(Posts.user_id == user_id)).all():
            session.delete(post)
        session.commit()
        return {"status": "success"}

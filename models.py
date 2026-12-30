from sqlmodel import Field, SQLModel

class Users(SQLModel, table=True):
    __table_args__ = {"sqlite_autoincrement": True}
    id: int | None = Field(default=None, primary_key=True)
    name: str
    password: str
    bio: str = ""
    isPrivate: bool = False

class Posts(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="users.id")
    text: str
    anon: bool = False
    likes: int = 0
    time: str = ""

class UserData(SQLModel):
    name: str
    password: str

class ProfileData(SQLModel):
    bio: str | None = None
    isPrivate: bool | None = None

class PostData(SQLModel):
    text: str
    anon: bool = False

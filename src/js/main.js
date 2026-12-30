const api = "http://127.0.0.1:8000";

function getToken() {
  return localStorage.getItem("token");
}

function logOut() {
  localStorage.removeItem("token");
  document.location.href = base + "pages/login.html";
}

async function fetchData(path, method, postData) {
  const data = {
    method: method,
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(postData),
  };
  if (getToken()) {
    data.headers["Authorization"] = "Bearer " + getToken();
  }

  try {
    const response = await fetch(api + path, data);
    const result = await response.json();
    console.log(result);
    if (response.status == 401) {
      logOut();
    } else if (result.status != "success") {
      alert(result.message || result.detail);
    }
    return result;
  } catch (error) {
    console.error("Error:", error);
    alert("Cannot reach the server. Is uvicorn running?");
    return {};
  }
}

const page = document.body.dataset.page;
const base = document.body.dataset.base;

function buildNav() {
  const user = getToken();
  let html = '<a class="logo" href="' + base + 'index.html">Hush</a><div>';
  html += '<a href="' + base + 'pages/about.html">About</a>';
  html += '<a href="' + base + 'pages/privacy.html">Privacy</a>';

  if (user) {
    html += '<a href="' + base + 'pages/feed.html">Feed</a>';
    html += '<a href="' + base + 'pages/profile.html">Profile</a>';
    html += '<a href="' + base + 'pages/settings.html">Settings</a>';
    html += '<a href="#" id="logout">Log out</a>';
  } else {
    html += '<a href="' + base + 'pages/login.html">Log in</a>';
    html += '<a href="' + base + 'pages/signup.html">Sign up</a>';
  }
  html += '<button id="themeBtn" class="icon" title="Switch light/dark">◐</button>';
  html += "</div>";
  document.getElementById("nav").innerHTML = html;

  document.getElementById("themeBtn").addEventListener("click", function () {
    const dark = document.documentElement.dataset.theme === "dark";
    document.documentElement.dataset.theme = dark ? "light" : "dark";
    localStorage.setItem("theme", dark ? "light" : "dark");
  });

  const logout = document.getElementById("logout");
  if (logout) {
    logout.addEventListener("click", function (e) {
      e.preventDefault();
      localStorage.removeItem("token");
      window.location.href = base + "index.html";
    });
  }
}

function protectPage() {
  const needsLogin = ["feed", "profile", "settings"];
  if (needsLogin.includes(page) && !getToken()) {
    window.location.href = base + "pages/login.html";
  }
}

function setupSignup() {
  const form = document.getElementById("signupForm");
  const msg = document.getElementById("message");

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    const username = document.getElementById("username").value.trim();
    const password = document.getElementById("password").value;
    const confirm = document.getElementById("confirm").value;

    if (password !== confirm) {
      msg.textContent = "Passwords do not match.";
      return;
    }

    const result = await fetchData("/usersRegister", "POST", { name: username, password: password });
    if (result.status == "success") {
      alert("Account created! You can log in now.");
      document.location.href = "login.html";
    }
  });
}

function setupLogin() {
  const form = document.getElementById("loginForm");

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    const username = document.getElementById("username").value.trim();
    const password = document.getElementById("password").value;

    const result = await fetchData("/usersLogin", "POST", { name: username, password: password });
    if (result.status == "success") {
      localStorage.setItem("token", result.token);
      document.location.href = "feed.html";
    }
  });
}

function showPosts(listId, posts) {
  const list = document.getElementById(listId);
  list.innerHTML = "";

  if (posts.length === 0) {
    list.innerHTML = "<p>No posts yet.</p>";
    return;
  }

  posts.forEach(function (post) {
    const item = document.createElement("div");
    item.className = "post";

    const avatar = document.createElement("div");
    avatar.className = post.anon ? "avatar anon" : "avatar";
    avatar.textContent = post.anon ? "?" : post.author[0].toUpperCase();

    const body = document.createElement("div");
    body.className = "post-body";

    const who = document.createElement("strong");
    who.textContent = post.anon ? "Anonymous" : post.author;

    const time = document.createElement("small");
    time.textContent = post.time;

    const text = document.createElement("p");
    text.textContent = post.text;

    const likeBtn = document.createElement("button");
    likeBtn.className = "small";
    likeBtn.textContent = "Like (" + post.likes + ")";
    likeBtn.addEventListener("click", function () { likePost(post.id); });

    body.append(who, time, text, likeBtn);

    if (post.mine) {
      const delBtn = document.createElement("button");
      delBtn.className = "small danger";
      delBtn.textContent = "Delete";
      delBtn.addEventListener("click", function () { deletePost(post.id); });
      body.append(delBtn);
    }

    item.append(avatar, body);
    list.append(item);
  });
}

async function likePost(id) {
  await fetchData("/posts/" + id + "/like", "PUT");
  location.reload();
}

async function deletePost(id) {
  await fetchData("/posts/" + id, "DELETE");
  location.reload();
}

async function setupFeed() {
  const form = document.getElementById("postForm");

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    const text = document.getElementById("postText").value.trim();
    if (text === "") { return; }

    const anon = document.getElementById("anon").checked;
    await fetchData("/posts", "POST", { text: text, anon: anon });
    location.reload();
  });

  const box = document.getElementById("postText");
  box.addEventListener("input", function () {
    document.getElementById("count").textContent = box.value.length + " / 280";
  });

  const result = await fetchData("/posts", "GET");
  const posts = result.data || [];

  const search = document.getElementById("search");
  function drawFeed() {
    const word = search.value.toLowerCase();
    showPosts("feedList", posts.filter(function (p) {
      return p.text.toLowerCase().includes(word);
    }));
  }
  search.addEventListener("input", drawFeed);
  drawFeed();
}

async function setupProfile() {
  const me = (await fetchData("/me", "GET")).data;
  document.getElementById("profileName").textContent = me.name;
  document.getElementById("bio").value = me.bio;
  document.getElementById("bigAvatar").textContent = me.name[0].toUpperCase();

  document.getElementById("bioForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    const bio = document.getElementById("bio").value;
    const result = await fetchData("/me", "PUT", { bio: bio });
    if (result.status == "success") {
      document.getElementById("message").textContent = "Bio saved.";
    }
  });

  const result = await fetchData("/posts", "GET");
  const mine = (result.data || []).filter(function (p) { return p.mine; });
  showPosts("myPosts", mine);
  document.getElementById("postCount").textContent = mine.length + " posts";
}

async function setupSettings() {
  const toggle = document.getElementById("privateToggle");
  toggle.checked = (await fetchData("/me", "GET")).data.isPrivate;

  toggle.addEventListener("change", function () {
    fetchData("/me", "PUT", { isPrivate: toggle.checked });
  });

  document.getElementById("deletePosts").addEventListener("click", async function () {
    if (confirm("Delete all of your posts?")) {
      const result = await fetchData("/posts", "DELETE");
      if (result.status == "success") { alert("Your posts were deleted."); }
    }
  });

  document.getElementById("deleteAccount").addEventListener("click", async function () {
    if (confirm("Delete your account and all your data? This cannot be undone.")) {
      const result = await fetchData("/me", "DELETE");
      if (result.status == "success") {
        localStorage.removeItem("token");
        document.location.href = base + "index.html";
      }
    }
  });
}

if (localStorage.getItem("theme") === "dark") {
  document.documentElement.dataset.theme = "dark";
}

protectPage();
buildNav();

if (page === "signup") { setupSignup(); }
if (page === "login") { setupLogin(); }
if (page === "feed" && getToken()) { setupFeed(); }
if (page === "profile" && getToken()) { setupProfile(); }
if (page === "settings" && getToken()) { setupSettings(); }

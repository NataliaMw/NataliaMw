const API = "https://api.github.com";

function headers(token) {
  const h = { Accept: "application/vnd.github+json", "User-Agent": "profile-rhythm" };
  if (token) h.Authorization = `Bearer ${token}`;
  return h;
}

async function getJson(url, token) {
  const res = await fetch(url, { headers: headers(token) });
  if (res.status === 409) return [];
  if (!res.ok) throw new Error(`GET ${url} answered ${res.status}`);
  return res.json();
}

async function pages(urlFor, token) {
  const out = [];
  for (let page = 1; ; page++) {
    const batch = await getJson(urlFor(page), token);
    out.push(...batch);
    if (batch.length < 100) return out;
  }
}

export async function publicRepoNames(login, skip, token) {
  const repos = await pages((p) => `${API}/users/${login}/repos?type=owner&per_page=100&page=${p}`, token);
  return repos.filter((r) => !r.fork && !r.private && r.name !== skip).map((r) => r.name);
}

export function isMine(commit, login, names) {
  return commit.author?.login === login || names.includes(commit.commit.author.name);
}

export async function commitTimestamps(login, repo, sinceIso, token, names) {
  const commits = await pages(
    (p) => `${API}/repos/${login}/${repo}/commits?since=${sinceIso}&per_page=100&page=${p}`,
    token,
  );
  return commits.filter((c) => isMine(c, login, names)).map((c) => c.commit.author.date);
}

export async function allTimestamps({ login, names, skip, sinceIso, token }) {
  const repos = await publicRepoNames(login, skip, token);
  const lists = await Promise.all(repos.map((r) => commitTimestamps(login, r, sinceIso, token, names)));
  return { repoCount: repos.length, timestamps: lists.flat() };
}

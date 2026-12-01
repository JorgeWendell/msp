export function portalKey(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function portalUsername(value: string) {
  return portalKey(value).replace(/\s+/g, "");
}

export function isPortalUsername(value: string) {
  return /^[a-z0-9][a-z0-9._-]{1,39}$/.test(value);
}

export function splitPortalLogin(login: string) {
  const at = login.indexOf("@");
  if (at <= 0 || at === login.length - 1) return null;
  const username = portalUsername(login.slice(0, at));
  const clientName = portalKey(login.slice(at + 1));
  if (!isPortalUsername(username) || !clientName) return null;
  return { username, clientName };
}

export function portalLoginLabel(username: string, clientName: string) {
  return `${username}@${clientName}`;
}

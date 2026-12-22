import { useEffect, useState } from "react";
import { api, Me } from "./api";
import Login from "./components/Login";
import Shelf from "./components/Shelf";
import Reader from "./components/Reader";
import Defi from "./components/Defi";
import WordBag from "./components/WordBag";
import Suivi, { SuiviView } from "./components/Suivi";
import Questions from "./components/Questions";
import { useTheme } from "./prefs";
import { Lang } from "./i18n";

// Hash routes keep the server simple (no SPA fallback needed):
//   #/                      bookshelf
//   #/lire/<articleId>/<n>  chapter n of an article
//   #/questions/<articleId> comprehension questions of an article
//   #/defi, #/defi/en       this week's challenge (French / English words)
//   #/mots, #/mots/en       word bag (French / English words)
//   #/suivi[/<view>]        parents: children's progress (view: livres, livre/<articleId>, livre/<articleId>/ch/<n>,
//                           mots; none = overview)
//   #/progres[/<view>]      a child's own progress (same views)
type Route = { name: "shelf" } | { name: "read"; articleId: number; seq: number } | { name: "questions"; articleId: number } | { name: "defi"; lang: Lang }
  | { name: "mots"; lang: Lang }
  | { name: "suivi"; view: SuiviView } | { name: "progres"; view: SuiviView };

function suiviView(rest: string): SuiviView {
  const b = rest.match(/^\/livre\/(\d+)(?:\/ch\/(\d+))?/);
  if (b && b[2]) return { tab: "chapitre", articleId: +b[1], seq: +b[2] };
  if (b) return { tab: "livre", articleId: +b[1] };
  if (rest.startsWith("/livres")) return { tab: "livres" };
  if (rest.startsWith("/mots")) return { tab: "mots" };
  return { tab: "apercu" };
}

function parse(hash: string): Route {
  const m = hash.match(/^#\/lire\/(\d+)\/(\d+)/);
  if (m) return { name: "read", articleId: +m[1], seq: +m[2] };
  const qm = hash.match(/^#\/questions\/(\d+)/);
  if (qm) return { name: "questions", articleId: +qm[1] };
  const lang: Lang = /^#\/\w+\/en\b/.test(hash) ? "en" : "fr";
  if (hash.startsWith("#/defi")) return { name: "defi", lang };
  if (hash.startsWith("#/mots")) return { name: "mots", lang };
  if (hash.startsWith("#/suivi")) return { name: "suivi", view: suiviView(hash.slice(7)) };
  if (hash.startsWith("#/progres")) return { name: "progres", view: suiviView(hash.slice(9)) };
  return { name: "shelf" };
}

export const go = (path: string) => {
  window.location.hash = path;
};

export default function App() {
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [route, setRoute] = useState<Route>(parse(window.location.hash));
  const theme = useTheme();

  useEffect(() => {
    api.me().then(setMe, () => setMe(null));
    const onHash = () => setRoute(parse(window.location.hash));
    const onUnauth = () => setMe(null);
    window.addEventListener("hashchange", onHash);
    window.addEventListener("lm:unauthorized", onUnauth);
    return () => {
      window.removeEventListener("hashchange", onHash);
      window.removeEventListener("lm:unauthorized", onUnauth);
    };
  }, []);

  if (me === undefined) return <div className="splash">📖</div>;
  if (me === null) return <Login onLogin={setMe} />;
  if (route.name === "read")
    return <Reader key={`${route.articleId}/${route.seq}`} articleId={route.articleId} seq={route.seq} theme={theme} />;
  if (route.name === "questions") return <Questions key={route.articleId} articleId={route.articleId} theme={theme} />;
  if (route.name === "defi") return <Defi key={route.lang} lang={route.lang} theme={theme} />;
  if (route.name === "mots") return <WordBag key={route.lang} lang={route.lang} theme={theme} />;
  if (route.name === "suivi" && (me.role === "parent" || me.role === "admin")) return <Suivi theme={theme} view={route.view} />;
  if (route.name === "progres") return <Suivi theme={theme} view={route.view} self />;
  return <Shelf me={me} onLogout={() => api.logout().finally(() => setMe(null))} theme={theme} />;
}

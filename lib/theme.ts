/** Dark is the default. The choice is kept in this browser, because it depends on the screen in front of you. */
export type ThemeChoice = "dark" | "light" | "system";

export const THEME_KEY = "cyberdrill:theme:v1";
const THEME_EVENT = "cyberdrill:theme";

export function parseTheme(raw: string | null): ThemeChoice {
  return raw === "light" || raw === "system" ? raw : "dark";
}

/** Runs in the page head before anything is drawn, so a light page never flashes dark. It also follows later changes. */
export const themeScript = `(function(){var d=document.documentElement,m=matchMedia("(prefers-color-scheme: light)");function a(){var t=null;try{t=localStorage.getItem("${THEME_KEY}")}catch(e){}d.setAttribute("data-theme",t==="light"||(t==="system"&&m.matches)?"light":"dark")}a();m.addEventListener("change",a);addEventListener("storage",a);addEventListener("${THEME_EVENT}",a)})()`;

export function readTheme(): ThemeChoice {
  try {
    return parseTheme(localStorage.getItem(THEME_KEY));
  } catch {
    return "dark";
  }
}

export function setTheme(choice: ThemeChoice) {
  try {
    localStorage.setItem(THEME_KEY, choice);
  } catch {
    return;
  }
  window.dispatchEvent(new Event(THEME_EVENT));
}

export function subscribeTheme(listener: () => void) {
  window.addEventListener(THEME_EVENT, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(THEME_EVENT, listener);
    window.removeEventListener("storage", listener);
  };
}

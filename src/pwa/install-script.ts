/** Chrome peut proposer l'installation avant que React ne soit prêt : on garde l'événement de côté. */
export const INSTALL_SCRIPT = `addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__installPrompt=e;dispatchEvent(new Event("flouss:install"))})`;

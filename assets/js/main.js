/* ============================================================
   마비노기 듀얼: 에린 아레나 — 부트
   ============================================================ */
(function (MD) {
  'use strict';
  function boot() {
    const UI = MD.UI, S = MD.Screens, Core = MD.Core;
    Core.boot();
    MD.FX.init();
    // register sub-screen renderers
    UI.renderers.pvp = () => S.renderPvp();
    UI.renderers.deck = () => S.renderDeck();
    UI.renderers.shop = () => S.renderShop();
    UI.renderers.collection = () => S.renderCollection();
    UI.renderers.missions = () => S.renderMissions();
    UI.renderers.market = () => S.renderMarket();
    UI.renderers.profile = () => S.renderProfile();
    UI.show('lobby');
    // server sync may change role (owner) / rating → refresh lobby if visible
    setTimeout(() => { if (Core.server.online && UI.current === 'lobby') UI.refresh(); }, 900);

    // visibility change: refresh lobby when coming back to the tab
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && UI.current === 'lobby') {
        Core.ensureMissions(); UI.refresh();
        if (Core.server.online) Core.syncMe().then(() => { if (UI.current === 'lobby') UI.refresh(); });
      }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window.MD);


/* =========================================================
   CHARDHO GO+ ADMIN
   LIVE SUPABASE MODE
   No demo data
========================================================= */

(function () {
  "use strict";

  // Demo data completely disabled
  window.DEMO = null;

  // Live data service
  window.DataService = {
    source: "supabase",

    load: async function () {
      return {
        customers: [],
        drivers: [],
        rides: [],
        payments: []
      };
    }
  };

})();

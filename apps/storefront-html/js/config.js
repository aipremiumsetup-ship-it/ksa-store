/* Backend connection. Both values are public by design (the publishable key only reads the catalogue).
   ksa-enterprises.com uses api.ksa-enterprises.com; the trial address keeps the Railway address.
   Any other host (the design preview, a local copy) keeps the mock data. */
(function () {
  var API = {
    "ksa-enterprises.com": "https://api.ksa-enterprises.com",
    "www.ksa-enterprises.com": "https://api.ksa-enterprises.com",
    "ksa-store.ai-premium-setup.workers.dev": "https://backend-production-6c5b5298.up.railway.app",
  };
  var url = API[location.hostname] || "";
  window.KSA_BACKEND = { url: url, publishableKey: url ? "pk_f77ab8e93bbe2cb0868eec953a2472b680bbcc9803f9bfadaac299d953701126" : "" };
})();
